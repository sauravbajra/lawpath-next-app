import { z } from 'zod';

// Common email validation
const emailSchema = z
  .string()
  .min(1, 'Email is required')
  .email('Invalid email address')
  .max(255, 'Email must be less than 255 characters');

// Password validation (minimum 8 characters, at least 1 uppercase, 1 lowercase, 1 number)
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(100, 'Password must be less than 100 characters')
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
    'Password must contain at least one uppercase letter, one lowercase letter, and one number'
  );

// Name validation (optional but if provided, must be valid)
const nameSchema = z
  .string()
  .trim()
  .max(50, 'Name must be less than 50 characters')
  .optional();

// Australian states
const australianStates = ['NSW', 'VIC', 'QLD', 'SA', 'WA', 'TAS', 'NT', 'ACT'] as const;

// Australian postcode (4 digits)
const postcodeSchema = z
  .string()
  .regex(/^\d{4}$/, 'Postcode must be exactly 4 digits')
  .refine((val) => {
    const num = parseInt(val, 10);
    return num >= 800 && num <= 9999;
  }, 'Postcode must be between 0800 and 9999');

// Suburb validation
const suburbSchema = z
  .string()
  .min(1, 'Suburb is required')
  .max(50, 'Suburb must be less than 50 characters')
  .regex(/^[a-zA-Z\s'-]+$/, 'Suburb must contain only letters, spaces, hyphens, and apostrophes');

// Auth Schemas
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'), // Don't validate password strength on login
});

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  firstName: nameSchema,
  lastName: nameSchema,
});

// Address Verification Schema
export const verifyAddressSchema = z.object({
  postcode: postcodeSchema,
  suburb: suburbSchema,
  state: z.enum(australianStates, {
    message: 'Please select a valid Australian state',
  }),
});

// Type exports for TypeScript
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type VerifyAddressInput = z.infer<typeof verifyAddressSchema>;
