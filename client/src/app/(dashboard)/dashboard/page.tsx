'use client';

/**
 * @file src/app/(dashboard)/dashboard/page.tsx
 * @description Main dashboard page — projects CRUD + overview stats.
 *
 * Layout:
 *  1. Welcome header (name, plan badge)
 *  2. Quick-stats bar (project counts by status)
 *  3. Projects section:
 *       - Filter tabs (All / Active / Archived / Completed)
 *       - "New Project" button → opens CreateProjectModal
 *       - Glassmorphic project card grid
 *       - Empty state (no projects, or no results for the current filter)
 *  4. CreateProjectModal (RHF + Zod client-side validation)
 *  5. DeleteConfirmModal
 */

import { useState, useEffect, useCallback, Fragment } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

import { useAuthStore } from '@/store/auth.store';
import { isAxiosError } from '@/lib/axios';
import type { ApiErrorResponse } from '@/types/auth.types';
import type { Project, ProjectStatus } from '@/types/project.types';
import {
  getAllProjects,
  createProject,
  updateProject,
  deleteProject,
} from '@/services/project.service';

// ─── Client-side Zod schemas ───────────────────────────────────────────────────

const createProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters.')
    .max(100, 'Title cannot exceed 100 characters.'),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters.')
    .default(''),
  status: z
    .enum(['active', 'archived', 'completed'])
    .default('active'),
});
type CreateProjectForm = z.output<typeof createProjectSchema>;

const editProjectSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters.')
    .max(100, 'Title cannot exceed 100 characters.'),
  description: z
    .string()
    .trim()
    .max(500, 'Description cannot exceed 500 characters.')
    .default(''),
  status: z
    .enum(['active', 'archived', 'completed'])
    .default('active'),
});
type EditProjectForm = z.output<typeof editProjectSchema>;

// ─── Status badge config ───────────────────────────────────────────────────────

const STATUS_STYLES: Record<ProjectStatus, { label: string; color: string; bg: string }> = {
  active:    { label: 'Active',    color: '#10b981', bg: 'rgba(16,185,129,0.12)'  },
  archived:  { label: 'Archived',  color: '#6b7280', bg: 'rgba(107,114,128,0.12)' },
  completed: { label: 'Completed', color: '#6366f1', bg: 'rgba(99,102,241,0.12)'  },
};

// ─── Sub-components ────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: ProjectStatus }) {
  const s = STATUS_STYLES[status];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider"
      style={{ background: s.bg, color: s.color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} aria-hidden="true" />
      {s.label}
    </span>
  );
}

// ─── Stat Card ─────────────────────────────────────────────────────────────────

function MiniStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div
      className="flex flex-1 flex-col items-center gap-1 rounded-xl px-4 py-3"
      style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
    >
      <span className="text-xl font-bold" style={{ color }}>{value}</span>
      <span className="text-xs text-white/30">{label}</span>
    </div>
  );
}

// ─── Project Card ──────────────────────────────────────────────────────────────

interface ProjectCardProps {
  project: Project;
  onEdit: (p: Project) => void;
  onDelete: (p: Project) => void;
}

function ProjectCard({ project, onEdit, onDelete }: ProjectCardProps) {
  const createdDate = new Date(project.createdAt).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });

  return (
    <article
      className="group relative flex flex-col overflow-hidden rounded-2xl p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.07)',
        boxShadow: '0 4px 24px rgba(0,0,0,0.2)',
      }}
    >
      {/* Hover glow */}
      <div
        className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: 'radial-gradient(circle at 50% 0%, rgba(99,102,241,0.06) 0%, transparent 70%)' }}
        aria-hidden="true"
      />

      {/* Card header */}
      <div className="mb-3 flex items-start justify-between gap-3">
        <h3 className="line-clamp-2 flex-1 text-sm font-semibold leading-snug text-white/85">
          {project.title}
        </h3>
        <StatusBadge status={project.status} />
      </div>

      {/* Description */}
      {project.description ? (
        <p className="mb-4 flex-1 line-clamp-3 text-xs leading-relaxed text-white/40">
          {project.description}
        </p>
      ) : (
        <p className="mb-4 flex-1 text-xs italic text-white/20">No description</p>
      )}

      {/* Footer */}
      <div className="mt-auto flex items-center justify-between pt-3">
        <time className="text-[11px] text-white/25" dateTime={project.createdAt}>
          {createdDate}
        </time>
        <div className="flex items-center gap-1">
          {/* Open workspace */}
          <Link
            href={`/projects/${project._id}`}
            aria-label={`Open workspace for: ${project.title}`}
            className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-medium text-indigo-400 transition-all hover:bg-indigo-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
            </svg>
            Open
          </Link>
          {/* Edit */}
          <button
            type="button"
            onClick={() => onEdit(project)}
            aria-label={`Edit project: ${project.title}`}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white/30 transition-all hover:bg-indigo-500/10 hover:text-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
            </svg>
          </button>
          {/* Delete */}
          <button
            type="button"
            onClick={() => onDelete(project)}
            aria-label={`Delete project: ${project.title}`}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white/30 transition-all hover:bg-red-500/10 hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" />
            </svg>
          </button>
        </div>
      </div>
    </article>
  );
}

// ─── Empty State ───────────────────────────────────────────────────────────────

function EmptyState({ filtered, onNew }: { filtered: boolean; onNew: () => void }) {
  return (
    <div className="col-span-full flex flex-col items-center justify-center py-20 text-center">
      <div
        className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl"
        style={{ background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)' }}
        aria-hidden="true"
      >
        <svg className="h-7 w-7 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      </div>
      <h3 className="mb-1 text-base font-semibold text-white/70">
        {filtered ? 'No projects in this category' : 'No projects yet'}
      </h3>
      <p className="mb-6 max-w-xs text-sm text-white/30">
        {filtered
          ? 'Try a different filter, or create a new project.'
          : 'Create your first project to get started with Anti-Gravity.'}
      </p>
      <button
        type="button"
        id="empty-state-new-btn"
        onClick={onNew}
        className="flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-95"
        style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)' }}
      >
        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" />
        </svg>
        Create your first project
      </button>
    </div>
  );
}

// ─── Modal wrapper ─────────────────────────────────────────────────────────────

function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Panel */}
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-3xl p-6"
        style={{
          background: 'rgba(12, 12, 32, 0.98)',
          border: '1px solid rgba(255,255,255,0.1)',
          boxShadow: '0 40px 80px rgba(0,0,0,0.6)',
        }}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="modal-title" className="text-base font-semibold text-white/85">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white/30 transition-all hover:bg-white/[0.06] hover:text-white/60"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── Shared form field ─────────────────────────────────────────────────────────

function FormField({
  id, label, error, children,
}: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-white/50">
        {label}
      </label>
      {children}
      {error && (
        <p className="mt-1.5 text-xs text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  background: 'rgba(255,255,255,0.04)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: '10px',
  color: 'rgba(255,255,255,0.8)',
  padding: '0.625rem 0.875rem',
  width: '100%',
  fontSize: '0.875rem',
  outline: 'none',
  transition: 'border-color 200ms',
};

// ─── Create Project Modal ──────────────────────────────────────────────────────

function CreateProjectModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (p: Project) => void;
}) {
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof createProjectSchema>, unknown, CreateProjectForm>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: { title: '', description: '', status: 'active' },
  });

  const handleClose = useCallback(() => {
    reset();
    setServerError('');
    onClose();
  }, [reset, onClose]);

  const onSubmit = async (values: CreateProjectForm) => {
    setServerError('');
    try {
      const res = await createProject(values);
      onCreated(res.data.project);
      handleClose();
    } catch (err) {
      if (isAxiosError(err) && err.response) {
        const { status, data } = err.response as { status: number; data: ApiErrorResponse };
        if (status === 422 && data.errors) {
          (Object.entries(data.errors) as Array<[string, string[] | undefined]>).forEach(
            ([field, msgs]) => {
              if (msgs && field !== '_form') {
                setError(field as keyof CreateProjectForm, { type: 'server', message: msgs[0] });
              }
            }
          );
          setServerError(data.errors['_form']?.[0] ?? data.message);
        } else {
          setServerError(data.message ?? 'Failed to create project. Please try again.');
        }
      } else {
        setServerError('Unable to connect to the server.');
      }
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title="Create a new project">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        {serverError && (
          <div className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400" role="alert">
            {serverError}
          </div>
        )}

        <FormField id="cp-title" label="Project title *" error={errors.title?.message}>
          <input
            {...register('title')}
            id="cp-title"
            type="text"
            placeholder="e.g. Anti-Gravity Prototype"
            autoFocus
            aria-invalid={!!errors.title}
            style={inputStyle}
          />
        </FormField>

        <FormField id="cp-description" label="Description (optional)" error={errors.description?.message}>
          <textarea
            {...register('description')}
            id="cp-description"
            rows={3}
            placeholder="What is this project about?"
            aria-invalid={!!errors.description}
            style={{ ...inputStyle, resize: 'vertical' }}
          />
        </FormField>

        <FormField id="cp-status" label="Status" error={errors.status?.message}>
          <select
            {...register('status')}
            id="cp-status"
            style={{ ...inputStyle, cursor: 'pointer' }}
          >
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="completed">Completed</option>
          </select>
        </FormField>

        <div className="mt-2 flex gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="flex-1 rounded-xl py-2.5 text-sm font-medium text-white/40 transition-all hover:bg-white/[0.04] hover:text-white/60"
          >
            Cancel
          </button>
          <button
            type="submit"
            id="create-project-submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-95 disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)' }}
          >
            {isSubmitting ? (
              <>
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Creating…
              </>
            ) : (
              'Create project'
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ─── Edit Project Modal ────────────────────────────────────────────────────────

function EditProjectModal({
  open,
  project,
  onClose,
  onUpdated,
}: {
  open: boolean;
  project: Project | null;
  onClose: () => void;
  onUpdated: (p: Project) => void;
}) {
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof editProjectSchema>, unknown, EditProjectForm>({
    resolver: zodResolver(editProjectSchema),
  });

  // Reset form with project data whenever the modal opens with a new project
  useEffect(() => {
    if (project) {
      reset({
        title: project.title,
        description: project.description ?? '',
        status: project.status,
      });
      setServerError('');
    }
  }, [project, reset]);

  const handleClose = useCallback(() => {
    setServerError('');
    onClose();
  }, [onClose]);

  const onSubmit = async (values: EditProjectForm) => {
    if (!project) return;
    setServerError('');
    try {
      const res = await updateProject(project._id, values);
      onUpdated(res.data.project);
      handleClose();
    } catch (err) {
      if (isAxiosError(err) && err.response) {
        const { status, data } = err.response as { status: number; data: ApiErrorResponse };
        if (status === 422 && data.errors) {
          (Object.entries(data.errors) as Array<[string, string[] | undefined]>).forEach(
            ([field, msgs]) => {
              if (msgs && field !== '_form') {
                setError(field as keyof EditProjectForm, { type: 'server', message: msgs[0] });
              }
            }
          );
          setServerError(data.errors['_form']?.[0] ?? data.message);
        } else {
          setServerError(data.message ?? 'Failed to update project. Please try again.');
        }
      } else {
        setServerError('Unable to connect to the server.');
      }
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title="Edit project">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
        {serverError && (
          <div className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400" role="alert">
            {serverError}
          </div>
        )}

        <FormField id="ep-title" label="Project title *" error={errors.title?.message}>
          <input
            {...register('title')}
            id="ep-title"
            type="text"
            aria-invalid={!!errors.title}
            style={inputStyle}
          />
        </FormField>

        <FormField id="ep-description" label="Description (optional)" error={errors.description?.message}>
          <textarea
            {...register('description')}
            id="ep-description"
            rows={3}
            style={{ ...inputStyle, resize: 'vertical' }}
          />
        </FormField>

        <FormField id="ep-status" label="Status" error={errors.status?.message}>
          <select {...register('status')} id="ep-status" style={{ ...inputStyle, cursor: 'pointer' }}>
            <option value="active">Active</option>
            <option value="archived">Archived</option>
            <option value="completed">Completed</option>
          </select>
        </FormField>

        <div className="mt-2 flex gap-3">
          <button type="button" onClick={handleClose}
            className="flex-1 rounded-xl py-2.5 text-sm font-medium text-white/40 transition-all hover:bg-white/[0.04] hover:text-white/60">
            Cancel
          </button>
          <button
            type="submit"
            id="edit-project-submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-95 disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)' }}
          >
            {isSubmitting ? (
              <>
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Saving…
              </>
            ) : (
              'Save changes'
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ─── Delete Confirm Modal ──────────────────────────────────────────────────────

function DeleteConfirmModal({
  open,
  project,
  onClose,
  onDeleted,
}: {
  open: boolean;
  project: Project | null;
  onClose: () => void;
  onDeleted: (id: string) => void;
}) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) setError('');
  }, [open]);

  const handleDelete = async () => {
    if (!project) return;
    setIsDeleting(true);
    try {
      await deleteProject(project._id);
      onDeleted(project._id);
      onClose();
    } catch {
      setError('Failed to delete project. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Delete project">
      <div className="flex flex-col gap-4">
        {error && (
          <div className="rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-400" role="alert">
            {error}
          </div>
        )}
        <p className="text-sm text-white/50">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-white/80">&ldquo;{project?.title}&rdquo;</span>?
          This action cannot be undone.
        </p>
        <div className="flex gap-3">
          <button type="button" onClick={onClose}
            className="flex-1 rounded-xl py-2.5 text-sm font-medium text-white/40 transition-all hover:bg-white/[0.04] hover:text-white/60">
            Cancel
          </button>
          <button
            type="button"
            id="delete-project-confirm"
            onClick={handleDelete}
            disabled={isDeleting}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-95 disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)' }}
          >
            {isDeleting ? (
              <>
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Deleting…
              </>
            ) : (
              'Delete permanently'
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ─── Filter Tab ────────────────────────────────────────────────────────────────

type FilterTab = 'all' | ProjectStatus;

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: 'all',       label: 'All'       },
  { key: 'active',    label: 'Active'    },
  { key: 'completed', label: 'Completed' },
  { key: 'archived',  label: 'Archived'  },
];

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);

  // Projects state
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [filter, setFilter] = useState<FilterTab>('all');

  // Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [editProject, setEditProject] = useState<Project | null>(null);
  const [deleteProject_, setDeleteProject] = useState<Project | null>(null);

  // ── Fetch projects on mount ──────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFetchError('');

    getAllProjects()
      .then((res) => {
        if (!cancelled) setProjects(res.data.projects);
      })
      .catch(() => {
        if (!cancelled) setFetchError('Failed to load projects. Please refresh the page.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, []);

  // ── Optimistic helpers ───────────────────────────────────────────────────────
  const handleCreated = useCallback((p: Project) => {
    setProjects((prev) => [p, ...prev]);
  }, []);

  const handleUpdated = useCallback((p: Project) => {
    setProjects((prev) => prev.map((x) => (x._id === p._id ? p : x)));
  }, []);

  const handleDeleted = useCallback((id: string) => {
    setProjects((prev) => prev.filter((x) => x._id !== id));
  }, []);

  // ── Derived values ───────────────────────────────────────────────────────────
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const filteredProjects =
    filter === 'all' ? projects : projects.filter((p) => p.status === filter);

  const countBy = (s: ProjectStatus) => projects.filter((p) => p.status === s).length;

  // ─────────────────────────────────────────────────────────────────────────────

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">

        {/* ── Welcome ───────────────────────────────────────────────────────── */}
        <header className="mb-8 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">
              {greeting},{' '}
              <span
                className="bg-clip-text text-transparent"
                style={{ backgroundImage: 'linear-gradient(90deg, #818cf8, #c084fc)' }}
              >
                {user?.name?.split(' ')[0] ?? 'there'}
              </span>{' '}
              👋
            </h1>
            <p className="mt-1 text-sm text-white/35">
              You have{' '}
              <span className="font-semibold text-white/60">{projects.length}</span>{' '}
              project{projects.length !== 1 ? 's' : ''} in your workspace.
            </p>
          </div>

          {/* New project CTA */}
          <button
            type="button"
            id="new-project-btn"
            onClick={() => setCreateOpen(true)}
            className="mt-4 flex items-center gap-2 self-start rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-95 sm:mt-0"
            style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)' }}
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" />
            </svg>
            New Project
          </button>
        </header>

        {/* ── Stats bar ─────────────────────────────────────────────────────── */}
        <section aria-label="Project statistics" className="mb-8 flex gap-3">
          <MiniStat label="Total"     value={projects.length} color="#ffffff80" />
          <MiniStat label="Active"    value={countBy('active')}    color="#10b981" />
          <MiniStat label="Completed" value={countBy('completed')} color="#6366f1" />
          <MiniStat label="Archived"  value={countBy('archived')}  color="#6b7280" />
        </section>

        {/* ── Filter tabs ───────────────────────────────────────────────────── */}
        <nav
          aria-label="Filter projects by status"
          className="mb-6 flex gap-1 rounded-xl p-1"
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)', width: 'fit-content' }}
        >
          {FILTER_TABS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all duration-200 ${
                filter === key
                  ? 'text-white shadow-sm'
                  : 'text-white/30 hover:text-white/60'
              }`}
              style={
                filter === key
                  ? { background: 'linear-gradient(135deg, #6366f1, #a855f7)' }
                  : {}
              }
            >
              {label}
            </button>
          ))}
        </nav>

        {/* ── Projects grid ─────────────────────────────────────────────────── */}
        <section aria-label="Projects">
          {fetchError && (
            <div className="rounded-2xl bg-red-500/10 px-5 py-4 text-sm text-red-400" role="alert">
              {fetchError}
            </div>
          )}

          {loading ? (
            /* Skeleton loader */
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[...Array(3)].map((_, i) => (
                <div
                  key={i}
                  className="h-44 animate-pulse rounded-2xl"
                  style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
                  aria-hidden="true"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProjects.length === 0 ? (
                <EmptyState
                  filtered={filter !== 'all'}
                  onNew={() => setCreateOpen(true)}
                />
              ) : (
                filteredProjects.map((p) => (
                  <ProjectCard
                    key={p._id}
                    project={p}
                    onEdit={setEditProject}
                    onDelete={setDeleteProject}
                  />
                ))
              )}
            </div>
          )}
        </section>
      </div>

      {/* ── Modals (portalled outside the main grid) ──────────────────────── */}
      <CreateProjectModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={handleCreated}
      />
      <EditProjectModal
        open={editProject !== null}
        project={editProject}
        onClose={() => setEditProject(null)}
        onUpdated={handleUpdated}
      />
      <DeleteConfirmModal
        open={deleteProject_ !== null}
        project={deleteProject_}
        onClose={() => setDeleteProject(null)}
        onDeleted={handleDeleted}
      />
    </>
  );
}
