/**
 * @file src/controllers/project.controller.ts
 * @description CRUD controllers for the Project resource.
 *
 * Security guarantee: Every query is scoped to `req.user.userId`.
 * A user can never read, update, or delete another user's projects,
 * even if they craft a valid ObjectId for someone else's document.
 *
 * Handlers:
 *  GET    /api/projects              → getAllProjectsHandler   (paginated list)
 *  POST   /api/projects              → createProjectHandler
 *  GET    /api/projects/:id          → getProjectByIdHandler
 *  PATCH  /api/projects/:id          → updateProjectHandler
 *  DELETE /api/projects/:id          → deleteProjectHandler
 *  PATCH  /api/projects/:id/state    → saveSimulationStateHandler  (Module 10)
 */

import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import Project from '../models/Project.model';
import { AppError } from '../middleware/error.middleware';
import type {
  CreateProjectInput,
  UpdateProjectInput,
  SaveSimulationStateInput,
} from '../validators/project.validator';

// ─── Helper ────────────────────────────────────────────────────────────────────

/** Validates that `id` is a syntactically valid MongoDB ObjectId. */
const isValidObjectId = (id: string): boolean =>
  mongoose.Types.ObjectId.isValid(id);

// ─── GET /api/projects ─────────────────────────────────────────────────────────

/**
 * Returns ALL projects belonging to the authenticated user.
 * Sorted newest-first. Supports optional `?status=active|archived|completed` filter.
 */
export const getAllProjectsHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { status } = req.query;

    // Build filter — always scoped to the current user
    const filter: Record<string, unknown> = { userId };
    if (status && ['active', 'archived', 'completed'].includes(status as string)) {
      filter.status = status;
    }

    const projects = await Project.find(filter)
      .sort({ createdAt: -1 }) // newest first
      .lean();                  // plain JS objects — faster, no Mongoose overhead

    res.status(200).json({
      success: true,
      message: 'Projects retrieved successfully.',
      data: {
        projects,
        count: projects.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── POST /api/projects ────────────────────────────────────────────────────────

/**
 * Creates a new project for the authenticated user.
 * Body is pre-validated by validateResource(createProjectSchema).
 */
export const createProjectHandler = async (
  req: Request<object, object, CreateProjectInput>,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user!.userId;
    const { title, description, status } = req.body;

    const project = await Project.create({
      userId,
      title,
      description,
      status,
    });

    res.status(201).json({
      success: true,
      message: 'Project created successfully.',
      data: { project },
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /api/projects/:id ────────────────────────────────────────────────────

/**
 * Returns a single project by ID.
 * Verifies ownership — 404 if not found OR belongs to another user.
 */
export const getProjectByIdHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    if (!isValidObjectId(id)) {
      throw new AppError('Invalid project ID format.', 400);
    }

    const project = await Project.findOne({ _id: id, userId }).lean();

    if (!project) {
      throw new AppError('Project not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Project retrieved successfully.',
      data: { project },
    });
  } catch (error) {
    next(error);
  }
};

// ─── PATCH /api/projects/:id ──────────────────────────────────────────────────

/**
 * Partially updates a project.
 * Only updates fields explicitly provided in the body (not a full replace).
 * Verifies ownership before applying changes.
 */
export const updateProjectHandler = async (
  req: Request<{ id: string }, object, UpdateProjectInput>,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    if (!isValidObjectId(id)) {
      throw new AppError('Invalid project ID format.', 400);
    }

    const project = await Project.findOneAndUpdate(
      { _id: id, userId }, // ownership check in the query itself
      { $set: req.body },
      {
        new: true,           // return the updated document
        runValidators: true, // enforce schema validation on update
        lean: true,
      }
    );

    if (!project) {
      throw new AppError('Project not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Project updated successfully.',
      data: { project },
    });
  } catch (error) {
    next(error);
  }
};

// ─── DELETE /api/projects/:id ─────────────────────────────────────────────────

/**
 * Permanently deletes a project.
 * Verifies ownership — users can never delete someone else's project.
 */
export const deleteProjectHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    if (!isValidObjectId(id)) {
      throw new AppError('Invalid project ID format.', 400);
    }

    const project = await Project.findOneAndDelete({ _id: id, userId });

    if (!project) {
      throw new AppError('Project not found.', 404);
    }

    // 204 No Content — success with no response body
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

// ─── PATCH /api/projects/:id/state ────────────────────────────────────────────

/**
 * Saves (or overwrites) the simulation state for a project.
 *
 * Why a dedicated endpoint instead of re-using PATCH /:id?
 *  1. Separation of concerns — metadata updates vs simulation data.
 *  2. The simulationState can be large (up to 60 entities × 7 fields).
 *     Keeping it on a separate route makes rate-limiting easier later.
 *  3. Prevents the general updateProjectSchema from needing to accept
 *     arbitrary nested objects.
 *
 * Body is pre-validated by validateResource(saveSimulationStateSchema).
 * Only `simulationState` is updated — title/status are never touched here.
 */
export const saveSimulationStateHandler = async (
  req: Request<{ id: string }, object, SaveSimulationStateInput>,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    if (!isValidObjectId(id)) {
      throw new AppError('Invalid project ID format.', 400);
    }

    const { gravityMode, entities } = req.body;

    const project = await Project.findOneAndUpdate(
      { _id: id, userId },                   // ownership guard
      {
        $set: {
          simulationState: { gravityMode, entities },
        },
      },
      {
        new: true,
        runValidators: true,
        lean: true,
      }
    );

    if (!project) {
      throw new AppError('Project not found.', 404);
    }

    res.status(200).json({
      success: true,
      message: 'Simulation state saved successfully.',
      data: { project },
    });
  } catch (error) {
    next(error);
  }
};
