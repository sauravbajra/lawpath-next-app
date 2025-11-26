import { logger } from '@/lib/services/logger';
import { RATE_LIMIT_CONFIG } from '@/lib/config';

export interface RateLimitConfig {
  windowMs: number;
  maxAttempts: number;
}

interface RateLimitRecord {
  attempts: number[];
}

class RateLimiter {
  private store: Map<string, RateLimitRecord>;
  private config: RateLimitConfig;
  private cleanupInterval: NodeJS.Timeout | null;

  constructor(config: RateLimitConfig) {
    this.store = new Map();
    this.config = config;
    this.cleanupInterval = null;
    this.startCleanup();
  }

  private startCleanup(): void {
    this.cleanupInterval = setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000); // Run every 5 minutes

    // Allow Node.js to exit even if this interval is active
    if (this.cleanupInterval.unref) {
      this.cleanupInterval.unref();
    }
  }

  private cleanup(): void {
    const now = Date.now();
    const cutoff = now - this.config.windowMs;

    for (const [key, record] of this.store.entries()) {
      record.attempts = record.attempts.filter(timestamp => timestamp > cutoff);

      if (record.attempts.length === 0) {
        this.store.delete(key);
      }
    }
  }

  async checkLimit(
    identifier: string,
    context?: {
      operation?: string;
      email?: string;
      traceId?: string;
      correlationId?: string;
    }
  ): Promise<{ allowed: boolean; remaining: number; resetAt: Date }> {
    const now = Date.now();
    const cutoff = now - this.config.windowMs;

    let record = this.store.get(identifier);
    if (!record) {
      record = { attempts: [] };
      this.store.set(identifier, record);
    }

    record.attempts = record.attempts.filter(timestamp => timestamp > cutoff);

    const currentAttempts = record.attempts.length;
    const allowed = currentAttempts < this.config.maxAttempts;

    if (allowed) {
      record.attempts.push(now);
    } else {
      // Rate limit exceeded - log to Elasticsearch
      await logger.warn(
        `Rate limit exceeded for ${identifier}`,
        {
          identifier,
          operation: context?.operation,
          email: context?.email,
          currentAttempts,
          maxAttempts: this.config.maxAttempts,
          windowMs: this.config.windowMs,
        },
        'RateLimiter',
        context?.traceId,
        context?.correlationId
      );
    }

    // Calculate when the oldest attempt will expire
    const oldestAttempt = record.attempts[0] || now;
    const resetAt = new Date(oldestAttempt + this.config.windowMs);
    const remaining = Math.max(0, this.config.maxAttempts - record.attempts.length);

    return {
      allowed,
      remaining,
      resetAt,
    };
  }

  reset(identifier: string): void {
    this.store.delete(identifier);
  }

  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    this.store.clear();
  }
}

export const authRateLimiter = new RateLimiter({
  windowMs: RATE_LIMIT_CONFIG.auth.windowMs,
  maxAttempts: RATE_LIMIT_CONFIG.auth.maxAttempts,
});

export const apiRateLimiter = new RateLimiter({
  windowMs: RATE_LIMIT_CONFIG.api.windowMs,
  maxAttempts: RATE_LIMIT_CONFIG.api.maxAttempts,
});

// Helper to extract IP address from Request
export function getClientIp(request: Request): string {
  // Check for common headers set by proxies/load balancers
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    // x-forwarded-for can contain multiple IPs, take the first one
    return forwardedFor.split(',')[0].trim();
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp) {
    return realIp;
  }

  return 'unknown';
}
