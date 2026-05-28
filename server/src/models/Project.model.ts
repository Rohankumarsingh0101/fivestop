/**
 * @file src/models/Project.model.ts
 * @description Mongoose schema and model for the Project collection.
 *
 * Each Project belongs to exactly one User via `userId` (ObjectId ref).
 * Controllers always filter queries by `userId: req.user.id` to ensure
 * users can only read and mutate their own data — never others'.
 *
 * Fields:
 *  - userId       : Reference to the owning User (indexed for fast user-scoped queries)
 *  - title        : Required name of the project (3–100 chars, trimmed)
 *  - description  : Optional longer description (trimmed, max 500 chars)
 *  - status       : 'active' | 'archived' | 'completed'
 *  - createdAt / updatedAt : Managed by Mongoose timestamps option
 */

import mongoose, { Document, Model, Schema, Types } from 'mongoose';

// ─── TypeScript Interfaces ─────────────────────────────────────────────────────

export type ProjectStatus = 'active' | 'archived' | 'completed';

/** Plain shape of a Project document (mirrors DB fields). */
export interface IProject {
  userId: Types.ObjectId;
  title: string;
  description?: string;
  status: ProjectStatus;
  createdAt: Date;
  updatedAt: Date;
}

/** Full Mongoose Document type for a Project. */
export type ProjectDocument = Document<unknown, object, IProject> & IProject;

/** Model type (no static methods yet, typed for future extension). */
export type ProjectModel = Model<IProject>;

// ─── Schema Definition ─────────────────────────────────────────────────────────

const projectSchema = new Schema<IProject, ProjectModel>(
  {
    // ── Owner reference ────────────────────────────────────────────────────────
    // Indexed for fast user-scoped queries (`Project.find({ userId })`)
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'A project must belong to a user.'],
      index: true,
    },

    // ── Title ──────────────────────────────────────────────────────────────────
    title: {
      type: String,
      required: [true, 'Project title is required.'],
      trim: true,
      minlength: [3, 'Project title must be at least 3 characters.'],
      maxlength: [100, 'Project title cannot exceed 100 characters.'],
    },

    // ── Description ────────────────────────────────────────────────────────────
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters.'],
      default: '',
    },

    // ── Status ─────────────────────────────────────────────────────────────────
    status: {
      type: String,
      enum: {
        values: ['active', 'archived', 'completed'],
        message: 'Status must be one of: active, archived, completed.',
      },
      default: 'active',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// ─── Compound index for efficient pagination ───────────────────────────────────
// Sorts newest-first within a user's projects without a collection scan.
projectSchema.index({ userId: 1, createdAt: -1 });

// ─── Model Export ──────────────────────────────────────────────────────────────
const Project =
  (mongoose.models.Project as ProjectModel) ||
  mongoose.model<IProject, ProjectModel>('Project', projectSchema);

export default Project;
