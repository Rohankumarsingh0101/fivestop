/**
 * @file auth.middleware.ts
 * @description JWT Bearer authentication middleware.
 *
 * `requireAuth` is a reusable middleware that gates any Express route behind
 * valid JWT authentication. Once it calls `next()`, downstream handlers can
 * safely read `req.user` — the type augmentation in src/types/express/index.d.ts
 * ensures TypeScript knows the shape of that property.
 *
 * Token extraction order (first match wins):
 *  1. `Authorization: Bearer <token>` header — standard REST pattern, used by
 *     the Axios instance on the frontend.
 *  2. `accessToken` cookie — fallback for SSR pages in Next.js where the
 *     Authorization header isn't available (optional, disabled by default).
 *
 * On failure the middleware short-circuits with a 401 — the route handler
 * is never called, preventing accidental access to protected resources.
 *
 * Companion: `optionalAuth` (exported below) — sets `req.user` if a valid token
 * is present, but does NOT block the request if it's missing. Useful for routes
 * that have both public and personalised states (e.g. a blog post page).
 */

import { Request, Response, NextFunction } from 'express';
import { TokenExpiredError, JsonWebTokenError } from 'jsonwebtoken';
import { verifyAccessToken } from '../utils/jwt.utils';

// ─── Token Extractor ───────────────────────────────────────────────────────────

/**
 * Extracts the raw JWT string from the request.
 * Returns `undefined` if no token is found in any expected location.
 *
 * Extraction priority:
 *  1. `Authorization` header (`Bearer <token>`)
 *  2. `accessToken` cookie (opt-in fallback for SSR)
 */
const extractToken = (req: Request): string | undefined => {
  // ── 1. Authorization header ──────────────────────────────────────────────
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    // Split on the first space only — handles edge cases where the token
    // itself might theoretically contain spaces (it shouldn't, but defensive).
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }

  // ── 2. Cookie fallback ────────────────────────────────────────────────────
  // Useful for Next.js server components / SSR where Axios isn't available.
  // The cookie name 'accessToken' is distinct from the refresh token cookie.
  const cookieToken = req.cookies?.accessToken as string | undefined;
  if (cookieToken) return cookieToken;

  return undefined;
};

// ─── requireAuth ──────────────────────────────────────────────────────────────

/**
 * Middleware that enforces authentication on a route.
 *
 * On success: populates `req.user` with the decoded JWT payload and calls `next()`.
 * On failure: returns 401 with a specific error message for the frontend to handle.
 *
 * Usage:
 *   router.get('/me', requireAuth, getMeHandler);
 *   router.get('/settings', requireAuth, getSettingsHandler);
 *
 * The frontend Axios interceptor listens for 401 responses with the message
 * 'token_expired' and automatically calls POST /api/auth/refresh before retrying.
 */
export const requireAuth = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const token = extractToken(req);

  // ── 1. No token present ───────────────────────────────────────────────────
  if (!token) {
    res.status(401).json({
      success: false,
      message: 'Authentication required. Please log in to continue.',
      code: 'no_token',
      errors: {},
    });
    return;
  }

  // ── 2. Verify token ────────────────────────────────────────────────────────
  try {
    const decoded = verifyAccessToken(token);
    // Attach the decoded payload to the request — available to all downstream handlers.
    // TypeScript knows the type because of src/types/express/index.d.ts.
    req.user = decoded;
    next();
  } catch (err) {
    if (err instanceof TokenExpiredError) {
      // Send a machine-readable `code` so the Axios interceptor can distinguish
      // "expired" (silent refresh) from "invalid" (force logout).
      res.status(401).json({
        success: false,
        message: 'Access token has expired. Please refresh your session.',
        code: 'token_expired',
        errors: {},
      });
    } else if (err instanceof JsonWebTokenError) {
      // Covers: invalid signature, malformed header, wrong algorithm, etc.
      res.status(401).json({
        success: false,
        message: 'Invalid authentication token. Please log in again.',
        code: 'invalid_token',
        errors: {},
      });
    } else {
      // Unknown error — pass to global error handler rather than silently swallowing.
      next(err);
    }
  }
};

// ─── optionalAuth ─────────────────────────────────────────────────────────────

/**
 * Middleware that optionally authenticates a request.
 *
 * Unlike `requireAuth`, this never blocks the request:
 *  - Valid token → `req.user` is populated, `next()` is called.
 *  - Missing / invalid / expired token → `req.user` stays `undefined`, `next()` is called.
 *
 * Usage:
 *   router.get('/posts/:id', optionalAuth, getPostHandler);
 *   // In getPostHandler: req.user is defined for logged-in users, undefined for guests.
 */
export const optionalAuth = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  const token = extractToken(req);

  if (token) {
    try {
      req.user = verifyAccessToken(token);
    } catch {
      // Silently ignore — token is invalid/expired, treat as unauthenticated.
      req.user = undefined;
    }
  }

  next();
};

// ─── requireRole ──────────────────────────────────────────────────────────────

/**
 * Role-based access control (RBAC) middleware factory.
 * Must be chained AFTER `requireAuth` — relies on `req.user` being populated.
 *
 * Usage:
 *   router.delete('/admin/users/:id', requireAuth, requireRole('admin'), deleteUserHandler);
 *
 * @param roles - One or more allowed roles. Access is granted if req.user.role
 *                matches ANY of the provided values.
 */
export const requireRole = (...roles: Array<'user' | 'admin'>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    // `requireAuth` should always run before `requireRole`,
    // but guard defensively in case middleware order is wrong.
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Authentication required.',
        code: 'no_token',
        errors: {},
      });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${roles.join(' or ')}.`,
        code: 'forbidden',
        errors: {},
      });
      return;
    }

    next();
  };
