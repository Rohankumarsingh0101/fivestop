/**
 * @file auth.validator.ts
 * @description Zod validation schemas for authentication request payloads.
 *
 * Design decisions:
 *  - Schemas are defined as objects and wrapped in `z.object()` so they can
 *    be composed or extended in future modules (e.g., profile update).
 *  - Inferred TypeScript types are exported alongside schemas so controllers
 *    and services can type-check validated data without duplication.
 *  - Password strength rules enforce security minimums without being overly
 *    strict — further rules (e.g., complexity) can be added via `.refine()`.
 *  - `loginSchema` intentionally does NOT repeat all of `registerSchema`'s
 *    transformations (e.g., trim on name) — login only needs email + password.
 */

import { z } from 'zod';

// ─── Shared Field Schemas (reusable primitives) ────────────────────────────────

/**
 * Email field — lowercase, trimmed, and validated for RFC-style format.
 * The `.toLowerCase()` transform ensures consistent storage regardless of
 * what the client sends (e.g., "User@Example.COM" → "user@example.com").
 */
const emailSchema = z
  .string({ required_error: 'Email is required.' })
  .trim()
  .email({ message: 'Please provide a valid email address.' })
  .toLowerCase();

/**
 * Password field for registration — enforces minimum length and at least
 * one uppercase letter, one lowercase letter, one digit, and one special char.
 *
 * Rationale: Using `.regex()` + descriptive message gives the frontend
 * an actionable error rather than a generic "too weak" notice.
 */
const strongPasswordSchema = z
  .string({ required_error: 'Password is required.' })
  .min(8, { message: 'Password must be at least 8 characters long.' })
  .max(128, { message: 'Password must not exceed 128 characters.' })
  .regex(/[A-Z]/, { message: 'Password must contain at least one uppercase letter.' })
  .regex(/[a-z]/, { message: 'Password must contain at least one lowercase letter.' })
  .regex(/[0-9]/, { message: 'Password must contain at least one number.' })
  .regex(/[^A-Za-z0-9]/, {
    message: 'Password must contain at least one special character (e.g. !@#$%).',
  });

/**
 * Password field for login — only checks presence/length.
 * We do NOT repeat strength checks on login because:
 *   1. The DB hash is the source of truth.
 *   2. Revealing which rules fail could help attackers enumerate policies.
 */
const loginPasswordSchema = z
  .string({ required_error: 'Password is required.' })
  .min(1, { message: 'Password cannot be empty.' });

// ─── Registration Schema ───────────────────────────────────────────────────────

/**
 * Validates the body of `POST /api/auth/register`.
 *
 * Fields:
 *  - `name`            : 2–50 chars, trimmed
 *  - `email`           : valid email, lowercased
 *  - `password`        : strong password (8+ chars, mixed case, digit, special)
 *  - `confirmPassword` : must match `password` exactly (validated via `.refine`)
 */
export const registerSchema = z
  .object({
    name: z
      .string({ required_error: 'Full name is required.' })
      .trim()
      .min(2, { message: 'Name must be at least 2 characters.' })
      .max(50, { message: 'Name must not exceed 50 characters.' }),

    email: emailSchema,

    password: strongPasswordSchema,

    confirmPassword: z
      .string({ required_error: 'Please confirm your password.' })
      .min(1, { message: 'Confirm password cannot be empty.' }),
  })
  // Cross-field refinement: ensure passwords match.
  // `path` pins the error to the `confirmPassword` field in the response.
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

/** TypeScript type inferred from the registration schema (post-validation shape). */
export type RegisterInput = z.infer<typeof registerSchema>;

// ─── Login Schema ──────────────────────────────────────────────────────────────

/**
 * Validates the body of `POST /api/auth/login`.
 *
 * Fields:
 *  - `email`    : valid email, lowercased
 *  - `password` : presence check only (strength is irrelevant at login time)
 */
export const loginSchema = z.object({
  email: emailSchema,
  password: loginPasswordSchema,
});

/** TypeScript type inferred from the login schema (post-validation shape). */
export type LoginInput = z.infer<typeof loginSchema>;

// ─── Change Password Schema (bonus — used in Module 4+ protected routes) ───────

/**
 * Validates the body of `PATCH /api/auth/change-password`.
 * Requires the current password plus a new strong password (with confirmation).
 * Exported here for completeness; wire it up in the routes module.
 */
export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Current password is required.' })
      .min(1, { message: 'Current password cannot be empty.' }),

    newPassword: strongPasswordSchema,

    confirmNewPassword: z
      .string({ required_error: 'Please confirm your new password.' })
      .min(1, { message: 'Confirm new password cannot be empty.' }),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'New passwords do not match.',
    path: ['confirmNewPassword'],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must differ from current password.',
    path: ['newPassword'],
  });

/** TypeScript type inferred from the change-password schema. */
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
