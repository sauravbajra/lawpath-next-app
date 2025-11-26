import { ApolloClient, InMemoryCache, ApolloLink } from '@apollo/client';
import { createHttpLink, createCorrelationLink } from './utils/apollo-factory';

const httpLink = createHttpLink();
const correlationLink = createCorrelationLink();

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
  return new ApolloClient({
    link: ApolloLink.from([createCorrelationLink(), createHttpLink()]),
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
