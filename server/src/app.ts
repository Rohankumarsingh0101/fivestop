/**
 * @file app.ts
 * @description Express application factory.
 * Configures all global middleware and mounts the root router.
 * Keeping app creation separate from server startup (index.ts)
 * makes the app easily testable (import app, don't listen).
 */

import express, { Application, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import rootRouter from './routes';
import { errorHandler } from './middleware/error.middleware';

const createApp = (): Application => {
  const app = express();

  // ── Global Middleware ─────────────────────────────────────────────────────

  // CORS — allow requests from the Next.js dev server.
  // In production, set ALLOWED_ORIGIN to the deployed client URL.
  app.use(
    cors({
      origin: process.env.ALLOWED_ORIGIN || 'http://localhost:3000',
      // Required for HTTP-only cookies to be sent cross-origin in development.
      credentials: true,
    })
  );

  // Parse incoming JSON bodies.
  app.use(express.json({ limit: '10kb' }));

  // Parse URL-encoded form data.
  app.use(express.urlencoded({ extended: true, limit: '10kb' }));

  // Parse cookies — required for reading the HTTP-only refresh token cookie.
  app.use(cookieParser());

  // ── Routes ────────────────────────────────────────────────────────────────
  app.use('/api', rootRouter);

  // ── Health Check ──────────────────────────────────────────────────────────
  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // ── Global Error Handler ──────────────────────────────────
  // MUST be registered after all routes and other middleware.
  // Express identifies error handlers by the 4-argument (err, req, res, next) signature.
  app.use(errorHandler);

  return app;
};

export default createApp;
