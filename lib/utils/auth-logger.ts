/**
 * Authentication Logging Utilities
 * Standardized logging functions for authentication events
 */

import { logger } from '@/lib/services/logger';

/**
 * Logs authentication failure events
 * @param reason - Failure reason (e.g., "User not found", "Invalid password")
 * @param email - User email address
 * @param traceId - Optional trace ID for request tracking
 * @param correlationId - Optional correlation ID for session tracking
 * @param userId - Optional user ID (if user exists but auth failed)
 */
export async function logAuthFailure(
  reason: string,
  email: string,
  traceId?: string,
  correlationId?: string,
  userId?: string
): Promise<void> {
  await logger.logAuthEvent({
    timestamp: new Date().toISOString(),
    event: 'failed_login',
    email,
    success: false,
    metadata: { reason },
    traceId,
    correlationId,
    ...(userId && { userId }),
  });
}

/**
 * Logs authentication success events
 * @param event - Event type ("login" or "register")
 * @param userId - User ID
 * @param email - User email address
 * @param traceId - Optional trace ID for request tracking
 * @param correlationId - Optional correlation ID for session tracking
 */
export async function logAuthSuccess(
  event: 'login' | 'register',
  userId: string,
  email: string,
  traceId?: string,
  correlationId?: string
): Promise<void> {
  await logger.logAuthEvent({
    timestamp: new Date().toISOString(),
    event,
    userId,
    email,
    success: true,
    traceId,
    correlationId,
  });
}

/**
 * Logs registration failure events
 * @param reason - Failure reason (e.g., "User already exists", "Validation failed")
 * @param email - User email address
 * @param traceId - Optional trace ID for request tracking
 * @param correlationId - Optional correlation ID for session tracking
 */
export async function logRegisterFailure(
  reason: string,
  email: string,
  traceId?: string,
  correlationId?: string
): Promise<void> {
  await logger.logAuthEvent({
    timestamp: new Date().toISOString(),
    event: 'failed_register',
    email,
    success: false,
    metadata: { reason },
    traceId,
    correlationId,
  });
}
