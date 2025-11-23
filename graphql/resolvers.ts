import { GraphQLError } from 'graphql';
import { prisma } from '@/lib/prisma';
import { AuthUtils } from '@/lib/auth';
import { australiaPostService } from '@/lib/australia-post';
import { logger } from '@/lib/logger';
import { loginSchema, registerSchema, verifyAddressSchema } from '@/lib/validations';

export interface GraphQLContext {
  userId?: string;
  email?: string;
  role?: string;
  req: Request;
  traceId?: string;
  correlationId?: string;
}

// Australian state names mapping
const STATE_NAMES: Record<string, string> = {
  'NSW': 'New South Wales',
  'VIC': 'Victoria',
  'QLD': 'Queensland',
  'SA': 'South Australia',
  'WA': 'Western Australia',
  'TAS': 'Tasmania',
  'NT': 'Northern Territory',
  'ACT': 'Australian Capital Territory',
};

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
        }, context.traceId, context.correlationId);

        return {
          localities: result.localities?.locality || [],
        };
      } catch (error: any) {
        await logger.error('GraphQL searchPostcode error', error, 'GraphQLResolver', context.traceId, context.correlationId);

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

      // Validate input
      const validationResult = verifyAddressSchema.safeParse(args);
      if (!validationResult.success) {
        const firstError = validationResult.error.issues[0];
        throw new GraphQLError(firstError.message, {
          extensions: { code: 'BAD_USER_INPUT', field: firstError.path[0] },
        });
      }

      const { postcode, suburb, state } = validationResult.data;

      // Normalize inputs for comparison
      const normalizedSuburb = suburb.trim().toLowerCase();
      const normalizedState = state.trim().toUpperCase();
      const normalizedPostcode = postcode.trim();

      try {
        // Query Australia Post API with the postcode
        const result = await australiaPostService.searchPostcode({
          q: normalizedPostcode,
          state: normalizedState,
        }, context.traceId, context.correlationId);

        const localities = result.localities?.locality || [];

        if (localities.length === 0) {
          const stateName = STATE_NAMES[normalizedState] || normalizedState;
          return {
            isValid: false,
            message: `The suburb ${suburb} does not exist in the state ${stateName} (${normalizedState})`,
            matchedLocality: null,
          };
        }

        // Step 1: Try exact match
        let matchedLocality = localities.find((locality) => {
          if (!locality.location || !locality.postcode || !locality.state) {
            return false;
          }

          const localityNameMatch = locality.location.toLowerCase() === normalizedSuburb;
          const postcodeMatch = locality.postcode === normalizedPostcode;
          const stateMatch = locality.state.toUpperCase() === normalizedState;

          return localityNameMatch && postcodeMatch && stateMatch;
        });

        if (matchedLocality) {
          await logger.info('Address verification successful - exact match', {
            postcode: normalizedPostcode,
            suburb: normalizedSuburb,
            state: normalizedState,
            matchType: 'exact',
            userId: context.userId,
          }, 'GraphQLResolver', context.traceId, context.correlationId);

          return {
            isValid: true,
            message: 'The postcode, suburb, and state input are valid.',
            matchedLocality,
          };
        }

        // Step 2: Try partial match (suburb contains or is contained in locality name)
        matchedLocality = localities.find((locality) => {
          if (!locality.location || !locality.postcode || !locality.state) {
            return false;
          }

          const localityLower = locality.location.toLowerCase();
          const partialMatch =
            localityLower.includes(normalizedSuburb) ||
            normalizedSuburb.includes(localityLower);
          const postcodeMatch = locality.postcode === normalizedPostcode;
          const stateMatch = locality.state.toUpperCase() === normalizedState;

          return partialMatch && postcodeMatch && stateMatch;
        });

        if (matchedLocality) {
          await logger.info('Address verification successful - partial match', {
            postcode: normalizedPostcode,
            suburb: normalizedSuburb,
            matchedSuburb: matchedLocality.location,
            state: normalizedState,
            matchType: 'partial',
            userId: context.userId,
          }, 'GraphQLResolver', context.traceId, context.correlationId);

          return {
            isValid: true,
            message: 'Address verified (partial match): The postcode, suburb, and state input are valid.',
            matchedLocality,
          };
        }

        // Step 3: Check if postcode+state combination is valid (accept any valid locality)
        const validPostcodeStateLocality = localities.find((locality) => {
          if (!locality.postcode || !locality.state) {
            return false;
          }

          const postcodeMatch = locality.postcode === normalizedPostcode;
          const stateMatch = locality.state.toUpperCase() === normalizedState;

          return postcodeMatch && stateMatch;
        });

        if (validPostcodeStateLocality) {
          const availableSuburbs = localities
            .filter(l => l.location)
            .map(l => l.location)
            .join(', ');

          await logger.info('Address verification - postcode/state valid, suburb mismatch', {
            postcode: normalizedPostcode,
            suburb: normalizedSuburb,
            state: normalizedState,
            availableSuburbs,
            matchType: 'postcode-state-only',
            userId: context.userId,
          }, 'GraphQLResolver', context.traceId, context.correlationId);

          return {
            isValid: false,
            message: `The postcode ${normalizedPostcode} does not match the suburb ${suburb}`,
            matchedLocality: null,
          };
        }

        // No match found at all (edge case - shouldn't normally reach here)
        const stateName = STATE_NAMES[normalizedState] || normalizedState;

        await logger.info('Address verification failed - no match', {
          postcode: normalizedPostcode,
          suburb: normalizedSuburb,
          state: normalizedState,
          userId: context.userId,
        }, 'GraphQLResolver', context.traceId, context.correlationId);

        return {
          isValid: false,
          message: `The suburb ${suburb} does not exist in the state ${stateName} (${normalizedState})`,
          matchedLocality: null,
        };
      } catch (error: any) {
        await logger.error('GraphQL verifyAddress error', error, 'GraphQLResolver', context.traceId, context.correlationId);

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
      // Validate input
      const validationResult = registerSchema.safeParse(args);
      if (!validationResult.success) {
        const firstError = validationResult.error.issues[0];
        throw new GraphQLError(firstError.message, {
          extensions: { code: 'BAD_USER_INPUT', field: firstError.path[0] },
        });
      }

      const { email, password, firstName, lastName } = validationResult.data;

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
          correlationId: crypto.randomUUID(),
        });

        throw new GraphQLError('Email already exists', {
          extensions: { code: 'BAD_USER_INPUT' },
        });
      }

      const hashedPassword = await AuthUtils.hashPassword(password);

      try {
        // Check if this is the first user to assign SUPER_ADMIN role
        const userCount = await prisma.user.count();
        const isFirstUser = userCount === 0;

        const user = await prisma.user.create({
          data: {
            email,
            password: hashedPassword,
            firstName,
            lastName,
            role: isFirstUser ? 'SUPER_ADMIN' : 'USER',
          },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
            createdAt: true,
          },
        });

        const token = AuthUtils.generateToken({
          userId: user.id,
          email: user.email,
          role: user.role,
        });

        const correlationId = crypto.randomUUID();

        await logger.logAuthEvent({
          timestamp: new Date().toISOString(),
          event: 'register',
          userId: user.id,
          email: user.email,
          success: true,
          correlationId,
        });

        return {
          token,
          user,
        };
      } catch (error: any) {
        await logger.error('GraphQL register error', error, 'GraphQLResolver', undefined, crypto.randomUUID());

        throw new GraphQLError('Failed to register user', {
          extensions: { code: 'INTERNAL_SERVER_ERROR' },
        });
      }
    },

    login: async (_: any, args: { email: string; password: string }) => {
      // Validate input
      const validationResult = loginSchema.safeParse(args);
      if (!validationResult.success) {
        const firstError = validationResult.error.issues[0];
        throw new GraphQLError(firstError.message, {
          extensions: { code: 'BAD_USER_INPUT', field: firstError.path[0] },
        });
      }

      const { email, password } = validationResult.data;

      const user = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          email: true,
          password: true,
          firstName: true,
          lastName: true,
          role: true,
          createdAt: true,
        },
      });

      const correlationId = crypto.randomUUID();

      if (!user) {
        await logger.logAuthEvent({
          timestamp: new Date().toISOString(),
          event: 'failed_login',
          email,
          success: false,
          metadata: { reason: 'User not found' },
          correlationId,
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
          correlationId,
        });

        throw new GraphQLError('Invalid credentials', {
          extensions: { code: 'UNAUTHENTICATED' },
        });
      }

      const token = AuthUtils.generateToken({
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      await logger.logAuthEvent({
        timestamp: new Date().toISOString(),
        event: 'login',
        userId: user.id,
        email: user.email,
        success: true,
        correlationId,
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
