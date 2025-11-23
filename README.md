# Lawpath Next.js Application

A secure Next.js application with custom authentication, GraphQL API integration with Australia Post API, and comprehensive Elasticsearch logging.

## Features

- **Secure Authentication**: Custom JWT-based authentication with bcrypt password hashing
- **GraphQL API**: GraphQL Yoga server for flexible data querying
- **REST API**: Alternative REST endpoints for authentication
- **Australia Post Integration**: Search postcodes and locations via GraphQL
- **Elasticsearch Logging**: Comprehensive logging for requests, auth events, API calls, and errors
- **PostgreSQL Database**: User data persistence with Prisma ORM
- **TypeScript**: Full type safety across the application
- **Docker Compose**: Containerized PostgreSQL database

## Architecture

```
lawpath-next-app/
├── app/                          # Next.js App Router
│   ├── api/
│   │   ├── auth/                # REST authentication endpoints
│   │   │   ├── login/
│   │   │   └── register/
│   │   └── graphql/             # GraphQL Yoga endpoint
│   ├── globals.css              # Global styles
│   ├── layout.tsx               # Root layout
│   └── page.tsx                 # Main page with UI
├── graphql/
│   ├── schema.ts                # GraphQL type definitions
│   └── resolvers.ts             # GraphQL resolvers
├── lib/
│   ├── auth.ts                  # Authentication utilities (JWT, bcrypt)
│   ├── australia-post.ts        # Australia Post API service
│   ├── elasticsearch.ts         # Elasticsearch client
│   ├── logger.ts                # Comprehensive logging service
│   ├── prisma.ts                # Prisma client singleton
│   └── init-elasticsearch.ts    # Elasticsearch index initialization
├── prisma/
│   └── schema.prisma            # Database schema
├── docker-compose.yml           # PostgreSQL container
└── .env                         # Environment variables
```

## Tech Stack

- **Framework**: Next.js 16 with App Router
- **Language**: TypeScript
- **Database**: PostgreSQL 16 (Docker)
- **ORM**: Prisma 7
- **GraphQL**: GraphQL Yoga 5
- **Authentication**: JWT + bcryptjs
- **Logging**: Elasticsearch (hosted)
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

The `.env` file should contain:

```env
# Database
# PostgreSQL Configuration (used by Docker Compose and Prisma)
POSTGRES_USER="pg-user"
POSTGRES_PASSWORD="pg-pass"
POSTGRES_DB="pg-db"

# JWT Secret (generate a strong secret for production)
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"
JWT_EXPIRES_IN="7d"

# Australia Post API
AUSTRALIA_POST_API_URL="https://xxxxxxxxxx.execute-api.xxxxxx.amazonaws.com/xxxxxx/postcode/search.json"
AUSTRALIA_POST_API_TOKEN="your-australia-post-api-token"

# Elasticsearch
ELASTICSEARCH_NODE="https://xxxxxxxxxx.es.xxxxxx.aws.elastic.cloud:443"
ELASTICSEARCH_API_KEY="your-elasticsearch-api-key"
ELASTICSEARCH_INDEX_PREFIX="your-name-or-environment"

# Next.js
NEXT_PUBLIC_API_URL="http://localhost:3000"
```

## API Endpoints

### REST API

#### Register
```bash
POST /api/auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe"
}
```

#### Login
```bash
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

### GraphQL API

**Endpoint**: `http://localhost:3000/api/graphql`

#### Register Mutation
```graphql
mutation Register {
  register(
    email: "user@example.com"
    password: "password123"
    firstName: "John"
    lastName: "Doe"
  ) {
    token
    user {
      id
      email
      firstName
      lastName
    }
  }
}
```

#### Login Mutation
```graphql
mutation Login {
  login(
    email: "user@example.com"
    password: "password123"
  ) {
    token
    user {
      id
      email
      firstName
      lastName
    }
  }
}
```

#### Search Postcode Query (Requires Authentication)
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

Add the JWT token in headers:
```
Authorization: Bearer <your-token>
```

## Database Schema

### User Model
```prisma
model User {
  id        String   @id @default(cuid())
  email     String   @unique
  password  String
  firstName String?
  lastName  String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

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

# Prisma commands
npm run prisma:generate      # Generate Prisma client
npm run prisma:migrate       # Run database migrations
npm run prisma:studio        # Open Prisma Studio GUI

# Elasticsearch
npm run elasticsearch:init   # Initialize Elasticsearch indices
```

## Security Features

- **Password Hashing**: bcryptjs with 10 salt rounds
- **JWT Tokens**: Secure token-based authentication
- **Token Validation**: Automatic token verification on protected routes
- **Secure Headers**: Authorization via Bearer tokens
- **Environment Variables**: Sensitive data in .env file (gitignored)

## UI Features

- **Login/Register Forms**: Clean, responsive authentication UI
- **Address Verification**: Verify postcode, suburb, and state against Australia Post API
- **Google Maps Integration**: Display verified locations on an embedded map
- **Logs Viewer**: Built-in interface to view and search Elasticsearch logs
- **Responsive Design**: Mobile-friendly Tailwind CSS styling

## Production Checklist

Before deploying to production:

1. Change `JWT_SECRET` to a strong random secret
2. Update database credentials
3. Enable HTTPS
4. Set `NODE_ENV=production`
5. Review CORS settings for GraphQL endpoint
6. Set up database backups
7. Configure rate limiting
8. Review Elasticsearch retention policies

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

## License

ISC

## Support

For issues or questions, please create an issue in the repository.
