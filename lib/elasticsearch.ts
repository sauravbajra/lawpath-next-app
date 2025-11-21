import { Client } from '@elastic/elasticsearch';

if (!process.env.ELASTICSEARCH_NODE) {
  throw new Error('ELASTICSEARCH_NODE is not defined in environment variables');
}

if (!process.env.ELASTICSEARCH_API_KEY) {
  throw new Error('ELASTICSEARCH_API_KEY is not defined in environment variables');
}

export const elasticClient = new Client({
  node: process.env.ELASTICSEARCH_NODE,
  auth: {
    apiKey: process.env.ELASTICSEARCH_API_KEY,
  },
});

export const INDICES = {
  LOGS: `${process.env.ELASTICSEARCH_INDEX_PREFIX}-logs`,
  AUTH: `${process.env.ELASTICSEARCH_INDEX_PREFIX}-auth`,
  API_CALLS: `${process.env.ELASTICSEARCH_INDEX_PREFIX}-api-calls`,
  ERRORS: `${process.env.ELASTICSEARCH_INDEX_PREFIX}-errors`,
};
