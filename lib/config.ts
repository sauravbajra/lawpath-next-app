/**
 * Application Configuration
 *
 * Centralized configuration management for the application.
 * All magic values and environment-based settings are defined here.
 */

// ============================================================================
// Authentication Configuration
// ============================================================================

export const AUTH_CONFIG = {
  // Bcrypt salt rounds for password hashing
  saltRounds: parseInt(process.env.BCRYPT_SALT_ROUNDS || '10', 10),

  // JWT configuration
  jwtSecret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
} as const;

// ============================================================================
// Cookie Configuration
// ============================================================================

export const COOKIE_CONFIG = {
  // Cookie name for authentication token
  name: process.env.COOKIE_NAME || 'auth-token',

  // Cookie options
  httpOnly: process.env.COOKIE_HTTP_ONLY !== 'false', // Default true, can be disabled with 'false'
  secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
  sameSite: (process.env.COOKIE_SAME_SITE as 'strict' | 'lax' | 'none') || 'lax',
  path: process.env.COOKIE_PATH || '/',

  // Cookie max age in seconds (default: 7 days)
  maxAge: parseInt(process.env.COOKIE_MAX_AGE || String(7 * 24 * 60 * 60), 10),
} as const;

// ============================================================================
// Rate Limiting Configuration
// ============================================================================

export const RATE_LIMIT_CONFIG = {
  // Authentication endpoints (login/register)
  auth: {
    windowMs: parseInt(
      process.env.RATE_LIMIT_AUTH_WINDOW_MS || String(15 * 60 * 1000), // 15 minutes
      10
    ),
    maxAttempts: parseInt(process.env.RATE_LIMIT_AUTH_MAX_ATTEMPTS || '5', 10),
  },

  // API endpoints (GraphQL queries)
  api: {
    windowMs: parseInt(
      process.env.RATE_LIMIT_API_WINDOW_MS || String(60 * 1000), // 1 minute
      10
    ),
    maxAttempts: parseInt(process.env.RATE_LIMIT_API_MAX_ATTEMPTS || '60', 10),
  },
} as const;

// ============================================================================
// Australia Post API Configuration
// ============================================================================

export const AUSTRALIA_POST_CONFIG = {
  apiUrl: process.env.AUSTRALIA_POST_API_URL || '',
  apiToken: process.env.AUSTRALIA_POST_API_TOKEN || '',
  cacheTTL: parseInt(process.env.AUSTRALIA_POST_CACHE_TTL || '300000', 10), // 5 minutes
  timeout: parseInt(process.env.AUSTRALIA_POST_TIMEOUT || '10000', 10), // 10 seconds
} as const;

// ============================================================================
// Elasticsearch Configuration
// ============================================================================

export const ELASTICSEARCH_CONFIG = {
  node: process.env.ELASTICSEARCH_NODE || '',
  apiKey: process.env.ELASTICSEARCH_API_KEY || '',
  indexPrefix: process.env.ELASTICSEARCH_INDEX_PREFIX || 'lawpath',
} as const;

// ============================================================================
// Database Configuration
// ============================================================================

export const DATABASE_CONFIG = {
  user: process.env.POSTGRES_USER || 'postgres',
  password: process.env.POSTGRES_PASSWORD || 'postgres',
  database: process.env.POSTGRES_DB || 'lawpath',
  host: process.env.POSTGRES_HOST || 'localhost',
  port: parseInt(process.env.POSTGRES_PORT || '5432', 10),
} as const;

// ============================================================================
// Application Configuration
// ============================================================================

export const APP_CONFIG = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isDevelopment: process.env.NODE_ENV !== 'production',
  isProduction: process.env.NODE_ENV === 'production',
  apiUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000',
} as const;

// ============================================================================
// Security Configuration
// ============================================================================

export const SECURITY_CONFIG = {
  // Enable HSTS in production
  enableHsts: process.env.ENABLE_HSTS !== 'false' && APP_CONFIG.isProduction,

  // HSTS max age (default: 1 year)
  hstsMaxAge: parseInt(process.env.HSTS_MAX_AGE || '31536000', 10),
} as const;

// ============================================================================
// Configuration Validation
// ============================================================================

/**
 * Validates required configuration values are present
 * Throws an error if critical configuration is missing
 */
export function validateConfig(): void {
  const errors: string[] = [];

  // Check critical environment variables
  if (APP_CONFIG.isProduction) {
    if (AUTH_CONFIG.jwtSecret === 'your-super-secret-jwt-key-change-this-in-production') {
      errors.push('JWT_SECRET must be set in production');
    }

    if (!COOKIE_CONFIG.secure) {
      errors.push('COOKIE_SECURE should be true in production');
    }
  }

  if (!AUSTRALIA_POST_CONFIG.apiUrl) {
    errors.push('AUSTRALIA_POST_API_URL is required');
  }

  if (!AUSTRALIA_POST_CONFIG.apiToken) {
    errors.push('AUSTRALIA_POST_API_TOKEN is required');
  }

  if (errors.length > 0) {
    throw new Error(
      `Configuration validation failed:\n${errors.map(e => `  - ${e}`).join('\n')}`
    );
  }
}
