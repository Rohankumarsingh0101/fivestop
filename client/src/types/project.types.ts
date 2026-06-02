/**
 * @file src/types/project.types.ts
 * @description TypeScript types for the Project resource.
 *
 * Mirrors the backend's Project Mongoose model and API response shapes
 * so we get end-to-end type safety from the Axios call to the UI.
 *
 * Module 10 additions:
 *  - EntitySnapshot  : serialisable subset of Entity saved to MongoDB
 *  - SimulationState : gravityMode + entities array
 *  - Project         : now includes optional simulationState
 *  - SaveStateDto    : request body for PATCH /:id/state
 */

import type { ApiSuccessResponse } from './auth.types';

// ─── Simulation State Types (Module 10) ───────────────────────────────────────

/**
 * A lightweight, serialisable snapshot of a single physics entity.
 * Matches the EntitySnapshot interface on the server model exactly.
 * The trail array and glowColor are NOT persisted — they are derived
 * when the canvas hydrates the state on load.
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

/** Full simulation state stored per-project in MongoDB. */
export interface SimulationState {
  /** true = anti-gravity is active, false = normal downward gravity */
  gravityMode: boolean;
  entities:    EntitySnapshot[];
}

// ─── Domain Model ──────────────────────────────────────────────────────────────

export type ProjectStatus = 'active' | 'archived' | 'completed';

/** The Project object returned from the API (serialized _id as string). */
export interface Project {
  _id:              string;
  userId:           string;
  title:            string;
  description:      string;
  status:           ProjectStatus;
  simulationState?: SimulationState | null; // null until first Save Snapshot
  createdAt:        string;
  updatedAt:        string;
}

// ─── API Request DTOs ──────────────────────────────────────────────────────────

export interface CreateProjectDto {
  title:        string;
  description?: string;
  status?:      ProjectStatus;
}

export interface UpdateProjectDto {
  title?:       string;
  description?: string;
  status?:      ProjectStatus;
}

/** Body sent to PATCH /api/projects/:id/state */
export type SaveStateDto = SimulationState;

// ─── API Response Shapes ───────────────────────────────────────────────────────

export interface ProjectsListData {
  projects: Project[];
  count:    number;
}

export interface SingleProjectData {
  project: Project;
}

// Re-export convenience types used in service functions
export type ProjectsListResponse  = ApiSuccessResponse<ProjectsListData>;
export type SingleProjectResponse = ApiSuccessResponse<SingleProjectData>;
