import '@testing-library/jest-dom'

// Mock environment variables for tests
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing-only'
process.env.JWT_EXPIRES_IN = '7d'
process.env.POSTGRES_USER = 'test_user'
process.env.POSTGRES_PASSWORD = 'test_password'
process.env.POSTGRES_DB = 'test_db'
process.env.POSTGRES_HOST = 'localhost'
process.env.POSTGRES_PORT = '5432'
process.env.DATABASE_URL = 'postgresql://test_user:test_password@localhost:5432/test_db'
process.env.AUSTRALIA_POST_API_URL = 'https://test-api.auspost.com.au/test'
process.env.AUSTRALIA_POST_API_TOKEN = 'test-token'
process.env.ELASTICSEARCH_NODE = 'https://test-elasticsearch.local:9200'
process.env.ELASTICSEARCH_API_KEY = 'test-api-key'
process.env.ELASTICSEARCH_INDEX_PREFIX = 'test'
process.env.DISABLE_ELASTICSEARCH_LOGGING = 'true'
process.env.NODE_ENV = 'test'

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(() => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
    back: jest.fn(),
  })),
  usePathname: jest.fn(() => '/'),
  useSearchParams: jest.fn(() => new URLSearchParams()),
}))

// Mock Apollo Client
jest.mock('@apollo/client/react', () => ({
  useLazyQuery: jest.fn(() => [
    jest.fn(),
    {
      data: null,
      loading: false,
      error: null,
    },
  ]),
  useQuery: jest.fn(() => ({
    data: null,
    loading: false,
    error: null,
  })),
  useMutation: jest.fn(() => [
    jest.fn(),
    {
      data: null,
      loading: false,
      error: null,
    },
  ]),
}))

// Suppress console errors in tests unless needed
global.console = {
  ...console,
  error: jest.fn(),
  warn: jest.fn(),
}
