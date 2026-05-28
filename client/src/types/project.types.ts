/**
 * @file src/types/project.types.ts
 * @description TypeScript types for the Project resource.
 *
 * Mirrors the backend's Project Mongoose model and API response shapes
 * so we get end-to-end type safety from the Axios call to the UI.
 */

import type { ApiSuccessResponse } from './auth.types';

// ─── Domain Model ──────────────────────────────────────────────────────────────

export type ProjectStatus = 'active' | 'archived' | 'completed';

/** The Project object returned from the API (serialized _id as id string). */
export interface Project {
  _id: string;
  userId: string;
  title: string;
  description: string;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
}

// ─── API Request DTOs ──────────────────────────────────────────────────────────

export interface CreateProjectDto {
  title: string;
  description?: string;
  status?: ProjectStatus;
}

export interface UpdateProjectDto {
  title?: string;
  description?: string;
  status?: ProjectStatus;
}

// ─── API Response Shapes ───────────────────────────────────────────────────────

export interface ProjectsListData {
  projects: Project[];
  count: number;
}

export interface SingleProjectData {
  project: Project;
}

// Re-export convenience types used in service functions
export type ProjectsListResponse = ApiSuccessResponse<ProjectsListData>;
export type SingleProjectResponse = ApiSuccessResponse<SingleProjectData>;
