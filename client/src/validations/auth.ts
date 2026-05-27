/**
 * @file src/validations/auth.ts
 * @description Client-side Zod v4 validation schemas for authentication forms.
 *
 * NOTE: This project uses Zod v4. The `required_error` parameter was renamed
 * to `error` in Zod v4. All schemas use the new API.
 *
 * These schemas mirror the backend validators for real-time client-side validation.
 */

import { z } from 'zod';

// ─── Shared Field Primitives ───────────────────────────────────────────────────

const emailSchema = z
  .string({ error: 'Email is required.' })
  .trim()
  .email({ message: 'Please enter a valid email address.' })
  .toLowerCase();

const strongPasswordSchema = z
  .string({ error: 'Password is required.' })
  .min(8, { message: 'Password must be at least 8 characters.' })
  .max(128, { message: 'Password must not exceed 128 characters.' })
  .regex(/[A-Z]/, { message: 'Include at least one uppercase letter.' })
  .regex(/[a-z]/, { message: 'Include at least one lowercase letter.' })
  .regex(/[0-9]/, { message: 'Include at least one number.' })
  .regex(/[^A-Za-z0-9]/, { message: 'Include at least one special character.' });

// ─── Register Schema ───────────────────────────────────────────────────────────

export const registerSchema = z
  .object({
    name: z
      .string({ error: 'Full name is required.' })
      .trim()
      .min(2, { message: 'Name must be at least 2 characters.' })
      .max(50, { message: 'Name must not exceed 50 characters.' }),
    email: emailSchema,
    password: strongPasswordSchema,
    confirmPassword: z
      .string({ error: 'Please confirm your password.' })
      .min(1, { message: 'Please confirm your password.' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export type RegisterFormData = z.infer<typeof registerSchema>;

// ─── Login Schema ──────────────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: 'Password is required.' })
    .min(1, { message: 'Password is required.' }),
});

export type LoginFormData = z.infer<typeof loginSchema>;
