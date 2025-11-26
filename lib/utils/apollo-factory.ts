/**
 * Apollo Client Factory Functions
 * Reusable functions for creating Apollo Client instances
 */

import { HttpLink, ApolloLink } from '@apollo/client';
import { CorrelationManager } from '@/lib/correlation';

/**
 * Creates HttpLink with standard configuration
 * @returns Configured HttpLink instance
 */
export function createHttpLink(): HttpLink {
  return new HttpLink({
    uri: process.env.NEXT_PUBLIC_API_URL
      ? `${process.env.NEXT_PUBLIC_API_URL}/api/graphql`
      : '/api/graphql',
    fetchOptions: {
      cache: 'no-store',
    },
    credentials: 'same-origin',
  });
}

/**
 * Creates correlation ID link for Apollo Client
 * Automatically injects x-correlation-id header into all requests
 * @returns Configured ApolloLink instance
 */
export function createCorrelationLink(): ApolloLink {
  return new ApolloLink((operation, forward) => {
    const correlationId = CorrelationManager.getOrCreate();

    operation.setContext(({ headers = {} }) => ({
      headers: {
        ...headers,
        'x-correlation-id': correlationId,
      },
    }));

    return forward(operation);
  });
}
