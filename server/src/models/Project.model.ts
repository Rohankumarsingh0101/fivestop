/**
 * @file src/models/Project.model.ts
 * @description Mongoose schema and model for the Project collection.
 *
 * Each Project belongs to exactly one User via `userId` (ObjectId ref).
 * Controllers always filter queries by `userId: req.user.userId` to ensure
 * users can only read and mutate their own data — never others'.
 *
 * Fields:
 *  - userId          : Reference to the owning User (indexed for fast user-scoped queries)
 *  - title           : Required name of the project (3–100 chars, trimmed)
 *  - description     : Optional longer description (trimmed, max 500 chars)
 *  - status          : 'active' | 'archived' | 'completed'
 *  - simulationState : Optional persisted physics state (Module 10)
 *                       └─ gravityMode : boolean (true = anti-gravity)
 *                       └─ entities    : lightweight snapshots of each physics body
 *  - createdAt / updatedAt : Managed by Mongoose timestamps option
 */

import mongoose, { Document, Model, Schema, Types } from 'mongoose';

// ─── TypeScript Interfaces ─────────────────────────────────────────────────────

export type ProjectStatus = 'active' | 'archived' | 'completed';

/**
 * A lightweight, serialisable snapshot of one physics entity.
 * Stores only what is needed to reconstruct the visual + physical state.
 * The trail array and glowColor are derived on load — not persisted.
 */
export interface EntitySnapshot {
  x:      number;
  y:      number;
  vx:     number;
  vy:     number;
  radius: number;
  mass:   number;
  color:  string;
}

/** The complete simulation state — gravity mode + all entity snapshots. */
export interface ISimulationState {
  gravityMode: boolean;          // true = anti-gravity active
  entities:    EntitySnapshot[];
}

/** Plain shape of a Project document (mirrors DB fields). */
export interface IProject {
  userId:          Types.ObjectId;
  title:           string;
  description?:    string;
  status:          ProjectStatus;
  simulationState?: ISimulationState;
  createdAt:       Date;
  updatedAt:       Date;
}

/** Full Mongoose Document type for a Project. */
export type ProjectDocument = Document<unknown, object, IProject> & IProject;

/** Model type (no static methods yet, typed for future extension). */
export type ProjectModel = Model<IProject>;

// ─── Sub-Schema: EntitySnapshot ────────────────────────────────────────────────

const entitySnapshotSchema = new Schema<EntitySnapshot>(
  {
    x:      { type: Number, required: true },
    y:      { type: Number, required: true },
    vx:     { type: Number, required: true },
    vy:     { type: Number, required: true },
    radius: { type: Number, required: true },
    mass:   { type: Number, required: true },
    color:  { type: String, required: true },
  },
  { _id: false } // no separate _id for sub-documents
);

// ─── Sub-Schema: SimulationState ───────────────────────────────────────────────

const simulationStateSchema = new Schema<ISimulationState>(
  {
    gravityMode: { type: Boolean, required: true, default: false },
    entities:    { type: [entitySnapshotSchema], default: [] },
  },
  { _id: false }
);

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

    // ── Simulation State (Module 10) ───────────────────────────────────────────
    // Optional — null/undefined means the workspace has never been saved.
    simulationState: {
      type: simulationStateSchema,
      default: null,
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
