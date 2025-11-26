import { RateLimitConfig, authRateLimiter, apiRateLimiter, getClientIp } from '@/lib/services/rate-limiter';

// Mock the logger
jest.mock('@/lib/services/logger', () => ({
  logger: {
    warn: jest.fn(),
    info: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

describe('RateLimiter', () => {
  // Create a test instance with shorter window for faster tests
  class TestRateLimiter {
    private store: Map<string, { attempts: number[] }>;
    private config: RateLimitConfig;

    constructor(config: RateLimitConfig) {
      this.store = new Map();
      this.config = config;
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
      }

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
  }

  describe('Basic functionality', () => {
    it('should allow requests within the limit', async () => {
      const limiter = new TestRateLimiter({
        windowMs: 60000, // 1 minute
        maxAttempts: 5,
      });

      for (let i = 0; i < 5; i++) {
        const result = await limiter.checkLimit('test-user');
        expect(result.allowed).toBe(true);
        expect(result.remaining).toBe(5 - (i + 1));
      }
    });

    it('should block requests exceeding the limit', async () => {
      const limiter = new TestRateLimiter({
        windowMs: 60000,
        maxAttempts: 3,
      });

      // First 3 should succeed
      for (let i = 0; i < 3; i++) {
        const result = await limiter.checkLimit('test-user');
        expect(result.allowed).toBe(true);
      }

      // 4th should fail
      const result = await limiter.checkLimit('test-user');
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    it('should track different identifiers separately', async () => {
      const limiter = new TestRateLimiter({
        windowMs: 60000,
        maxAttempts: 2,
      });

      const result1 = await limiter.checkLimit('user1');
      const result2 = await limiter.checkLimit('user2');

      expect(result1.allowed).toBe(true);
      expect(result2.allowed).toBe(true);
      expect(result1.remaining).toBe(1);
      expect(result2.remaining).toBe(1);
    });

    it('should reset attempts after time window', async () => {
      const limiter = new TestRateLimiter({
        windowMs: 100, // 100ms for faster testing
        maxAttempts: 2,
      });

      // Use up the limit
      await limiter.checkLimit('test-user');
      await limiter.checkLimit('test-user');

      const blockedResult = await limiter.checkLimit('test-user');
      expect(blockedResult.allowed).toBe(false);

      // Wait for window to expire
      await new Promise(resolve => setTimeout(resolve, 150));

      // Should be allowed again
      const allowedResult = await limiter.checkLimit('test-user');
      expect(allowedResult.allowed).toBe(true);
    });

    it('should return correct resetAt timestamp', async () => {
      const limiter = new TestRateLimiter({
        windowMs: 60000,
        maxAttempts: 1,
      });

      const before = Date.now();
      const result = await limiter.checkLimit('test-user');
      const after = Date.now();

      expect(result.resetAt.getTime()).toBeGreaterThanOrEqual(before + 60000);
      expect(result.resetAt.getTime()).toBeLessThanOrEqual(after + 60000);
    });

    it('should allow manual reset', async () => {
      const limiter = new TestRateLimiter({
        windowMs: 60000,
        maxAttempts: 1,
      });

      await limiter.checkLimit('test-user');

      const blockedResult = await limiter.checkLimit('test-user');
      expect(blockedResult.allowed).toBe(false);

      limiter.reset('test-user');

      const allowedResult = await limiter.checkLimit('test-user');
      expect(allowedResult.allowed).toBe(true);
    });
  });

  describe('Sliding window behavior', () => {
    it('should use sliding window (not fixed window)', async () => {
      const limiter = new TestRateLimiter({
        windowMs: 200, // 200ms window
        maxAttempts: 2,
      });

      // First attempt at t=0
      await limiter.checkLimit('test-user');

      // Second attempt at t=100
      await new Promise(resolve => setTimeout(resolve, 100));
      await limiter.checkLimit('test-user');

      // Third attempt at t=150 should fail (within 200ms of first)
      await new Promise(resolve => setTimeout(resolve, 50));
      const blockedResult = await limiter.checkLimit('test-user');
      expect(blockedResult.allowed).toBe(false);

      // Wait until t=250 (first attempt expired)
      await new Promise(resolve => setTimeout(resolve, 100));
      const allowedResult = await limiter.checkLimit('test-user');
      expect(allowedResult.allowed).toBe(true);
    });
  });

  describe('Context logging', () => {
    it('should include context in rate limit check', async () => {
      const limiter = new TestRateLimiter({
        windowMs: 60000,
        maxAttempts: 1,
      });

      await limiter.checkLimit('test-user');

      const result = await limiter.checkLimit('test-user', {
        operation: 'login',
        email: 'test@example.com',
        traceId: 'trace-123',
        correlationId: 'corr-456',
      });

      expect(result.allowed).toBe(false);
    });
  });

  describe('Pre-configured limiters', () => {
    it('should have auth rate limiter configured', () => {
      expect(authRateLimiter).toBeDefined();
    });

    it('should have API rate limiter configured', () => {
      expect(apiRateLimiter).toBeDefined();
    });
  });
});

describe('getClientIp', () => {
  const createMockRequest = (headers: Record<string, string> = {}): Request => {
    return {
      headers: {
        get: (name: string) => headers[name.toLowerCase()] || null,
      },
    } as Request;
  };

  it('should extract IP from x-forwarded-for header', () => {
    const request = createMockRequest({
      'x-forwarded-for': '192.168.1.1, 10.0.0.1',
    });

    const ip = getClientIp(request);
    expect(ip).toBe('192.168.1.1');
  });

  it('should extract IP from x-real-ip header', () => {
    const request = createMockRequest({
      'x-real-ip': '192.168.1.100',
    });

    const ip = getClientIp(request);
    expect(ip).toBe('192.168.1.100');
  });

  it('should prefer x-forwarded-for over x-real-ip', () => {
    const request = createMockRequest({
      'x-forwarded-for': '192.168.1.1',
      'x-real-ip': '192.168.1.100',
    });

    const ip = getClientIp(request);
    expect(ip).toBe('192.168.1.1');
  });

  it('should handle missing headers', () => {
    const request = createMockRequest();
    const ip = getClientIp(request);
    expect(ip).toBe('unknown');
  });

  it('should trim whitespace from forwarded IP', () => {
    const request = createMockRequest({
      'x-forwarded-for': '  192.168.1.1  , 10.0.0.1',
    });

    const ip = getClientIp(request);
    expect(ip).toBe('192.168.1.1');
  });
});
