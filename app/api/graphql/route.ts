import { createYoga } from 'graphql-yoga';
import { createSchema } from 'graphql-yoga';
import { typeDefs } from '@/graphql/schema';
import { resolvers } from '@/graphql/resolvers';
import { AuthUtils } from '@/lib/auth';
import { logger } from '@/lib/logger';

const { handleRequest } = createYoga({
  schema: createSchema({
    typeDefs,
    resolvers,
  }),
  graphqlEndpoint: '/api/graphql',
  fetchAPI: { Response },
  context: async ({ request }) => {
    const authHeader = request.headers.get('authorization');
    const token = AuthUtils.extractTokenFromHeader(authHeader);

    if (token) {
      const decoded = AuthUtils.verifyToken(token);

      if (decoded) {
        return {
          userId: decoded.userId,
          email: decoded.email,
          req: request,
        };
      }
    }

    return { req: request };
  },
});

async function logRequest(request: Request) {
  const startTime = Date.now();
  const requestId = crypto.randomUUID();

  try {
    const response = await handleRequest(request, {});
    const duration = Date.now() - startTime;

    await logger.logApiCall({
      timestamp: new Date().toISOString(),
      method: request.method,
      path: '/api/graphql',
      statusCode: response.status,
      duration,
      requestId,
    });

    return response;
  } catch (error: any) {
    const duration = Date.now() - startTime;

    await logger.logApiCall({
      timestamp: new Date().toISOString(),
      method: request.method,
      path: '/api/graphql',
      duration,
      requestId,
      error: error.message,
    });

    throw error;
  }
}

export { logRequest as GET, logRequest as POST };
