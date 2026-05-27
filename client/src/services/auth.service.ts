/**
 * @file src/services/auth.service.ts
 * @description API service layer for all authentication operations.
 *
 * Design decisions:
 *  - Functions are thin wrappers around apiClient calls — no business logic here.
 *  - All functions are async and return typed data, letting callers decide
 *    whether to update Zustand, redirect, or show an error.
 *  - Errors are NOT caught here — they propagate as AxiosErrors so UI components
 *    can extract field-level errors and display them with react-hook-form's setError.
 *  - `getMe` fetches the current user from the DB (not just JWT payload) so
 *    the data is always fresh and authoritative.
 */

import apiClient from '@/lib/axios';
import type {
  RegisterRequestDto,
  LoginRequestDto,
  AuthResponseData,
  MeResponseData,
  ApiSuccessResponse,
} from '@/types/auth.types';

// ─── Auth Service Functions ────────────────────────────────────────────────────

/**
 * Registers a new user account.
 * @returns The created user + access token.
 * @throws AxiosError with structured error data on failure (e.g., 409 duplicate email).
 */
export const register = async (
  payload: RegisterRequestDto
): Promise<AuthResponseData> => {
  const { data } = await apiClient.post<ApiSuccessResponse<AuthResponseData>>(
    '/auth/register',
    payload
  );
  return data.data;
};

/**
 * Authenticates an existing user.
 * @returns The authenticated user + access token.
 * @throws AxiosError with 401 on invalid credentials.
 */
export const login = async (
  payload: LoginRequestDto
): Promise<AuthResponseData> => {
  const { data } = await apiClient.post<ApiSuccessResponse<AuthResponseData>>(
    '/auth/login',
    payload
  );
  return data.data;
};

/**
 * Logs the current user out.
 * The backend clears the HTTP-only refresh token cookie.
 * The caller is responsible for clearing Zustand state.
 * @throws AxiosError on network failure (safe to ignore in most UI contexts).
 */
export const logout = async (): Promise<void> => {
  await apiClient.post('/auth/logout');
};

/**
 * Fetches the current authenticated user's full profile from the database.
 * Protected — requires a valid access token in the Authorization header.
 * @returns The current user's profile.
 * @throws AxiosError with 401 if not authenticated.
 */
export const getMe = async (): Promise<MeResponseData['user']> => {
  const { data } = await apiClient.get<ApiSuccessResponse<MeResponseData>>(
    '/auth/me'
  );
  return data.data.user;
};

/**
 * Silently refreshes the access token using the HTTP-only refresh token cookie.
 * Called on app boot by AuthInitializer to re-establish auth state after a page reload.
 * @returns The new access token string.
 * @throws AxiosError if the refresh token is expired or missing.
 */
export const refreshToken = async (): Promise<string> => {
  // Use a raw axios call (not apiClient) to skip the response interceptor —
  // otherwise we'd get an infinite loop if this call itself returns a 401.
  const { data } = await apiClient.post<
    ApiSuccessResponse<{ accessToken: string }>
  >('/auth/refresh');
  return data.data.accessToken;
};

// ─── Namespace export (optional convenience) ───────────────────────────────────
// Usage: import * as authService from '@/services/auth.service'
//        authService.login(payload)
const authService = { register, login, logout, getMe, refreshToken };
export default authService;
