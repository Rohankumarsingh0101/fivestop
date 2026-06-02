/**
 * @file src/routes/project.routes.ts
 * @description Express router for Project CRUD + simulation state endpoints.
 *
 * All routes are protected by `requireAuth` — the JWT middleware from Module 4.
 * Every controller filters its Mongoose queries by `req.user.userId`, so ownership
 * is enforced at the database layer, not just at the route layer.
 *
 * Mounted at: /api/projects  (see routes/index.ts)
 *
 * Route table:
 *   GET    /api/projects              → getAllProjectsHandler    ?status=active|archived|completed
 *   POST   /api/projects              → createProjectHandler     body: { title, description?, status? }
 *   GET    /api/projects/:id          → getProjectByIdHandler
 *   PATCH  /api/projects/:id          → updateProjectHandler     body: { title?, description?, status? }
 *   DELETE /api/projects/:id          → deleteProjectHandler
 *   PATCH  /api/projects/:id/state    → saveSimulationStateHandler  body: { gravityMode, entities[] }
 */

import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware';
import { validateResource } from '../middleware/validateResource';
import {
  createProjectSchema,
  updateProjectSchema,
  saveSimulationStateSchema,
} from '../validators/project.validator';
import {
  getAllProjectsHandler,
  createProjectHandler,
  getProjectByIdHandler,
  updateProjectHandler,
  deleteProjectHandler,
  saveSimulationStateHandler,
} from '../controllers/project.controller';

const projectRouter = Router();

// ─── Collection routes (/api/projects) ────────────────────────────────────────
projectRouter
  .route('/')
  .get(requireAuth, getAllProjectsHandler)
  .post(requireAuth, validateResource(createProjectSchema), createProjectHandler);

// ─── Simulation state route — MUST be defined before /:id to avoid
//     Express treating "state" as an :id parameter.
// ─────────────────────────────────────────────────────────────────────────────
projectRouter
  .route('/:id/state')
  .patch(requireAuth, validateResource(saveSimulationStateSchema), saveSimulationStateHandler);

// ─── Document routes (/api/projects/:id) ─────────────────────────────────────
projectRouter
  .route('/:id')
  .get(requireAuth, getProjectByIdHandler)
  .patch(requireAuth, validateResource(updateProjectSchema), updateProjectHandler)
  .delete(requireAuth, deleteProjectHandler);

export default projectRouter;
