/**
 * GraphQL Resolver Utilities
 * Reusable helper functions for GraphQL resolvers
 */

import { GraphQLError } from 'graphql';
import { apiRateLimiter } from '@/lib/services/rate-limiter';
import type { GraphQLContext } from '@/lib/graphql/resolvers';

/**
 * Checks if user is authenticated, throws GraphQLError if not
 * @param context - GraphQL context
 * @throws GraphQLError with UNAUTHENTICATED code if userId is not present
 */
export function requireAuth(context: GraphQLContext): void {
  if (!context.userId) {
    throw new GraphQLError('Not authenticated', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
}

/**
 * Checks rate limit for API operations
 * @param context - GraphQL context
 * @param operation - Operation name for logging
 * @throws GraphQLError with RATE_LIMIT_EXCEEDED code if limit exceeded
 */
export async function checkApiRateLimit(
  context: GraphQLContext,
  operation: string
): Promise<void> {
  const clientIp = context.clientIp || 'unknown';
  const rateLimitResult = await apiRateLimiter.checkLimit(
    `api:${clientIp}:${context.userId}`,
    {
      operation,
      traceId: context.traceId,
      correlationId: context.correlationId,
    }
  );

  if (!rateLimitResult.allowed) {
    throw new GraphQLError('Too many API requests. Please try again later.', {
      extensions: {
        code: 'RATE_LIMIT_EXCEEDED',
        remaining: rateLimitResult.remaining,
        resetAt: rateLimitResult.resetAt.toISOString(),
      },
    });
  }
}
