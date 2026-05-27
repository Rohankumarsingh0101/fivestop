/**
 * @file src/types/auth.types.ts
 * @description Shared TypeScript types for authentication data.
 *
 * These mirror the backend's API response shapes so TypeScript gives us
 * end-to-end type safety from the API call all the way to the UI.
 * They are deliberately plain interfaces (not Zod-inferred) so they
 * can be used in non-validation contexts (e.g., Zustand store, service layer).
 */

// ─── Domain Model ──────────────────────────────────────────────────────────────

/** The sanitized user object returned from the API (no password). */
export interface User {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  isEmailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

// ─── API Request DTOs ──────────────────────────────────────────────────────────

export interface RegisterRequestDto {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

// ─── API Response Envelopes ────────────────────────────────────────────────────

/** Generic success response wrapper matching the backend's standardised envelope. */
export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
}

/** Generic error response wrapper. `errors` maps field names to arrays of messages. */
export interface ApiErrorResponse {
  success: false;
  message: string;
  code?: string; // machine-readable code: 'token_expired' | 'invalid_token' | 'no_token' | 'forbidden'
  errors: Record<string, string[] | undefined>;
}

/** Union type for all API responses — use as the generic param of AxiosResponse. */
export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// ─── Specific Data Shapes ──────────────────────────────────────────────────────

/** Data shape returned by /auth/register and /auth/login */
export interface AuthResponseData {
  user: User;
  accessToken: string;
}

/** Data shape returned by /auth/refresh */
export interface RefreshResponseData {
  accessToken: string;
}

/** Data shape returned by /auth/me */
export interface MeResponseData {
  user: User;
}
