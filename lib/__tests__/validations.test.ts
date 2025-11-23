import {
  loginSchema,
  registerSchema,
  verifyAddressSchema,
} from '../validations';

describe('Validation Schemas', () => {
  describe('loginSchema', () => {
    it('should validate correct login data', () => {
      const validData = {
        email: 'test@example.com',
        password: 'anypassword',
      };

      const result = loginSchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe(validData.email);
        expect(result.data.password).toBe(validData.password);
      }
    });

    it('should reject invalid email', () => {
      const invalidData = {
        email: 'not-an-email',
        password: 'anypassword',
      };

      const result = loginSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('email');
        expect(result.error.issues[0].message).toContain('Invalid email');
      }
    });

    it('should reject missing email', () => {
      const invalidData = {
        password: 'anypassword',
      };

      const result = loginSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('email');
      }
    });

    it('should reject empty password', () => {
      const invalidData = {
        email: 'test@example.com',
        password: '',
      };

      const result = loginSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('password');
        expect(result.error.issues[0].message).toContain('Password is required');
      }
    });

    it('should accept any password format for login', () => {
      const validData = {
        email: 'test@example.com',
        password: 'weak', // Weak password but should be accepted for login
      };

      const result = loginSchema.safeParse(validData);

      expect(result.success).toBe(true);
    });

    it('should reject email longer than 255 characters', () => {
      const longEmail = 'a'.repeat(250) + '@test.com';
      const invalidData = {
        email: longEmail,
        password: 'anypassword',
      };

      const result = loginSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
    });
  });

  describe('registerSchema', () => {
    it('should validate correct registration data with names', () => {
      const validData = {
        email: 'test@example.com',
        password: 'Password123',
        firstName: 'John',
        lastName: 'Doe',
      };

      const result = registerSchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.email).toBe(validData.email);
        expect(result.data.password).toBe(validData.password);
        expect(result.data.firstName).toBe(validData.firstName);
        expect(result.data.lastName).toBe(validData.lastName);
      }
    });

    it('should validate registration data without names', () => {
      const validData = {
        email: 'test@example.com',
        password: 'Password123',
      };

      const result = registerSchema.safeParse(validData);

      expect(result.success).toBe(true);
    });

    it('should reject password without uppercase letter', () => {
      const invalidData = {
        email: 'test@example.com',
        password: 'password123',
      };

      const result = registerSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('password');
        expect(result.error.issues[0].message).toContain('uppercase');
      }
    });

    it('should reject password without lowercase letter', () => {
      const invalidData = {
        email: 'test@example.com',
        password: 'PASSWORD123',
      };

      const result = registerSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('password');
        expect(result.error.issues[0].message).toContain('lowercase');
      }
    });

    it('should reject password without number', () => {
      const invalidData = {
        email: 'test@example.com',
        password: 'PasswordOnly',
      };

      const result = registerSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('password');
        expect(result.error.issues[0].message).toContain('number');
      }
    });

    it('should reject password shorter than 8 characters', () => {
      const invalidData = {
        email: 'test@example.com',
        password: 'Pass1',
      };

      const result = registerSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('password');
        expect(result.error.issues[0].message).toContain('at least 8 characters');
      }
    });

    it('should accept password with special characters', () => {
      const validData = {
        email: 'test@example.com',
        password: 'Password123!@#',
      };

      const result = registerSchema.safeParse(validData);

      expect(result.success).toBe(true);
    });

    it('should trim whitespace from names', () => {
      const validData = {
        email: 'test@example.com',
        password: 'Password123',
        firstName: '  John  ',
        lastName: '  Doe  ',
      };

      const result = registerSchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.firstName).toBe('John');
        expect(result.data.lastName).toBe('Doe');
      }
    });

    it('should reject names longer than 50 characters', () => {
      const invalidData = {
        email: 'test@example.com',
        password: 'Password123',
        firstName: 'a'.repeat(51),
      };

      const result = registerSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('firstName');
      }
    });
  });

  describe('verifyAddressSchema', () => {
    it('should validate correct Australian address', () => {
      const validData = {
        postcode: '3000',
        suburb: 'Melbourne',
        state: 'VIC',
      };

      const result = verifyAddressSchema.safeParse(validData);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.postcode).toBe(validData.postcode);
        expect(result.data.suburb).toBe(validData.suburb);
        expect(result.data.state).toBe(validData.state);
      }
    });

    it('should validate all Australian states', () => {
      const states = ['NSW', 'VIC', 'QLD', 'SA', 'WA', 'TAS', 'NT', 'ACT'];

      states.forEach((state) => {
        const data = {
          postcode: '2000',
          suburb: 'Sydney',
          state,
        };

        const result = verifyAddressSchema.safeParse(data);
        expect(result.success).toBe(true);
      });
    });

    it('should reject invalid state', () => {
      const invalidData = {
        postcode: '3000',
        suburb: 'Melbourne',
        state: 'INVALID',
      };

      const result = verifyAddressSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('state');
      }
    });

    it('should reject postcode with less than 4 digits', () => {
      const invalidData = {
        postcode: '300',
        suburb: 'Melbourne',
        state: 'VIC',
      };

      const result = verifyAddressSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('postcode');
        expect(result.error.issues[0].message).toContain('4 digits');
      }
    });

    it('should reject postcode with more than 4 digits', () => {
      const invalidData = {
        postcode: '30000',
        suburb: 'Melbourne',
        state: 'VIC',
      };

      const result = verifyAddressSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('postcode');
      }
    });

    it('should reject postcode with non-numeric characters', () => {
      const invalidData = {
        postcode: '300A',
        suburb: 'Melbourne',
        state: 'VIC',
      };

      const result = verifyAddressSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('postcode');
      }
    });

    it('should reject postcode below 0800', () => {
      const invalidData = {
        postcode: '0799',
        suburb: 'Melbourne',
        state: 'VIC',
      };

      const result = verifyAddressSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('postcode');
        expect(result.error.issues[0].message).toContain('between 0800 and 9999');
      }
    });

    it('should accept valid edge case postcodes', () => {
      const edgeCases = [
        { postcode: '0800', suburb: 'Darwin', state: 'NT' },
        { postcode: '9999', suburb: 'Test', state: 'NSW' },
      ];

      edgeCases.forEach((data) => {
        const result = verifyAddressSchema.safeParse(data);
        expect(result.success).toBe(true);
      });
    });

    it('should reject empty suburb', () => {
      const invalidData = {
        postcode: '3000',
        suburb: '',
        state: 'VIC',
      };

      const result = verifyAddressSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('suburb');
      }
    });

    it('should accept suburb with hyphens and apostrophes', () => {
      const validData = {
        postcode: '3000',
        suburb: "St Kilda-O'Connor",
        state: 'VIC',
      };

      const result = verifyAddressSchema.safeParse(validData);

      expect(result.success).toBe(true);
    });

    it('should reject suburb with numbers', () => {
      const invalidData = {
        postcode: '3000',
        suburb: 'Melbourne123',
        state: 'VIC',
      };

      const result = verifyAddressSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('suburb');
      }
    });

    it('should reject suburb with special characters', () => {
      const invalidData = {
        postcode: '3000',
        suburb: 'Melbourne@City',
        state: 'VIC',
      };

      const result = verifyAddressSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('suburb');
      }
    });

    it('should reject suburb longer than 50 characters', () => {
      const invalidData = {
        postcode: '3000',
        suburb: 'a'.repeat(51),
        state: 'VIC',
      };

      const result = verifyAddressSchema.safeParse(invalidData);

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain('suburb');
      }
    });
  });
});
