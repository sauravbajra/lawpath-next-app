import { ApolloClient, InMemoryCache, HttpLink, ApolloLink } from '@apollo/client';
import { CorrelationManager } from './correlation';

// Create HTTP link
const httpLink = new HttpLink({
  uri: process.env.NEXT_PUBLIC_API_URL ? `${process.env.NEXT_PUBLIC_API_URL}/api/graphql` : '/api/graphql',
  fetchOptions: {
    cache: 'no-store', // Recommended for Next.js App Router
  },
  credentials: 'same-origin', // Include cookies in requests
});

// Create correlation ID middleware link
const correlationLink = new ApolloLink((operation, forward) => {
  const correlationId = CorrelationManager.getOrCreate();

  // Add correlation ID header to the request
  operation.setContext(({ headers = {} }) => ({
    headers: {
      ...headers,
      'x-correlation-id': correlationId,
    },
  }));

  return forward(operation);
});

// Create Apollo Client instance
export const apolloClient = new ApolloClient({
  link: ApolloLink.from([correlationLink, httpLink]),
  cache: new InMemoryCache(),
  defaultOptions: {
    watchQuery: {
      fetchPolicy: 'cache-and-network',
      nextFetchPolicy: 'cache-first',
    },
    query: {
      fetchPolicy: 'cache-first',
    },
  },
});

// Helper function to create a new client instance (useful for SSR)
export function createApolloClient() {
  const httpLink = new HttpLink({
    uri: process.env.NEXT_PUBLIC_API_URL ? `${process.env.NEXT_PUBLIC_API_URL}/api/graphql` : '/api/graphql',
    fetchOptions: {
      cache: 'no-store',
    },
    credentials: 'same-origin', // Include cookies in requests
  });

  const correlationLink = new ApolloLink((operation, forward) => {
    const correlationId = CorrelationManager.getOrCreate();

    operation.setContext(({ headers = {} }) => ({
      headers: {
        ...headers,
        'x-correlation-id': correlationId,
      },
    }));

    return forward(operation);
  });

  return new ApolloClient({
    link: ApolloLink.from([correlationLink, httpLink]),
    cache: new InMemoryCache(),
    defaultOptions: {
      watchQuery: {
        fetchPolicy: 'cache-and-network',
        nextFetchPolicy: 'cache-first',
      },
      query: {
        fetchPolicy: 'cache-first',
      },
    },
  });
}
