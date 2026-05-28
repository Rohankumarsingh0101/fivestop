/**
 * @file src/validators/project.validator.ts
 * @description Zod validation schemas for Project CRUD operations.
 *
 * Uses Zod v3 API (the version installed on the server).
 * Key difference from client (Zod v4): use `required_error` not `error`.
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
