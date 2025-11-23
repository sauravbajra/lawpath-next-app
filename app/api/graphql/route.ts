import { createYoga } from 'graphql-yoga';
import { createSchema } from 'graphql-yoga';
import { typeDefs } from '@/graphql/schema';
import { resolvers, GraphQLContext } from '@/graphql/resolvers';
import { AuthUtils } from '@/lib/auth';
import { logger } from '@/lib/logger';

// Helper to parse cookies from request headers
function getCookieValue(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;

  const cookies = cookieHeader.split(';').map(c => c.trim());
  const cookie = cookies.find(c => c.startsWith(`${name}=`));

  return cookie?.substring(name.length + 1);
}

const { handleRequest } = createYoga({
  schema: createSchema({
    typeDefs,
    resolvers,
  }),
  graphqlEndpoint: '/api/graphql',
  fetchAPI: { Response },
  context: async ({ request }): Promise<GraphQLContext> => {
    // Read token from HTTP-only cookie
    const cookieHeader = request.headers.get('cookie');
    const token = getCookieValue(cookieHeader, 'auth-token');
    const traceId = request.headers.get('x-trace-id') || undefined;
    const correlationId = request.headers.get('x-correlation-id') || undefined;

    if (token) {
      const decoded = AuthUtils.verifyToken(token);

      if (decoded) {
        return {
          userId: decoded.userId,
          email: decoded.email,
          role: decoded.role,
          req: request,
          traceId,
          correlationId,
        };
      }
    }

    return { req: request, traceId, correlationId };
  },
});

async function logRequest(request: Request) {
  const startTime = Date.now();
  const traceId = request.headers.get('x-trace-id') || undefined;
  const correlationId = request.headers.get('x-correlation-id') || undefined;

  try {
    const response = await handleRequest(request, {});
    const duration = Date.now() - startTime;

    await logger.logApiCall({
      timestamp: new Date().toISOString(),
      method: request.method,
      path: '/api/graphql',
      statusCode: response.status,
      duration,
      traceId,
      correlationId,
    });

    return response;
  } catch (error: any) {
    const duration = Date.now() - startTime;

    await logger.logApiCall({
      timestamp: new Date().toISOString(),
      method: request.method,
      path: '/api/graphql',
      duration,
      traceId,
      correlationId,
      error: error.message,
    });

    throw error;
  }
}

export { logRequest as GET, logRequest as POST };
