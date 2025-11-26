import { gql } from '@apollo/client';

export const SEARCH_POSTCODE_QUERY = gql`
  query SearchPostcode($q: String!, $state: String) {
    searchPostcode(q: $q, state: $state) {
      localities {
        id
        category
        latitude
        location
        longitude
        postcode
        state
      }
    }
  }
`;

export const ME_QUERY = gql`
  query Me {
    me {
      id
      email
      firstName
      lastName
      createdAt
    }
  }
`;

export const VERIFY_ADDRESS_QUERY = gql`
  query VerifyAddress($postcode: String!, $suburb: String!, $state: String!) {
    verifyAddress(postcode: $postcode, suburb: $suburb, state: $state) {
      isValid
      message
      matchedLocality {
        id
        category
        latitude
        location
        longitude
        postcode
        state
      }
    }
  }
`;
