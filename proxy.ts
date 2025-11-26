import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import { SECURITY_CONFIG, COOKIE_CONFIG, AUTH_CONFIG } from './lib/config';

const JWT_SECRET = new TextEncoder().encode(AUTH_CONFIG.jwtSecret);

// Public routes that don't require authentication
const publicRoutes = ['/login', '/register'];

// API routes that don't require authentication
const publicApiRoutes = ['/api/graphql']; // GraphQL handles its own auth

async function verifyToken(token: string): Promise<boolean> {
  try {
    await jwtVerify(token, JWT_SECRET);
    return true;
  } catch {
    return false;
  }
}

function addSecurityHeaders(response: NextResponse): void {
  // Prevent clickjacking attacks
  response.headers.set('X-Frame-Options', 'DENY');

  // Prevent MIME type sniffing
  response.headers.set('X-Content-Type-Options', 'nosniff');

  // Control referrer information
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Disable browser features that could be exploited
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), interest-cohort=()'
  );

  // Enable XSS protection (legacy browsers)
  response.headers.set('X-XSS-Protection', '1; mode=block');

  // Strict Transport Security (HSTS) - only in production with HTTPS
  if (SECURITY_CONFIG.enableHsts) {
    response.headers.set(
      'Strict-Transport-Security',
      `max-age=${SECURITY_CONFIG.hstsMaxAge}; includeSubDomains; preload`
    );
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Generate a unique trace ID for this request
  const traceId = crypto.randomUUID();

  // Get or generate correlation ID for tracking user sessions
  const existingCorrelationId = request.headers.get('x-correlation-id');
  const correlationId = existingCorrelationId || crypto.randomUUID();

  // Check if route is public
  const isPublicRoute = publicRoutes.some(route => pathname.startsWith(route));
  const isPublicApiRoute = publicApiRoutes.some(route => pathname.startsWith(route));

  // Skip auth check for public routes and API routes
  if (isPublicRoute || isPublicApiRoute || pathname.startsWith('/api/')) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-trace-id', traceId);
    requestHeaders.set('x-correlation-id', correlationId);

    const response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });

    response.headers.set('x-trace-id', traceId);
    response.headers.set('x-correlation-id', correlationId);

    // Add security headers
    addSecurityHeaders(response);

    return response;
  }

  const token = request.cookies.get(COOKIE_CONFIG.name)?.value;

  if (!token) {
    const loginUrl = new URL('/login', request.url);
    const response = NextResponse.redirect(loginUrl);

    addSecurityHeaders(response);

    return response;
  }

  // Verify token
  const isValid = await verifyToken(token);

  if (!isValid) {
    const loginUrl = new URL('/login', request.url);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete(COOKIE_CONFIG.name);

    addSecurityHeaders(response);

    return response;
  }

  // Valid token, proceed with request
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-trace-id', traceId);
  requestHeaders.set('x-correlation-id', correlationId);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  response.headers.set('x-trace-id', traceId);
  response.headers.set('x-correlation-id', correlationId);

  addSecurityHeaders(response);

  return response;
}

// Apply proxy to all routes
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
