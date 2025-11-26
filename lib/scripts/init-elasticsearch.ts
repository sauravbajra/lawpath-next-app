import 'dotenv/config';
import { elasticClient, INDICES } from '../db/elasticsearch';

async function initializeIndices() {
  try {
    console.log('Initializing Elasticsearch indices...');

    const indices = Object.values(INDICES);

    for (const index of indices) {
      const exists = await elasticClient.indices.exists({ index });

      if (!exists) {
        console.log(`Creating index: ${index}`);

        await elasticClient.indices.create({
          index,
          mappings: {
            properties: {
              '@timestamp': { type: 'date' },
              timestamp: { type: 'date' },
              message: { type: 'text' },
              level: { type: 'keyword' },
              context: { type: 'keyword' },
              userId: { type: 'keyword' },
              requestId: { type: 'keyword' },
              event: { type: 'keyword' },
              success: { type: 'boolean' },
              email: { type: 'keyword' },
              method: { type: 'keyword' },
              path: { type: 'text' },
              statusCode: { type: 'integer' },
              duration: { type: 'long' },
              externalApi: { type: 'keyword' },
              stack: { type: 'text' },
              code: { type: 'keyword' },
              ip: { type: 'ip' },
              userAgent: { type: 'text' },
            },
          },
        });

        console.log(`✓ Index created: ${index}`);
      } else {
        console.log(`✓ Index already exists: ${index}`);
      }
    }

    console.log('Elasticsearch indices initialized successfully!');
  } catch (error) {
    console.error('Failed to initialize Elasticsearch indices:', error);
    throw error;
  }
}

if (require.main === module) {
  initializeIndices()
    .then(() => {
      console.log('Done!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Error:', error);
      process.exit(1);
    });
}

export { initializeIndices };
