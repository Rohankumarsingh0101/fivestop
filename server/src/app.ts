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

  // CORS — builds an allowlist from CLIENT_URL env var (production) and
  // always includes localhost:3000 so local development works without .env changes.
  //
  // CLIENT_URL can be a comma-separated list, e.g.:
  //   CLIENT_URL=https://my-app.vercel.app,https://my-app-preview.vercel.app
  const allowedOrigins: string[] = [
    'http://localhost:3000', // always allow local dev
    ...(process.env.CLIENT_URL
      ? process.env.CLIENT_URL.split(',').map((o) => o.trim()).filter(Boolean)
      : []),
  ];

  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        // Allow server-to-server / curl requests (no Origin header)
        if (!requestOrigin) return callback(null, true);
        if (allowedOrigins.includes(requestOrigin)) {
          return callback(null, true);
        }
        callback(new Error(`CORS: Origin "${requestOrigin}" is not allowed.`));
      },
      credentials: true, // Required for HTTP-only refresh token cookies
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
