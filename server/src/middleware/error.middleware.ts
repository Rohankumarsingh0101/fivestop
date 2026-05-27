/**
 * @file error.middleware.ts
 * @description Centralised Express error-handling middleware.
 *
 * Express identifies error-handling middleware by its 4-argument signature:
 * (err, req, res, next). This MUST be registered AFTER all routes in app.ts.
 *
 * Responsibilities:
 *  1. Catches all errors forwarded via `next(error)` from any route handler.
 *  2. Normalises Mongoose errors (CastError, ValidationError, duplicate key)
 *     into clean HTTP responses — no raw Mongoose messages leak to the client.
 *  3. Normalises JWT errors into 401 responses.
 *  4. Suppresses stack traces in production to avoid information disclosure.
 *  5. Returns every error in the same standardised JSON envelope used elsewhere.
 *
 * AppError class (also exported here):
 *  Use this to create intentional, "operational" errors in controllers/services:
 *    throw new AppError('Resource not found.', 404);
 *  The error handler detects `isOperational: true` and uses the exact message.
 *  For unintentional (programmer) errors it falls back to a generic 500 message.
 */

import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { JsonWebTokenError, TokenExpiredError, NotBeforeError } from 'jsonwebtoken';

// ─── AppError Class ────────────────────────────────────────────────────────────

/**
 * Custom error class for deliberate, operational errors.
 * Throw this anywhere in the app to produce a controlled HTTP error response.
 *
 * @example
 *   throw new AppError('User not found.', 404);
 *   throw new AppError('You do not have permission to do this.', 403);
 */
export class AppError extends Error {
  public readonly statusCode: number;
  /**
   * `true` for known, expected errors (bad input, missing resource, auth failure).
   * `false` (or absent) for unexpected programmer errors — these log stack traces.
   */
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    // Maintain correct prototype chain for `instanceof` checks.
    Object.setPrototypeOf(this, new.target.prototype);
    // Capture a clean stack trace that starts at the throw site, not inside AppError.
    Error.captureStackTrace(this, this.constructor);
  }
}

// ─── Mongoose Error Normalisers ────────────────────────────────────────────────

/**
 * Converts a Mongoose CastError (invalid ObjectId format, wrong field type)
 * into a user-friendly 400 Bad Request.
 * Example: GET /api/users/not-a-valid-id → CastError → 400
 */
const handleCastError = (err: mongoose.Error.CastError): AppError =>
  new AppError(`Invalid value "${err.value}" for field "${err.path}".`, 400);

/**
 * Converts a MongoDB duplicate key error (code 11000) into a 409 Conflict.
 * Extracts the field name from the error's `keyValue` map.
 * Example: registering with an already-used email → 409
 */
const handleDuplicateKeyError = (
  err: mongoose.mongo.MongoServerError
): AppError => {
  const field = Object.keys(err.keyValue ?? {})[0] ?? 'field';
  const value = err.keyValue?.[field] as string;
  return new AppError(
    `Duplicate value "${value}" for field "${field}". Please use a different value.`,
    409
  );
};

/**
 * Converts a Mongoose ValidationError (schema-level checks, e.g. `required`,
 * `minlength`, `enum`) into a 422 Unprocessable Entity with per-field messages.
 * Example: saving a User without an email → ValidationError → 422
 */
const handleValidationError = (
  err: mongoose.Error.ValidationError
): AppError => {
  const messages = Object.values(err.errors)
    .map((e) => e.message)
    .join(' | ');
  return new AppError(`Validation failed: ${messages}`, 422);
};

// ─── JWT Error Normalisers ─────────────────────────────────────────────────────

/** JWT signature is invalid or the token has been tampered with → 401 */
const handleJwtError = (): AppError =>
  new AppError('Invalid authentication token. Please log in again.', 401);

/** JWT has passed its `exp` claim → 401 with a specific message for the interceptor */
const handleJwtExpiredError = (): AppError =>
  new AppError('Your session has expired. Please log in again.', 401);

/** JWT `nbf` claim — token used before it became valid → 401 */
const handleJwtNotBeforeError = (): AppError =>
  new AppError('Authentication token is not yet valid.', 401);

// ─── Response Senders ─────────────────────────────────────────────────────────

/** Sends rich error details in development — full stack, raw message. */
const sendDevError = (err: AppError, res: Response): void => {
  res.status(err.statusCode).json({
    success: false,
    message: err.message,
    isOperational: err.isOperational,
    stack: err.stack,
  });
};

/**
 * Sends sanitised error responses in production.
 * - Operational errors: use the intentional message as-is.
 * - Programming errors: mask details — log to server, return generic 500.
 */
const sendProdError = (err: AppError, res: Response): void => {
  if (err.isOperational) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      errors: {},
    });
  } else {
    // Log the full error server-side for debugging — never expose it to clients.
    console.error('🔴 [ERROR] Unexpected programming error:', err);
    res.status(500).json({
      success: false,
      message: 'Something went wrong on our end. Please try again later.',
      errors: {},
    });
  }
};

// ─── Global Error Handler ──────────────────────────────────────────────────────

/**
 * The single, centralised Express error-handling middleware.
 *
 * IMPORTANT: Must be registered with `app.use(errorHandler)` AFTER all routes.
 * Express detects 4-argument middleware as an error handler.
 *
 * @param err  - Any error forwarded via `next(err)`.
 * @param req  - The Express request (unused here but required by the signature).
 * @param res  - The Express response — used to send the error JSON.
 * @param next - The next middleware (unused; required by the 4-arg signature).
 */
export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction
): void => {
  // Start with defaults that will be overridden by specific handlers below.
  let error = err as AppError;

  // Ensure statusCode exists — raw `new Error()` won't have it.
  if (!('statusCode' in error)) {
    error = Object.assign(err, { statusCode: 500, isOperational: false }) as AppError;
  }

  // ── Mongoose Errors ────────────────────────────────────────────────────────
  if (err instanceof mongoose.Error.CastError) {
    error = handleCastError(err);
  } else if (
    err instanceof Error &&
    'code' in err &&
    (err as mongoose.mongo.MongoServerError).code === 11000
  ) {
    error = handleDuplicateKeyError(err as mongoose.mongo.MongoServerError);
  } else if (err instanceof mongoose.Error.ValidationError) {
    error = handleValidationError(err);
  }

  // ── JWT Errors ─────────────────────────────────────────────────────────────
  else if (err instanceof TokenExpiredError) {
    error = handleJwtExpiredError();
  } else if (err instanceof NotBeforeError) {
    error = handleJwtNotBeforeError();
  } else if (err instanceof JsonWebTokenError) {
    // Catches all other JWT errors (invalid signature, malformed token, etc.)
    error = handleJwtError();
  }

  // ── Dispatch ───────────────────────────────────────────────────────────────
  if (process.env.NODE_ENV === 'production') {
    sendProdError(error, res);
  } else {
    // In development, always log — even operational errors get stack traces.
    console.error(`[${new Date().toISOString()}] ${error.statusCode} — ${error.message}`);
    sendDevError(error, res);
  }
};
