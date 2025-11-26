# Lawpath Next.js Application

A secure Next.js application with Server Actions authentication, GraphQL API integration with Australia Post API, comprehensive Elasticsearch logging, and production-ready security features.

## Features

- **Secure Authentication**: Server Actions-based JWT authentication with bcrypt password hashing
- **Rate Limiting**: In-memory rate limiting for auth and API endpoints
- **Security Headers**: Comprehensive CSP, HSTS, and security headers via Next.js 16 proxy
- **GraphQL API**: GraphQL Yoga server for flexible data querying
- **Australia Post Integration**: Search postcodes and verify addresses with caching
- **Elasticsearch Logging**: Comprehensive logging for requests, auth events, API calls, and errors
- **PostgreSQL Database**: User data persistence with Prisma ORM
- **TypeScript**: Full type safety across the application
- **Centralized Configuration**: Type-safe configuration management via `lib/config.ts`
- **Comprehensive Testing**: 147 tests covering unit, integration, and component testing
- **Docker Compose**: Containerized PostgreSQL database

## Architecture

### Project Structure

```
lawpath-next-app/
├── app/                          # Next.js App Router
│   ├── __tests__/               # Component tests
│   │   └── page.test.tsx        # Address verification page tests
│   ├── _contexts/               # App-wide React contexts
│   │   ├── __tests__/
│   │   │   └── AuthContext.test.tsx
│   │   └── AuthContext.tsx
│   ├── actions/
│   │   └── auth.ts              # Server Actions for authentication
│   ├── api/
│   │   └── graphql/             # GraphQL Yoga endpoint
│   ├── login/                   # Login page
│   │   └── __tests__/
│   │       └── page.test.tsx
│   ├── register/                # Register page
│   │   └── __tests__/
│   │       └── page.test.tsx
│   ├── logs/                    # Logs viewer page
│   ├── globals.css              # Global styles
│   ├── layout.tsx               # Root layout with proxy
│   └── page.tsx                 # Address verification page
├── lib/
│   ├── __tests__/               # Unit tests
│   │   ├── auth.test.ts
│   │   ├── australia-post.test.ts
│   │   ├── rate-limiter.test.ts
│   │   └── validations.test.ts
│   ├── db/                      # Database clients
│   │   ├── elasticsearch.ts
│   │   └── prisma.ts
│   ├── graphql/                 # GraphQL schema, resolvers, queries
│   │   ├── __tests__/
│   │   │   └── resolvers.test.ts
│   │   ├── schema.ts
│   │   ├── resolvers.ts
│   │   └── queries.ts
│   ├── services/                # Business logic services
│   │   ├── auth.ts
│   │   ├── australia-post.ts
│   │   ├── logger.ts
│   │   └── rate-limiter.ts
│   ├── config.ts                # Centralized configuration
│   ├── validations.ts           # Zod validation schemas
│   └── scripts/                 # CLI scripts
│       └── init-elasticsearch.ts
├── prisma/
│   └── schema.prisma            # Database schema
├── proxy.ts                     # Next.js 16 proxy (auth, security headers, trace IDs)
├── docker-compose.yml           # PostgreSQL container
├── jest.config.js               # Jest configuration
├── jest.setup.js                # Test setup and mocks
├── .env                         # Environment variables (create from .env.example)
├── CLAUDE.md                    # Development guidelines
└── TESTING.md                   # Testing documentation
```

## Tech Stack

- **Framework**: Next.js 16 with App Router
- **Language**: TypeScript
- **Database**: PostgreSQL 16 (Docker)
- **ORM**: Prisma 7
- **GraphQL**: GraphQL Yoga 5
- **Authentication**: JWT + bcryptjs
- **Logging**: Elasticsearch (hosted)
- **Testing**: Jest + React Testing Library
- **Styling**: Tailwind CSS

## Prerequisites

- Node.js 20+
- Docker (for PostgreSQL)
- npm or yarn

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Start PostgreSQL

```bash
docker compose up -d postgres
```

### 3. Initialize Database Schema

```bash
npm run prisma:migrate
npm run prisma:generate
```

### 4. Initialize Elasticsearch Indices

```bash
npm run elasticsearch:init
```

This creates the following indices (based on your `ELASTICSEARCH_INDEX_PREFIX`):
- `{prefix}-logs` - General application logs
- `{prefix}-auth` - Authentication events
- `{prefix}-api-calls` - API request logs
- `{prefix}-errors` - Error logs

### 5. Start Development Server

```bash
npm run dev
```

The application will be available at `http://localhost:3000`

## Environment Variables

Copy `.env.example` to `.env` and update with your configuration:

```bash
cp .env.example .env
```

**See `.env.example` for the complete list of all available configuration options.**

Key configuration areas:
- **Database**: PostgreSQL connection settings
- **Authentication**: JWT secrets, token expiration, bcrypt salt rounds
- **Cookie Settings**: HTTP-only cookies, secure flags, SameSite policy
- **Rate Limiting**: Window sizes and attempt limits for auth and API endpoints
- **Security Headers**: CSP mode, HSTS settings
- **Elasticsearch**: Connection details and logging configuration
- **Australia Post**: API credentials, caching, and timeout settings

All configuration is centralized in `lib/config.ts` with type-safe defaults. Required variables:
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`
- `JWT_SECRET` (⚠️ **must be changed for production!**)
- `ELASTICSEARCH_NODE`, `ELASTICSEARCH_API_KEY`, `ELASTICSEARCH_INDEX_PREFIX`
- `AUSTRALIA_POST_API_URL`, `AUSTRALIA_POST_API_TOKEN`

## API Endpoints

### Authentication (Server Actions)

Authentication is handled via Next.js Server Actions in `app/actions/auth.ts`:

- **`loginAction`**: User login with rate limiting (5 attempts per 15 minutes)
- **`registerAction`**: User registration with rate limiting (5 attempts per 15 minutes)
- **`logoutAction`**: Clear authentication cookie
- **`getCurrentUser`**: Get authenticated user details
- **`isSuperAdmin`**: Check if user has SUPER_ADMIN role

Server Actions automatically set HTTP-only cookies for secure session management. No manual token handling required in the browser.

**Rate Limiting**: Both login and register enforce rate limits per IP address to prevent brute-force attacks.

### GraphQL API

**Endpoint**: `http://localhost:3000/api/graphql`

All GraphQL queries require authentication (authenticated via cookie set by Server Actions).

#### Get Current User
```graphql
query Me {
  me {
    id
    email
    firstName
    lastName
    role
  }
}
```

#### Search Postcode (Rate Limited: 60 requests/minute)
```graphql
query SearchPostcode {
  searchPostcode(q: "3004", state: "VIC") {
    localities {
      id
      location
      postcode
      state
      category
      latitude
      longitude
    }
  }
}
```

#### Verify Address (Rate Limited: 60 requests/minute)
```graphql
query VerifyAddress {
  verifyAddress(
    postcode: "3004"
    suburb: "Melbourne"
    state: "VIC"
  ) {
    isValid
    message
    matchedLocality {
      id
      location
      postcode
      state
      category
      latitude
      longitude
    }
  }
}
```

**Authentication**: Requests are authenticated via HTTP-only cookies (automatically included by browser).

**Rate Limiting**: API queries enforce 60 requests per minute per IP + userId combination.

## Database Schema

### User Model
```prisma
model User {
  id        String   @id @default(cuid())
  email     String   @unique
  password  String
  firstName String?
  lastName  String?
  role      String   @default("USER")
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@map("users")
}
```

**Note**: The first registered user automatically receives the `SUPER_ADMIN` role. Super admins have access to the logs viewer at `/logs`.

## Logging

All requests, authentication events, external API calls, and errors are logged to Elasticsearch:

- **Request Logs**: Method, path, status code, duration, user ID
- **Auth Events**: Login/register success/failure, email, timestamps
- **API Calls**: External API requests (Australia Post), duration, errors
- **Error Logs**: Stack traces, error codes, context

### Viewing Logs

The application includes a built-in logs viewer at `/logs`:

1. **Access**: Login to the application and click "View Logs" button
2. **Filter by Type**: Switch between logs, auth events, API calls, and errors
3. **Search**: Search across log messages, emails, paths, and other fields
4. **Real-time**: Refresh to see the latest logs
5. **Details**: Expand individual logs to see additional metadata

The logs viewer queries Elasticsearch directly and provides a clean, filterable interface without requiring Kibana.

## Development Scripts

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linter
npm run lint

# Testing commands
npm test                     # Run all tests once
npm run test:watch           # Run tests in watch mode
npm run test:coverage        # Run tests with coverage report
npm run test:ci              # Run tests in CI mode

# Prisma commands
npm run prisma:generate      # Generate Prisma client
npm run prisma:migrate       # Run database migrations
npm run prisma:studio        # Open Prisma Studio GUI

# Elasticsearch
npm run elasticsearch:init   # Initialize Elasticsearch indices
```

## Testing

The application includes a comprehensive test suite with **9 test suites** and **147 tests** covering unit, integration, and component testing.

### Test Coverage

- **Unit Tests**: Authentication utilities, rate limiting, validations, Australia Post service
- **Integration Tests**: GraphQL resolvers with mocked dependencies
- **Component Tests**: React components, forms, authentication flow
- **Context Tests**: Authentication context provider

### Running Tests

```bash
# Run all tests once
npm test

# Run tests in watch mode (for development)
npm run test:watch

# Generate coverage report
npm run test:coverage

# Run tests in CI mode (for CI/CD pipelines)
npm run test:ci
```

### Test Files

All test files are colocated with the code they test in `__tests__/` directories:
- `lib/__tests__/` - Unit tests for utilities and services
- `lib/graphql/__tests__/` - Integration tests for GraphQL resolvers
- `app/__tests__/` - Component tests for pages
- `app/_contexts/__tests__/` - Context provider tests
- `app/login/__tests__/` - Login page tests
- `app/register/__tests__/` - Registration page tests

### Coverage Goals

The test suite targets **70% coverage** across all metrics (branches, functions, lines, statements). Current coverage is tracked in the coverage report.

### Documentation

For detailed testing documentation, including:
- Writing new tests
- Testing patterns and best practices
- Mocking strategies
- Troubleshooting test failures

See **[TESTING.md](./TESTING.md)** for the complete testing guide.

## Security Features

### Authentication & Authorization
- **Password Hashing**: bcryptjs with configurable salt rounds (default: 10)
- **JWT Tokens**: Secure token-based authentication with HTTP-only cookies
- **Cookie Security**: Configurable `httpOnly`, `secure`, `sameSite`, and `maxAge` settings
- **Token Validation**: Automatic token verification via proxy
- **Role-Based Access**: Super admin role for privileged operations

### Rate Limiting
- **Authentication**: 5 attempts per 15 minutes per IP (login/register)
- **API Queries**: 60 requests per minute per IP + userId (GraphQL queries)
- **Sliding Window**: Uses sliding window algorithm (not fixed window)
- **Automatic Cleanup**: Stale entries cleaned up every 5 minutes

### Security Headers (via Next.js 16 Proxy)
- **Content Security Policy (CSP)**: Strict resource loading policies
  - Configurable mode: `enforce` (production) or `report-only` (development)
  - Optional violation reporting via `CSP_REPORT_URI`
- **X-Frame-Options**: DENY (prevents clickjacking)
- **X-Content-Type-Options**: nosniff (prevents MIME sniffing)
- **Referrer-Policy**: strict-origin-when-cross-origin
- **Permissions-Policy**: Disables camera, microphone, geolocation, interest-cohort
- **HSTS**: Strict-Transport-Security (auto-enabled in production)
- **CSRF Protection**: Built-in Next.js Server Actions CSRF protection + SameSite cookies

### Request Tracking
- **Trace IDs**: Unique trace ID per request (auto-generated or from header)
- **Correlation IDs**: Propagated across service boundaries
- **Elasticsearch Logging**: All security events logged with full context

### Configuration Security
- **Centralized Config**: All security settings in `lib/config.ts`
- **Environment Variables**: Sensitive data in `.env` (gitignored)
- **Configuration Validation**: Startup validation ensures critical settings are secure

## UI Features

- **Login/Register Forms**: Clean, responsive authentication UI
- **Address Verification**: Verify postcode, suburb, and state against Australia Post API
- **Google Maps Integration**: Display verified locations on an embedded map
- **Logs Viewer**: Built-in interface to view and search Elasticsearch logs
- **Responsive Design**: Mobile-friendly Tailwind CSS styling

## Production Checklist

Before deploying to production:

### Critical Security
1. ⚠️ Change `JWT_SECRET` to a strong random secret (current default is for development only)
2. ⚠️ Ensure `COOKIE_SECURE=true` (auto-enabled in production)
3. ⚠️ Verify `ENABLE_HSTS=true` (auto-enabled in production)
4. Set `CSP_MODE=enforce` (default in production)
5. Review and customize `CSP_REPORT_URI` for violation monitoring

### Database & Infrastructure
6. Update PostgreSQL credentials for production database
7. Set up database backups and retention policies
8. Configure PostgreSQL connection pooling for production load
9. Review Elasticsearch retention and backup policies

### Configuration & Monitoring
10. Set `NODE_ENV=production`
11. Review rate limiting thresholds for production traffic patterns
12. Configure external rate limiting (Redis) if using multiple instances
13. Set up monitoring for Elasticsearch logs and alerts
14. Test security headers with securityheaders.com

### Authentication & Cookies
15. Review `BCRYPT_SALT_ROUNDS` (10-12 recommended)
16. Configure `COOKIE_SAME_SITE` based on your domain setup
17. Set appropriate `JWT_EXPIRES_IN` and `COOKIE_MAX_AGE`

### External Services
18. Update Australia Post API credentials for production
19. Review `AUSTRALIA_POST_CACHE_TTL` and `AUSTRALIA_POST_TIMEOUT` for production needs
20. Verify Elasticsearch cluster is production-ready

### Testing & Validation
21. ✅ Run `npm run test:ci` to ensure all 147 tests pass
22. ✅ Verify test coverage meets 70% threshold (or adjust as needed)
23. Test authentication flow end-to-end
24. Verify CSP doesn't block legitimate resources
25. Load test rate limiting thresholds

## Troubleshooting

### PostgreSQL Connection Issues
```bash
# Check if container is running
docker compose ps

# View container logs
docker compose logs postgres

# Restart container
docker compose restart postgres
```

### Prisma Issues
```bash
# Reset database (WARNING: deletes all data)
npx prisma migrate reset

# View database in Prisma Studio
npm run prisma:studio
```

### Elasticsearch Connection
- Verify API key is correct
- Check network connectivity to Elasticsearch cluster
- Ensure indices are created: `npm run elasticsearch:init`

### Test Failures
```bash
# Clear Jest cache
npx jest --clearCache

# Run tests with verbose output
npm test -- --verbose

# Run a specific test file
npm test -- path/to/test-file.test.ts

# Debug a failing test
npm test -- --no-coverage --runInBand path/to/test-file.test.ts
```

For detailed troubleshooting, see [TESTING.md](./TESTING.md).

