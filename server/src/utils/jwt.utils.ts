/**
 * @file jwt.utils.ts
 * @description JWT utility functions for signing and verifying tokens.
 *
 * Dual-token strategy:
 *  - Access Token  : Short-lived (15m default), returned in JSON → stored in Zustand memory.
 *                    XSS-safe because it never touches localStorage or the DOM.
 *  - Refresh Token : Long-lived (7d default), set as HTTP-only SameSite=Strict cookie.
 *                    Used exclusively to silently re-issue access tokens on page reload.
 *
 * All secrets and expiry values are pulled from environment variables so they
 * can be rotated without touching source code.
 */

import jwt, { SignOptions, JwtPayload as JwtBasePayload } from 'jsonwebtoken';

// ─── Payload Shape ─────────────────────────────────────────────────────────────

/**
 * The data embedded inside every JWT we sign.
 * Intentionally minimal — only what downstream middleware / handlers need.
 * Do NOT include sensitive data (hashed password, PII beyond email).
 */
export interface JwtPayload {
  /** MongoDB ObjectId as a string — avoids importing ObjectId in middleware. */
  userId: string;
  email: string;
  role: 'user' | 'admin';
}

// ─── Environment Variable Guards ───────────────────────────────────────────────

/**
 * Reads a required environment variable and throws a clear startup error if missing.
 * Prevents the server from running silently with an undefined secret.
 */
const requireEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(
      `❌ [JWT] Missing required environment variable: "${key}". ` +
        `Add it to server/.env before starting the server.`
    );
  }
  return value;
};

// ─── Token Configuration ───────────────────────────────────────────────────────

/** Access token config — lazily resolved so tests can set env vars first. */
const getAccessConfig = () => ({
  secret: requireEnv('JWT_ACCESS_SECRET'),
  expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN || '15m') as SignOptions['expiresIn'],
});

/** Refresh token config — separate secret so compromised access tokens can't forge refresh tokens. */
const getRefreshConfig = () => ({
  secret: requireEnv('JWT_REFRESH_SECRET'),
  expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || '7d') as SignOptions['expiresIn'],
});

// ─── Sign Functions ────────────────────────────────────────────────────────────

/**
 * Signs and returns a short-lived Access Token.
 * @param payload - The data to embed in the token (userId, email, role).
 * @returns Signed JWT string.
 */
export const signAccessToken = (payload: JwtPayload): string => {
  const { secret, expiresIn } = getAccessConfig();
  return jwt.sign(payload, secret, {
    expiresIn,
    // Identifies the issuer — useful when validating tokens from multiple services.
    issuer: 'anti-gravity-api',
    audience: 'anti-gravity-client',
  });
};

/**
 * Signs and returns a long-lived Refresh Token.
 * This token is set as an HTTP-only cookie and NEVER returned in the JSON body.
 * @param payload - Minimal payload (userId + email + role).
 * @returns Signed JWT string.
 */
export const signRefreshToken = (payload: JwtPayload): string => {
  const { secret, expiresIn } = getRefreshConfig();
  return jwt.sign(payload, secret, {
    expiresIn,
    issuer: 'anti-gravity-api',
    audience: 'anti-gravity-client',
  });
};

// ─── Verify Functions ──────────────────────────────────────────────────────────

/**
 * Verifies an Access Token and returns the decoded payload.
 * Throws a `JsonWebTokenError` or `TokenExpiredError` on failure —
 * callers should handle these (see auth.middleware.ts in Module 4).
 * @param token - The raw JWT string from the Authorization header.
 * @returns Decoded `JwtPayload`.
 */
export const verifyAccessToken = (token: string): JwtPayload => {
  const { secret } = getAccessConfig();
  const decoded = jwt.verify(token, secret, {
    issuer: 'anti-gravity-api',
    audience: 'anti-gravity-client',
  }) as JwtBasePayload & JwtPayload;

  // Narrow the decoded type — jwt.verify returns JwtBasePayload | string.
  return {
    userId: decoded.userId,
    email: decoded.email,
    role: decoded.role,
  };
};

/**
 * Verifies a Refresh Token and returns the decoded payload.
 * Called by the `/api/auth/refresh` route added in Module 4.
 * @param token - The raw JWT string extracted from the HTTP-only cookie.
 * @returns Decoded `JwtPayload`.
 */
export const verifyRefreshToken = (token: string): JwtPayload => {
  const { secret } = getRefreshConfig();
  const decoded = jwt.verify(token, secret, {
    issuer: 'anti-gravity-api',
    audience: 'anti-gravity-client',
  }) as JwtBasePayload & JwtPayload;

  return {
    userId: decoded.userId,
    email: decoded.email,
    role: decoded.role,
  };
};

// ─── Cookie Helpers ────────────────────────────────────────────────────────────

/**
 * Standard options for the HTTP-only refresh token cookie.
 * Import these in auth.controller.ts when calling `res.cookie(...)`.
 *
 * - `httpOnly`  : true  → JS cannot read this cookie (XSS-safe)
 * - `secure`    : true in production → only sent over HTTPS
 * - `sameSite`  : 'strict' → never sent on cross-site requests (CSRF-safe)
 * - `maxAge`    : 7 days in milliseconds
 */
export const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  path: '/api/auth',               // Scoped to auth routes only
} as const;

/** Cookie name constant — centralised so changes propagate everywhere automatically. */
export const REFRESH_TOKEN_COOKIE_NAME = 'refreshToken' as const;
