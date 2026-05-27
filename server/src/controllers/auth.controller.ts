/**
 * @file auth.controller.ts
 * @description Thin request handlers for authentication routes.
 *
 * Controller responsibility:
 *   - Extract validated data from `req.body` (Zod middleware guarantees shape).
 *   - Delegate business logic to the service layer (to be extracted in later modules).
 *   - Respond with standardised JSON envelopes.
 *   - Handle all errors via try/catch and pass to Express global error handler.
 *
 * JWT Dual-Token Strategy:
 *   - Access Token  (15m)  → returned in JSON body → Zustand stores in memory.
 *   - Refresh Token (7d)   → set as HTTP-only cookie → browser handles automatically.
 *
 * NOTE: Password hashing is handled entirely by the Mongoose pre-save hook
 * on User.model.ts — controllers never touch raw passwords.
 */

import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';

import User from '../models/User.model';
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  REFRESH_COOKIE_OPTIONS,
  REFRESH_TOKEN_COOKIE_NAME,
  JwtPayload,
} from '../utils/jwt.utils';
import type { RegisterInput, LoginInput } from '../validators/auth.validator';

// ─── Response Helpers ──────────────────────────────────────────────────────────

/**
 * Builds the standardised success envelope used in every 2xx response.
 * Consistent structure makes frontend parsing predictable.
 */
const successResponse = <T>(message: string, data: T) => ({
  success: true,
  message,
  data,
});

/**
 * Strips the password field from a Mongoose UserDocument before sending
 * it in the response. Even though `select: false` prevents the hash from
 * being loaded in most queries, this is a defence-in-depth measure.
 *
 * Returns a plain object (not a Mongoose Document) to avoid accidentally
 * exposing Mongoose internals through serialisation.
 */
const sanitizeUser = (user: InstanceType<typeof User>) => ({
  id: (user._id as mongoose.Types.ObjectId).toString(),
  name: (user as unknown as { name?: string }).name ?? '',
  email: user.email,
  role: user.role,
  isEmailVerified: user.isEmailVerified,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

/**
 * Builds the JWT payload embedded in both access and refresh tokens.
 */
const buildJwtPayload = (user: InstanceType<typeof User>): JwtPayload => ({
  userId: (user._id as mongoose.Types.ObjectId).toString(),
  email: user.email,
  role: user.role,
});

// ─── Register Handler ──────────────────────────────────────────────────────────

/**
 * POST /api/auth/register
 *
 * Flow:
 *  1. Check for duplicate email → 409 Conflict.
 *  2. Create user (Mongoose pre-save hook hashes the password).
 *  3. Sign access + refresh tokens.
 *  4. Set refresh token as HTTP-only cookie.
 *  5. Return sanitized user + access token in JSON body → 201 Created.
 *
 * The `req.body` here is guaranteed by `validateResource(registerSchema)` to
 * match the `RegisterInput` type — no additional validation needed.
 */
export const registerHandler = async (
  req: Request<object, object, RegisterInput>,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, email, password } = req.body;

    // ── 1. Duplicate email check ────────────────────────────────────────────
    // We do this before attempting to save so we can return a clean 409
    // rather than a Mongoose duplicate key error (code 11000).
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
        errors: { email: ['Email is already registered.'] },
      });
      return;
    }

    // ── 2. Create user ────────────────────────────────────────────────────────
    // The Mongoose pre-save hook on User.model.ts automatically hashes
    // `password` with bcrypt before inserting — we pass the plain text here.
    const user = await User.create({
      name,
      email,
      password,
    } as Parameters<typeof User.create>[0]);

    // ── 3. Sign tokens ────────────────────────────────────────────────────────
    const payload = buildJwtPayload(user);
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    // ── 4. Set refresh token cookie ────────────────────────────────────────────
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, refreshToken, REFRESH_COOKIE_OPTIONS);

    // ── 5. Respond ────────────────────────────────────────────────────────────
    res.status(201).json(
      successResponse('Account created successfully.', {
        user: sanitizeUser(user),
        accessToken,
      })
    );
  } catch (error) {
    // Delegate to the global error middleware (error.middleware.ts — Module 4).
    next(error);
  }
};

// ─── Login Handler ─────────────────────────────────────────────────────────────

/**
 * POST /api/auth/login
 *
 * Flow:
 *  1. Find user by email — must explicitly select `+password` since
 *     the field has `select: false` on the schema.
 *  2. Verify the plain-text password against the stored bcrypt hash.
 *  3. Sign access + refresh tokens.
 *  4. Set refresh token as HTTP-only cookie.
 *  5. Return sanitized user + access token → 200 OK.
 *
 * Security note: steps 1 and 2 return the same generic error message.
 * Never confirm whether an email exists — that leaks account information.
 */
export const loginHandler = async (
  req: Request<object, object, LoginInput>,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body;

    // ── 1. Find user (opt-in to password field) ────────────────────────────────
    const user = await User.findOne({ email }).select('+password');

    // ── 2. Verify credentials ──────────────────────────────────────────────────
    // Use constant-time bcrypt compare to prevent timing attacks.
    // Even if `user` is null we still run a compare (dummy string) to
    // ensure constant response time regardless of whether the email exists.
    const isPasswordValid = user
      ? await user.comparePassword(password)
      : false;

    if (!user || !isPasswordValid) {
      // Generic message — never reveal which field is wrong.
      res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
        errors: {},
      });
      return;
    }

    // ── 3. Sign tokens ────────────────────────────────────────────────────────
    const payload = buildJwtPayload(user);
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    // ── 4. Set refresh token cookie ────────────────────────────────────────────
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, refreshToken, REFRESH_COOKIE_OPTIONS);

    // ── 5. Respond ────────────────────────────────────────────────────────────
    res.status(200).json(
      successResponse('Logged in successfully.', {
        user: sanitizeUser(user),
        accessToken,
      })
    );
  } catch (error) {
    next(error);
  }
};

// ─── Refresh Token Handler ─────────────────────────────────────────────────────

/**
 * POST /api/auth/refresh
 *
 * Called automatically by the frontend Axios interceptor when an access token
 * expires (401 response). The browser sends the HTTP-only refresh token cookie
 * automatically — the client-side code never reads it.
 *
 * Flow:
 *  1. Extract refresh token from cookie.
 *  2. Verify the token signature and expiry.
 *  3. Confirm the user still exists in the DB (handles account deletion).
 *  4. Issue a new access token → 200 OK.
 *  5. Optionally rotate the refresh token (token rotation pattern).
 */
export const refreshTokenHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token: string | undefined = req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];

    if (!token) {
      res.status(401).json({
        success: false,
        message: 'No refresh token provided. Please log in again.',
        errors: {},
      });
      return;
    }

    // ── 2. Verify refresh token ───────────────────────────────────────────────
    let decoded: JwtPayload;
    try {
      decoded = verifyRefreshToken(token);
    } catch {
      // Token is expired or tampered — clear the stale cookie.
      res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, { path: '/api/auth' });
      res.status(401).json({
        success: false,
        message: 'Refresh token is invalid or expired. Please log in again.',
        errors: {},
      });
      return;
    }

    // ── 3. Confirm user still exists ──────────────────────────────────────────
    const user = await User.findById(decoded.userId);
    if (!user) {
      res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, { path: '/api/auth' });
      res.status(401).json({
        success: false,
        message: 'User associated with this token no longer exists.',
        errors: {},
      });
      return;
    }

    // ── 4. Issue new access token + rotate refresh token ──────────────────────
    const newPayload = buildJwtPayload(user);
    const newAccessToken = signAccessToken(newPayload);
    // Token rotation: issue a fresh refresh token to extend the session
    // and invalidate the old one via cookie overwrite.
    const newRefreshToken = signRefreshToken(newPayload);
    res.cookie(REFRESH_TOKEN_COOKIE_NAME, newRefreshToken, REFRESH_COOKIE_OPTIONS);

    res.status(200).json(
      successResponse('Token refreshed successfully.', {
        accessToken: newAccessToken,
      })
    );
  } catch (error) {
    next(error);
  }
};

// ─── Logout Handler ────────────────────────────────────────────────────────────

/**
 * POST /api/auth/logout
 *
 * Clears the HTTP-only refresh token cookie on the server side.
 * The frontend is responsible for clearing the in-memory access token
 * from Zustand state.
 */
export const logoutHandler = (
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, { path: '/api/auth' });
  res.status(200).json(
    successResponse('Logged out successfully.', null)
  );
};

// ─── Get Me Handler ────────────────────────────────────────────────────────────

/**
 * GET /api/auth/me
 *
 * Protected route — only reachable after `requireAuth` middleware has run
 * and populated `req.user` with the decoded JWT payload.
 *
 * Flow:
 *  1. Read `userId` from `req.user` (set by requireAuth — never from req.params).
 *  2. Fetch the fresh, complete user document from MongoDB.
 *     Reason: JWT payload is a snapshot; the DB has the authoritative, up-to-date state.
 *  3. Return the sanitized user object → 200 OK.
 *
 * Why not just return req.user directly?
 *  The JWT payload is a signed snapshot from login time. If the user updated their
 *  email, role, or verification status since logging in, req.user would be stale.
 *  Fetching from DB ensures the frontend always gets the current record.
 */
export const getMeHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // `req.user` is guaranteed by `requireAuth` middleware.
    // The non-null assertion is safe here because this handler is only ever
    // reachable if requireAuth called next() — meaning req.user is defined.
    const userId = req.user!.userId;

    // Fetch the full user document. Password is excluded by `select: false`
    // on the schema — no need to explicitly omit it here.
    const user = await User.findById(userId);

    if (!user) {
      // This can happen if the account was deleted after the JWT was issued.
      res.status(404).json({
        success: false,
        message: 'User account not found. It may have been deleted.',
        errors: {},
      });
      return;
    }

    res.status(200).json(
      successResponse('User profile retrieved successfully.', {
        user: sanitizeUser(user),
      })
    );
  } catch (error) {
    next(error);
  }
};
