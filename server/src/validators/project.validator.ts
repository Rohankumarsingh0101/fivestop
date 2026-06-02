/**
 * @file src/validators/project.validator.ts
 * @description Zod validation schemas for Project CRUD + simulation state operations.
 *
 * Uses Zod v3 API (the version installed on the server).
 * Key difference from client (Zod v4): use `required_error` not `error`.
 *
 * Module 10 addition: saveSimulationStateSchema validates the
 * PATCH /:id/state payload — an array of entity snapshots + gravity mode.
 */

import { z } from 'zod';

// ─── Shared field definitions ──────────────────────────────────────────────────

const titleSchema = z
  .string({ required_error: 'Title is required.' })
  .trim()
  .min(3, 'Title must be at least 3 characters.')
  .max(100, 'Title cannot exceed 100 characters.');

const descriptionSchema = z
  .string()
  .trim()
  .max(500, 'Description cannot exceed 500 characters.')
  .optional()
  .default('');

const statusSchema = z
  .enum(['active', 'archived', 'completed'] as const)
  .optional()
  .default('active');

// ─── Create Project ────────────────────────────────────────────────────────────

export const createProjectSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  status: statusSchema,
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;

// ─── Update Project ────────────────────────────────────────────────────────────

export const updateProjectSchema = z
  .object({
    title: titleSchema.optional(),
    description: z
      .string()
      .trim()
      .max(500, 'Description cannot exceed 500 characters.')
      .optional(),
    status: z
      .enum(['active', 'archived', 'completed'] as const)
      .optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.description !== undefined ||
      data.status !== undefined,
    {
      message: 'At least one field (title, description, or status) must be provided.',
      path: ['_form'],
    }
  );

export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

// ─── Save Simulation State (Module 10) ────────────────────────────────────────

/**
 * Validates a single entity snapshot sent from the frontend canvas.
 * All fields are numbers/strings — no ObjectIds, no nested objects.
 */
const entitySnapshotSchema = z.object({
  x:      z.number().finite(),
  y:      z.number().finite(),
  vx:     z.number().finite(),
  vy:     z.number().finite(),
  radius: z.number().positive().max(100),
  mass:   z.number().positive().max(10),
  color:  z.string().min(1).max(30),
});

/**
 * Validates the full simulation state payload for PATCH /:id/state.
 *
 * The frontend sends the exact output of `SimulationHandle.getCurrentState()`.
 * We cap the entities array at 60 to match the frontend spawn limit and
 * prevent abuse (a single document storing thousands of objects).
 */
export const saveSimulationStateSchema = z.object({
  gravityMode: z.boolean({
    required_error: 'gravityMode (boolean) is required.',
  }),
  entities: z
    .array(entitySnapshotSchema)
    .max(60, 'Cannot save more than 60 entities.'),
});

export type SaveSimulationStateInput = z.infer<typeof saveSimulationStateSchema>;
