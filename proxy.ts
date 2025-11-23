import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-this-in-production'
);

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
    const response = NextResponse.next();

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set('x-trace-id', traceId);
    requestHeaders.set('x-correlation-id', correlationId);

    response.headers.set('x-trace-id', traceId);
    response.headers.set('x-correlation-id', correlationId);

    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  // Get token from cookie
  const token = request.cookies.get('auth-token')?.value;

  // If no token, redirect to login
  if (!token) {
    const loginUrl = new URL('/login', request.url);
    return NextResponse.redirect(loginUrl);
  }

  // Verify token
  const isValid = await verifyToken(token);

  if (!isValid) {
    // Invalid token, clear cookie and redirect to login
    const loginUrl = new URL('/login', request.url);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete('auth-token');
    return response;
  }

  // Valid token, proceed with request
  const response = NextResponse.next();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-trace-id', traceId);
  requestHeaders.set('x-correlation-id', correlationId);

  response.headers.set('x-trace-id', traceId);
  response.headers.set('x-correlation-id', correlationId);

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

// Apply proxy to all routes
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
