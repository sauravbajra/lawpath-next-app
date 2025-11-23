import { AuthUtils } from '../auth';

describe('AuthUtils', () => {
  describe('hashPassword', () => {
    it('should hash a password', async () => {
      const password = 'TestPassword123';
      const hashed = await AuthUtils.hashPassword(password);

      expect(hashed).toBeDefined();
      expect(hashed).not.toBe(password);
      expect(hashed.length).toBeGreaterThan(0);
    });

    it('should generate different hashes for the same password', async () => {
      const password = 'TestPassword123';
      const hash1 = await AuthUtils.hashPassword(password);
      const hash2 = await AuthUtils.hashPassword(password);

      expect(hash1).not.toBe(hash2);
    });

    it('should handle empty string', async () => {
      const password = '';
      const hashed = await AuthUtils.hashPassword(password);

      expect(hashed).toBeDefined();
      expect(hashed.length).toBeGreaterThan(0);
    });
  });

  describe('verifyPassword', () => {
    it('should verify correct password', async () => {
      const password = 'TestPassword123';
      const hashed = await AuthUtils.hashPassword(password);
      const isValid = await AuthUtils.verifyPassword(password, hashed);

      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = 'TestPassword123';
      const wrongPassword = 'WrongPassword456';
      const hashed = await AuthUtils.hashPassword(password);
      const isValid = await AuthUtils.verifyPassword(wrongPassword, hashed);

      expect(isValid).toBe(false);
    });

    it('should reject empty password against hash', async () => {
      const password = 'TestPassword123';
      const hashed = await AuthUtils.hashPassword(password);
      const isValid = await AuthUtils.verifyPassword('', hashed);

      expect(isValid).toBe(false);
    });

    it('should handle case-sensitive passwords', async () => {
      const password = 'TestPassword123';
      const hashed = await AuthUtils.hashPassword(password);
      const isValid = await AuthUtils.verifyPassword('testpassword123', hashed);

      expect(isValid).toBe(false);
    });
  });

  describe('generateToken', () => {
    it('should generate a valid JWT token', () => {
      const payload = {
        userId: 'user123',
        email: 'test@example.com',
        role: 'USER',
      };

      const token = AuthUtils.generateToken(payload);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3); // JWT has 3 parts
    });

    it('should generate different tokens for different payloads', () => {
      const payload1 = {
        userId: 'user123',
        email: 'test1@example.com',
        role: 'USER',
      };
      const payload2 = {
        userId: 'user456',
        email: 'test2@example.com',
        role: 'ADMIN',
      };

      const token1 = AuthUtils.generateToken(payload1);
      const token2 = AuthUtils.generateToken(payload2);

      expect(token1).not.toBe(token2);
    });

    it('should include role in token', () => {
      const payload = {
        userId: 'user123',
        email: 'test@example.com',
        role: 'SUPER_ADMIN',
      };

      const token = AuthUtils.generateToken(payload);
      const decoded = AuthUtils.verifyToken(token);

      expect(decoded).toBeDefined();
      expect(decoded?.role).toBe('SUPER_ADMIN');
    });
  });

  describe('verifyToken', () => {
    it('should verify a valid token', () => {
      const payload = {
        userId: 'user123',
        email: 'test@example.com',
        role: 'USER',
      };

      const token = AuthUtils.generateToken(payload);
      const decoded = AuthUtils.verifyToken(token);

      expect(decoded).toBeDefined();
      expect(decoded?.userId).toBe(payload.userId);
      expect(decoded?.email).toBe(payload.email);
      expect(decoded?.role).toBe(payload.role);
      expect(decoded?.iat).toBeDefined();
      expect(decoded?.exp).toBeDefined();
    });

    it('should reject invalid token', () => {
      const invalidToken = 'invalid.token.here';
      const decoded = AuthUtils.verifyToken(invalidToken);

      expect(decoded).toBeNull();
    });

    it('should reject malformed token', () => {
      const malformedToken = 'not-a-jwt-token';
      const decoded = AuthUtils.verifyToken(malformedToken);

      expect(decoded).toBeNull();
    });

    it('should reject empty token', () => {
      const decoded = AuthUtils.verifyToken('');

      expect(decoded).toBeNull();
    });

    it('should include expiration time', () => {
      const payload = {
        userId: 'user123',
        email: 'test@example.com',
        role: 'USER',
      };

      const token = AuthUtils.generateToken(payload);
      const decoded = AuthUtils.verifyToken(token);

      expect(decoded).toBeDefined();
      expect(decoded?.exp).toBeDefined();
      expect(decoded?.exp).toBeGreaterThan(decoded!.iat);
    });
  });

  describe('extractTokenFromHeader', () => {
    it('should extract token from valid Bearer header', () => {
      const token = 'sample-jwt-token';
      const header = `Bearer ${token}`;

      const extracted = AuthUtils.extractTokenFromHeader(header);

      expect(extracted).toBe(token);
    });

    it('should return null for null header', () => {
      const extracted = AuthUtils.extractTokenFromHeader(null);

      expect(extracted).toBeNull();
    });

    it('should return null for empty header', () => {
      const extracted = AuthUtils.extractTokenFromHeader('');

      expect(extracted).toBeNull();
    });

    it('should return null for header without Bearer', () => {
      const extracted = AuthUtils.extractTokenFromHeader('sample-jwt-token');

      expect(extracted).toBeNull();
    });

    it('should return null for malformed Bearer header', () => {
      const extracted = AuthUtils.extractTokenFromHeader('Bearer');

      expect(extracted).toBeNull();
    });

    it('should handle Bearer with extra spaces', () => {
      const token = 'sample-jwt-token';
      const header = `Bearer  ${token}`; // Extra space

      const extracted = AuthUtils.extractTokenFromHeader(header);

      // Should return null because split(' ') will create more than 2 parts
      expect(extracted).toBeNull();
    });

    it('should reject Basic auth header', () => {
      const extracted = AuthUtils.extractTokenFromHeader('Basic dXNlcjpwYXNz');

      expect(extracted).toBeNull();
    });
  });

  describe('Integration: Full auth flow', () => {
    it('should complete full password hash and verify flow', async () => {
      const password = 'SecurePassword123!';

      // Hash the password
      const hashed = await AuthUtils.hashPassword(password);

      // Verify correct password
      const isValid = await AuthUtils.verifyPassword(password, hashed);
      expect(isValid).toBe(true);

      // Verify incorrect password
      const isInvalid = await AuthUtils.verifyPassword('WrongPassword', hashed);
      expect(isInvalid).toBe(false);
    });

    it('should complete full token generation and verification flow', () => {
      const payload = {
        userId: 'user123',
        email: 'test@example.com',
        role: 'USER',
      };

      // Generate token
      const token = AuthUtils.generateToken(payload);

      // Verify token
      const decoded = AuthUtils.verifyToken(token);
      expect(decoded).toBeDefined();
      expect(decoded?.userId).toBe(payload.userId);
      expect(decoded?.email).toBe(payload.email);
      expect(decoded?.role).toBe(payload.role);

      // Extract from header
      const header = `Bearer ${token}`;
      const extracted = AuthUtils.extractTokenFromHeader(header);
      expect(extracted).toBe(token);

      // Verify extracted token
      const verifiedFromHeader = AuthUtils.verifyToken(extracted!);
      expect(verifiedFromHeader).toBeDefined();
      expect(verifiedFromHeader?.userId).toBe(payload.userId);
    });
  });
});
