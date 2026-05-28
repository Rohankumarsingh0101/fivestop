/**
 * @file src/services/project.service.ts
 * @description Axios API service layer for Project CRUD operations.
 *
 * Uses the `apiClient` instance from Module 6 which:
 *  - Injects the Authorization Bearer token automatically.
 *  - Silently refreshes on 401 token_expired before retrying.
 *
 * All functions throw on error — callers (page components / hooks)
 * are responsible for catching and displaying errors.
 */

import apiClient from '@/lib/axios';
import type {
  CreateProjectDto,
  UpdateProjectDto,
  ProjectsListResponse,
  SingleProjectResponse,
} from '@/types/project.types';

const BASE = '/projects';

// ─── GET /api/projects ─────────────────────────────────────────────────────────

/**
 * Fetches all projects for the currently authenticated user.
 * @param status Optional status filter: 'active' | 'archived' | 'completed'
 */
export const getAllProjects = async (
  status?: string
): Promise<ProjectsListResponse> => {
  const params = status ? { status } : {};
  const { data } = await apiClient.get<ProjectsListResponse>(BASE, { params });
  return data;
};

// ─── POST /api/projects ────────────────────────────────────────────────────────

/**
 * Creates a new project.
 * @param dto Title (required), description and status (optional).
 */
export const createProject = async (
  dto: CreateProjectDto
): Promise<SingleProjectResponse> => {
  const { data } = await apiClient.post<SingleProjectResponse>(BASE, dto);
  return data;
};

// ─── GET /api/projects/:id ─────────────────────────────────────────────────────

/**
 * Fetches a single project by its MongoDB ObjectId.
 */
export const getProjectById = async (
  id: string
): Promise<SingleProjectResponse> => {
  const { data } = await apiClient.get<SingleProjectResponse>(`${BASE}/${id}`);
  return data;
};

// ─── PATCH /api/projects/:id ──────────────────────────────────────────────────

/**
 * Partially updates a project. Only provided fields are updated.
 */
export const updateProject = async (
  id: string,
  dto: UpdateProjectDto
): Promise<SingleProjectResponse> => {
  const { data } = await apiClient.patch<SingleProjectResponse>(`${BASE}/${id}`, dto);
  return data;
};

// ─── DELETE /api/projects/:id ─────────────────────────────────────────────────

/**
 * Permanently deletes a project. Returns nothing (204 No Content).
 */
export const deleteProject = async (id: string): Promise<void> => {
  await apiClient.delete(`${BASE}/${id}`);
};
