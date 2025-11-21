import { GraphQLError } from 'graphql';
import { prisma } from '@/lib/prisma';
import { AuthUtils } from '@/lib/auth';
import { australiaPostService } from '@/lib/australia-post';
import { logger } from '@/lib/logger';

export interface GraphQLContext {
  userId?: string;
  email?: string;
  req: Request;
}

export const resolvers = {
  Query: {
    me: async (_: any, __: any, context: GraphQLContext) => {
      if (!context.userId) {
        throw new GraphQLError('Not authenticated', {
          extensions: { code: 'UNAUTHENTICATED' },
        });
      }

      const user = await prisma.user.findUnique({
        where: { id: context.userId },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          createdAt: true,
        },
      });

      if (!user) {
        throw new GraphQLError('User not found', {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      return user;
    },

    searchPostcode: async (
      _: any,
      args: { q: string; state?: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) {
        throw new GraphQLError('Not authenticated', {
          extensions: { code: 'UNAUTHENTICATED' },
        });
      }

      try {
        const result = await australiaPostService.searchPostcode({
          q: args.q,
          state: args.state,
        });

        return {
          localities: result.localities?.locality || [],
        };
      } catch (error: any) {
        await logger.error('GraphQL searchPostcode error', error, 'GraphQLResolver');

        throw new GraphQLError('Failed to search postcode', {
          extensions: {
            code: 'EXTERNAL_API_ERROR',
            originalError: error.message,
          },
        });
      }
    },

    verifyAddress: async (
      _: any,
      args: { postcode: string; suburb: string; state: string },
      context: GraphQLContext
    ) => {
      if (!context.userId) {
        throw new GraphQLError('Not authenticated', {
          extensions: { code: 'UNAUTHENTICATED' },
        });
      }

      const { postcode, suburb, state } = args;

      // Normalize inputs for comparison
      const normalizedSuburb = suburb.trim().toLowerCase();
      const normalizedState = state.trim().toUpperCase();
      const normalizedPostcode = postcode.trim();

      try {
        // Query Australia Post API with the postcode
        const result = await australiaPostService.searchPostcode({
          q: normalizedPostcode,
          state: normalizedState,
        });

        const localities = result.localities?.locality || [];

        if (localities.length === 0) {
          return {
            isValid: false,
            message: `No results found for postcode ${normalizedPostcode} in ${normalizedState}`,
            matchedLocality: null,
          };
        }

        // Find a matching locality that matches postcode, suburb, and state
        const matchedLocality = localities.find((locality) => {
          if (!locality.location || !locality.postcode || !locality.state) {
            return false;
          }

          const localityNameMatch = locality.location.toLowerCase() === normalizedSuburb;
          const postcodeMatch = locality.postcode === normalizedPostcode;
          const stateMatch = locality.state.toUpperCase() === normalizedState;

          return localityNameMatch && postcodeMatch && stateMatch;
        });

        if (matchedLocality) {
          await logger.info('Address verification successful', {
            postcode: normalizedPostcode,
            suburb: normalizedSuburb,
            state: normalizedState,
            userId: context.userId,
          }, 'GraphQLResolver');

          return {
            isValid: true,
            message: `Address verified: ${matchedLocality.location}, ${matchedLocality.state} ${matchedLocality.postcode}`,
            matchedLocality,
          };
        }

        // No exact match found
        const availableSuburbs = localities
          .filter(l => l.location)
          .map(l => l.location)
          .join(', ');

        await logger.info('Address verification failed - no match', {
          postcode: normalizedPostcode,
          suburb: normalizedSuburb,
          state: normalizedState,
          availableSuburbs,
          userId: context.userId,
        }, 'GraphQLResolver');

        return {
          isValid: false,
          message: `No match found for suburb "${suburb}" with postcode ${normalizedPostcode} in ${normalizedState}. Available suburbs: ${availableSuburbs}`,
          matchedLocality: null,
        };
      } catch (error: any) {
        await logger.error('GraphQL verifyAddress error', error, 'GraphQLResolver');

        throw new GraphQLError('Failed to verify address', {
          extensions: {
            code: 'EXTERNAL_API_ERROR',
            originalError: error.message,
          },
        });
      }
    },
  },

  Mutation: {
    register: async (
      _: any,
      args: {
        email: string;
        password: string;
        firstName?: string;
        lastName?: string;
      }
    ) => {
      const { email, password, firstName, lastName } = args;

      if (!email || !password) {
        throw new GraphQLError('Email and password are required', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      if (password.length < 6) {
        throw new GraphQLError('Password must be at least 6 characters long', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const existingUser = await prisma.user.findUnique({
        where: { email },
      });

      if (existingUser) {
        await logger.logAuthEvent({
          timestamp: new Date().toISOString(),
          event: 'failed_register',
          email,
          success: false,
          metadata: { reason: 'Email already exists' },
        });

        throw new GraphQLError('Email already exists', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const hashedPassword = await AuthUtils.hashPassword(password);

      try {
        const user = await prisma.user.create({
          data: {
            email,
            password: hashedPassword,
            firstName,
            lastName,
          },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            createdAt: true,
          },
        });

        const token = AuthUtils.generateToken({
          userId: user.id,
          email: user.email,
        });

        await logger.logAuthEvent({
          timestamp: new Date().toISOString(),
          event: 'register',
          userId: user.id,
          email: user.email,
          success: true,
        });

        return {
          token,
          user,
        };
      } catch (error: any) {
        await logger.error('GraphQL register error', error, 'GraphQLResolver');

        throw new GraphQLError('Failed to register user', {
          extensions: { code: 'INTERNAL_SERVER_ERROR' },
        });
      }
    },

    login: async (_: any, args: { email: string; password: string }) => {
      const { email, password } = args;

      if (!email || !password) {
        throw new GraphQLError('Email and password are required', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const user = await prisma.user.findUnique({
        where: { email },
      });

      if (!user) {
        await logger.logAuthEvent({
          timestamp: new Date().toISOString(),
          event: 'failed_login',
          email,
          success: false,
          metadata: { reason: 'User not found' },
        });

        throw new GraphQLError('Invalid credentials', {
          extensions: { code: 'UNAUTHENTICATED' },
        });
      }

      const validPassword = await AuthUtils.verifyPassword(password, user.password);

      if (!validPassword) {
        await logger.logAuthEvent({
          timestamp: new Date().toISOString(),
          event: 'failed_login',
          userId: user.id,
          email: user.email,
          success: false,
          metadata: { reason: 'Invalid password' },
        });

        throw new GraphQLError('Invalid credentials', {
          extensions: { code: 'UNAUTHENTICATED' },
        });
      }

      const token = AuthUtils.generateToken({
        userId: user.id,
        email: user.email,
      });

      await logger.logAuthEvent({
        timestamp: new Date().toISOString(),
        event: 'login',
        userId: user.id,
        email: user.email,
        success: true,
      });

      return {
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          createdAt: user.createdAt,
        },
      };
    },
  },
};
