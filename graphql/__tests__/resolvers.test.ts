import { resolvers, GraphQLContext } from '../resolvers';
import { GraphQLError } from 'graphql';

// Mock dependencies
jest.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
    },
  },
}));

jest.mock('@/lib/australia-post', () => ({
  australiaPostService: {
    searchPostcode: jest.fn(),
  },
}));

jest.mock('@/lib/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    logAuthEvent: jest.fn(),
    logApiCall: jest.fn(),
  },
}));

jest.mock('@/lib/auth', () => ({
  AuthUtils: {
    hashPassword: jest.fn((password: string) =>
      Promise.resolve(`hashed_${password}`)
    ),
    verifyPassword: jest.fn(
      (password: string, hashedPassword: string) =>
        Promise.resolve(hashedPassword === `hashed_${password}`)
    ),
    generateToken: jest.fn(() => 'mock-jwt-token'),
  },
}));

describe('GraphQL Resolvers', () => {
  const { prisma } = require('@/lib/prisma');
  const { australiaPostService } = require('@/lib/australia-post');
  const { AuthUtils } = require('@/lib/auth');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Query.me', () => {
    it('should return user data for authenticated user', async () => {
      const mockUser = {
        id: 'user123',
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe',
        createdAt: new Date('2024-01-01'),
      };

      prisma.user.findUnique.mockResolvedValue(mockUser);

      const context: GraphQLContext = {
        userId: 'user123',
        email: 'test@example.com',
        role: 'USER',
        req: {} as Request,
      };

      const result = await resolvers.Query.me({}, {}, context);

      expect(result).toEqual(mockUser);
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user123' },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          createdAt: true,
        },
      });
    });

    it('should throw error for unauthenticated user', async () => {
      const context: GraphQLContext = {
        req: {} as Request,
      };

      await expect(resolvers.Query.me({}, {}, context)).rejects.toThrow(
        GraphQLError
      );
      await expect(resolvers.Query.me({}, {}, context)).rejects.toThrow(
        'Not authenticated'
      );
    });

    it('should throw error if user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const context: GraphQLContext = {
        userId: 'nonexistent',
        email: 'test@example.com',
        role: 'USER',
        req: {} as Request,
      };

      await expect(resolvers.Query.me({}, {}, context)).rejects.toThrow(
        'User not found'
      );
    });
  });

  describe('Query.searchPostcode', () => {
    it('should return localities for authenticated user', async () => {
      const mockLocalities = [
        {
          category: 'Delivery Area',
          id: 123,
          latitude: -37.8136,
          location: 'MELBOURNE',
          longitude: 144.9631,
          postcode: '3000',
          state: 'VIC',
        },
      ];

      australiaPostService.searchPostcode.mockResolvedValue({
        localities: { locality: mockLocalities },
      });

      const context: GraphQLContext = {
        userId: 'user123',
        email: 'test@example.com',
        role: 'USER',
        req: {} as Request,
        traceId: 'trace-123',
        correlationId: 'corr-123',
      };

      const result = await resolvers.Query.searchPostcode(
        {},
        { q: '3000', state: 'VIC' },
        context
      );

      expect(result.localities).toEqual(mockLocalities);
      expect(australiaPostService.searchPostcode).toHaveBeenCalledWith(
        { q: '3000', state: 'VIC' },
        'trace-123',
        'corr-123'
      );
    });

    it('should throw error for unauthenticated user', async () => {
      const context: GraphQLContext = {
        req: {} as Request,
      };

      await expect(
        resolvers.Query.searchPostcode({}, { q: '3000' }, context)
      ).rejects.toThrow('Not authenticated');
    });

    it('should handle API errors gracefully', async () => {
      australiaPostService.searchPostcode.mockRejectedValue(
        new Error('API Error')
      );

      const context: GraphQLContext = {
        userId: 'user123',
        email: 'test@example.com',
        role: 'USER',
        req: {} as Request,
      };

      await expect(
        resolvers.Query.searchPostcode({}, { q: '3000' }, context)
      ).rejects.toThrow('Failed to search postcode');
    });
  });

  describe('Query.verifyAddress', () => {
    it('should verify valid address with exact match', async () => {
      const mockLocalities = [
        {
          category: 'Delivery Area',
          id: 123,
          latitude: -37.8136,
          location: 'Melbourne',
          longitude: 144.9631,
          postcode: '3000',
          state: 'VIC',
        },
      ];

      australiaPostService.searchPostcode.mockResolvedValue({
        localities: { locality: mockLocalities },
      });

      const context: GraphQLContext = {
        userId: 'user123',
        email: 'test@example.com',
        role: 'USER',
        req: {} as Request,
      };

      const result = await resolvers.Query.verifyAddress(
        {},
        { postcode: '3000', suburb: 'Melbourne', state: 'VIC' },
        context
      );

      expect(result.isValid).toBe(true);
      expect(result.matchedLocality).toBeDefined();
      expect(result.matchedLocality?.postcode).toBe('3000');
    });

    it('should reject invalid address', async () => {
      australiaPostService.searchPostcode.mockResolvedValue({
        localities: { locality: [] },
      });

      const context: GraphQLContext = {
        userId: 'user123',
        email: 'test@example.com',
        role: 'USER',
        req: {} as Request,
      };

      const result = await resolvers.Query.verifyAddress(
        {},
        { postcode: '9999', suburb: 'Invalid', state: 'VIC' },
        context
      );

      expect(result.isValid).toBe(false);
      expect(result.matchedLocality).toBeNull();
    });

    it('should handle partial suburb match', async () => {
      const mockLocalities = [
        {
          category: 'Delivery Area',
          id: 123,
          latitude: -37.8136,
          location: 'East Melbourne',
          longitude: 144.9631,
          postcode: '3000',
          state: 'VIC',
        },
      ];

      australiaPostService.searchPostcode.mockResolvedValue({
        localities: { locality: mockLocalities },
      });

      const context: GraphQLContext = {
        userId: 'user123',
        email: 'test@example.com',
        role: 'USER',
        req: {} as Request,
      };

      const result = await resolvers.Query.verifyAddress(
        {},
        { postcode: '3000', suburb: 'Melbourne', state: 'VIC' },
        context
      );

      expect(result.isValid).toBe(true);
      expect(result.message).toContain('partial match');
    });

    it('should throw error for unauthenticated user', async () => {
      const context: GraphQLContext = {
        req: {} as Request,
      };

      await expect(
        resolvers.Query.verifyAddress(
          {},
          { postcode: '3000', suburb: 'Melbourne', state: 'VIC' },
          context
        )
      ).rejects.toThrow('Not authenticated');
    });

    it('should validate input with schema', async () => {
      const context: GraphQLContext = {
        userId: 'user123',
        email: 'test@example.com',
        role: 'USER',
        req: {} as Request,
      };

      await expect(
        resolvers.Query.verifyAddress(
          {},
          { postcode: '300', suburb: 'Melbourne', state: 'VIC' }, // Invalid postcode
          context
        )
      ).rejects.toThrow(GraphQLError);
    });
  });

  describe('Mutation.register', () => {
    it('should register new user successfully', async () => {
      const mockUser = {
        id: 'user123',
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe',
        role: 'USER',
        createdAt: new Date('2024-01-01'),
      };

      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.count.mockResolvedValue(1); // Not first user
      prisma.user.create.mockResolvedValue(mockUser);

      const result = await resolvers.Mutation.register(
        {},
        {
          email: 'test@example.com',
          password: 'Password123',
          firstName: 'John',
          lastName: 'Doe',
        },
        {} as GraphQLContext
      );

      expect(result.token).toBe('mock-jwt-token');
      expect(result.user).toEqual(mockUser);
      expect(AuthUtils.hashPassword).toHaveBeenCalledWith('Password123');
    });

    it('should assign SUPER_ADMIN role to first user', async () => {
      const mockUser = {
        id: 'user123',
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe',
        role: 'SUPER_ADMIN',
        createdAt: new Date('2024-01-01'),
      };

      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.count.mockResolvedValue(0); // First user
      prisma.user.create.mockResolvedValue(mockUser);

      const result = await resolvers.Mutation.register(
        {},
        {
          email: 'test@example.com',
          password: 'Password123',
        },
        {} as GraphQLContext
      );

      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            role: 'SUPER_ADMIN',
          }),
        })
      );
    });

    it('should reject duplicate email', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'existing-user',
        email: 'test@example.com',
      });

      await expect(
        resolvers.Mutation.register(
          {},
          {
            email: 'test@example.com',
            password: 'Password123',
          },
          {} as GraphQLContext
        )
      ).rejects.toThrow('Email already exists');
    });

    it('should validate weak password', async () => {
      await expect(
        resolvers.Mutation.register(
          {},
          {
            email: 'test@example.com',
            password: 'weak', // Too weak
          },
          {} as GraphQLContext
        )
      ).rejects.toThrow(GraphQLError);
    });

    it('should validate invalid email', async () => {
      await expect(
        resolvers.Mutation.register(
          {},
          {
            email: 'not-an-email',
            password: 'Password123',
          },
          {} as GraphQLContext
        )
      ).rejects.toThrow(GraphQLError);
    });
  });

  describe('Mutation.login', () => {
    it('should login user successfully', async () => {
      const mockUser = {
        id: 'user123',
        email: 'test@example.com',
        password: 'hashed_Password123',
        firstName: 'John',
        lastName: 'Doe',
        role: 'USER',
        createdAt: new Date('2024-01-01'),
      };

      prisma.user.findUnique.mockResolvedValue(mockUser);

      const result = await resolvers.Mutation.login(
        {},
        {
          email: 'test@example.com',
          password: 'Password123',
        },
        {} as GraphQLContext
      );

      expect(result.token).toBe('mock-jwt-token');
      expect(result.user).toBeDefined();
      expect(result.user.email).toBe('test@example.com');
      expect(AuthUtils.verifyPassword).toHaveBeenCalledWith(
        'Password123',
        'hashed_Password123'
      );
    });

    it('should reject non-existent user', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        resolvers.Mutation.login(
          {},
          {
            email: 'nonexistent@example.com',
            password: 'Password123',
          },
          {} as GraphQLContext
        )
      ).rejects.toThrow('Invalid credentials');
    });

    it('should reject incorrect password', async () => {
      const mockUser = {
        id: 'user123',
        email: 'test@example.com',
        password: 'hashed_DifferentPassword',
        firstName: 'John',
        lastName: 'Doe',
        role: 'USER',
        createdAt: new Date('2024-01-01'),
      };

      prisma.user.findUnique.mockResolvedValue(mockUser);

      await expect(
        resolvers.Mutation.login(
          {},
          {
            email: 'test@example.com',
            password: 'WrongPassword123',
          },
          {} as GraphQLContext
        )
      ).rejects.toThrow('Invalid credentials');
    });

    it('should validate input', async () => {
      await expect(
        resolvers.Mutation.login(
          {},
          {
            email: 'not-an-email',
            password: 'Password123',
          },
          {} as GraphQLContext
        )
      ).rejects.toThrow(GraphQLError);
    });
  });
});
