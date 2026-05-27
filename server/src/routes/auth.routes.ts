/**
 * @file auth.routes.ts
 * @description Express Router for all authentication endpoints.
 *
 * Route map:
 *   POST /api/auth/register  → validateResource(registerSchema) → registerHandler
 *   POST /api/auth/login     → validateResource(loginSchema)    → loginHandler
 *   POST /api/auth/refresh   → refreshTokenHandler   (auth via HTTP-only cookie)
 *   POST /api/auth/logout    → logoutHandler          (clears refresh cookie)
 *   GET  /api/auth/me        → requireAuth → getMeHandler   (protected)
 *
 * Middleware order matters:
 *   1. `validateResource` — short-circuits with 422 on bad input.
 *   2. `requireAuth`      — short-circuits with 401 on missing/invalid token.
 *   3. Controller handler — guaranteed clean input + authenticated user.
 *
 * This router is mounted in /server/src/routes/index.ts at `/api/auth`.
 */

import { Router } from 'express';

import { validateResource } from '../middleware/validateResource';
import { requireAuth } from '../middleware/auth.middleware';
import {
  registerSchema,
  loginSchema,
} from '../validators/auth.validator';
import {
  registerHandler,
  loginHandler,
  refreshTokenHandler,
  logoutHandler,
  getMeHandler,
} from '../controllers/auth.controller';

const router = Router();

// ─── Public Routes ─────────────────────────────────────────────────────────────
// These endpoints are intentionally unauthenticated — no JWT middleware here.

/**
 * @route   POST /api/auth/register
 * @desc    Create a new user account.
 * @access  Public
 * @body    { name: string, email: string, password: string, confirmPassword: string }
 * @returns { success, message, data: { user, accessToken } }
 */
router.post(
  '/register',
  validateResource(registerSchema),
  registerHandler
);

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate an existing user and issue tokens.
 * @access  Public
 * @body    { email: string, password: string }
 * @returns { success, message, data: { user, accessToken } }
 * @cookie  refreshToken (HTTP-only, SameSite=Strict, path=/api/auth)
 */
router.post(
  '/login',
  validateResource(loginSchema),
  loginHandler
);

/**
 * @route   POST /api/auth/refresh
 * @desc    Issue a new access token using the HTTP-only refresh token cookie.
 *          Called automatically by the frontend Axios interceptor on 401.
 * @access  Public (auth via cookie, not Authorization header)
 * @cookie  refreshToken (sent automatically by the browser)
 * @returns { success, message, data: { accessToken } }
 */
router.post('/refresh', refreshTokenHandler);

/**
 * @route   POST /api/auth/logout
 * @desc    Clear the refresh token cookie. Frontend must clear Zustand state.
 * @access  Public (or Protected — clearing a non-existent cookie is harmless)
 * @returns { success, message, data: null }
 */
router.post('/logout', logoutHandler);

// ─── Protected Routes ────────────────────────────────────────────────────────────
// requireAuth must run before any handler in this section.

/**
 * @route   GET /api/auth/me
 * @desc    Return the current authenticated user's full profile from the DB.
 *          Always fetches from DB (not just JWT) to return fresh, authoritative data.
 * @access  Protected (requires valid access token in Authorization header)
 * @header  Authorization: Bearer <accessToken>
 * @returns { success, message, data: { user } }
 */
router.get('/me', requireAuth, getMeHandler);

export default router;
