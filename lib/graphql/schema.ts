export const typeDefs = `#graphql
  type User {
    id: ID!
    email: String!
    firstName: String
    lastName: String
    createdAt: String!
  }

  type Locality {
    category: String!
    id: Int!
    latitude: Float!
    location: String!
    longitude: Float!
    postcode: String!
    state: String!
  }

  type PostcodeSearchResult {
    localities: [Locality!]!
  }

  type AddressVerificationResult {
    isValid: Boolean!
    message: String!
    matchedLocality: Locality
  }

  type Query {
    me: User
    searchPostcode(q: String!, state: String): PostcodeSearchResult!
    verifyAddress(postcode: String!, suburb: String!, state: String!): AddressVerificationResult!
  }
`;
