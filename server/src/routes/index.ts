/**
 * @file routes/index.ts
 * @description Central router — aggregates all sub-routers and mounts them
 * at their versioned API prefixes.
 *
 * Add new feature routers here as modules are built.
 */

import { Router } from 'express';
import authRouter from './auth.routes';

const rootRouter = Router();

// Mount auth routes at /api/auth
rootRouter.use('/auth', authRouter);

// Future modules:
// rootRouter.use('/users', usersRouter);
// rootRouter.use('/posts', postsRouter);

export default rootRouter;
