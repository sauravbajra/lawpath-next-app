/**
 * Request Utilities
 * Helper functions for extracting information from HTTP requests
 */

/**
 * Extracts client IP address from request headers
 * Checks x-forwarded-for and x-real-ip headers
 * @param request - Request object or Headers
 * @returns IP address or 'unknown'
 */
export function getClientIp(request: Request | Headers): string {
  const headers = request instanceof Request ? request.headers : request;

  const forwardedFor = headers.get('x-forwarded-for');
  const realIp = headers.get('x-real-ip');

  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }

  return realIp || 'unknown';
}

/**
 * Extracts trace and correlation IDs from headers or generates new ones
 * @param headers - Headers object
 * @returns Object with traceId and correlationId
 */
export function getTraceIds(headers: Headers): { traceId: string; correlationId: string } {
  const traceId = headers.get('x-trace-id') || crypto.randomUUID();
  const correlationId = headers.get('x-correlation-id') || crypto.randomUUID();

  return { traceId, correlationId };
}
