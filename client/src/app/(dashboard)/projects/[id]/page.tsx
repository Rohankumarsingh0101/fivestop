'use client';

/**
 * @file src/app/(dashboard)/projects/[id]/page.tsx
 * @description Dynamic workspace page for a single Anti-Gravity project.
 *
 * Route: /projects/[id]  (nested inside the protected (dashboard) layout)
 *
 * Layout:
 *  ┌────────────────────────────────────────────────────────────────┐
 *  │  Workspace Header  (project title, status badge, back button)  │
 *  ├──────────────────┬─────────────────────────────────────────────┤
 *  │  ControlPanel    │  SimulationCanvas (fills remaining space)   │
 *  │  (240px fixed)   │                                             │
 *  └──────────────────┴─────────────────────────────────────────────┘
 *
 * Module 10 additions:
 *  - Passes project.simulationState → SimulationCanvas as `initialState`
 *    so saved sessions are restored on hard refresh.
 *  - `handleSave` calls canvasRef.current.getCurrentState() then POSTs
 *    to PATCH /api/projects/:id/state via saveSimulationState().
 *  - Toast notification system (inline — no external lib dependency).
 *  - antiGravity initial value is seeded from the saved gravityMode.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

import { getProjectById, saveSimulationState } from '@/services/project.service';
import type { Project, SimulationState } from '@/types/project.types';
import SimulationCanvas from '@/components/workspace/SimulationCanvas';
import type { SimulationHandle } from '@/components/workspace/SimulationCanvas';
import ControlPanel from '@/components/workspace/ControlPanel';

// ─── Toast ────────────────────────────────────────────────────────────────────

type ToastVariant = 'success' | 'error';

interface Toast {
  id:      number;
  message: string;
  variant: ToastVariant;
}

function ToastStack({ toasts }: { toasts: Toast[] }) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed bottom-6 right-6 z-[200] flex flex-col gap-2"
      aria-live="polite"
      aria-label="Notifications"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium text-white shadow-2xl"
          style={{
            background: t.variant === 'success'
              ? 'rgba(16,185,129,0.15)'
              : 'rgba(239,68,68,0.15)',
            border: `1px solid ${t.variant === 'success' ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.4)'}`,
            backdropFilter: 'blur(20px)',
          }}
          role="status"
        >
          {t.variant === 'success' ? (
            <svg className="h-4 w-4 shrink-0 text-emerald-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" />
            </svg>
          ) : (
            <svg className="h-4 w-4 shrink-0 text-red-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" />
            </svg>
          )}
          <span style={{ color: t.variant === 'success' ? '#6ee7b7' : '#fca5a5' }}>
            {t.message}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── Status badge ──────────────────────────────────────────────────────────────

const STATUS_COLORS = {
  active:    { color: '#10b981', bg: 'rgba(16,185,129,0.12)'  },
  archived:  { color: '#6b7280', bg: 'rgba(107,114,128,0.12)' },
  completed: { color: '#6366f1', bg: 'rgba(99,102,241,0.12)'  },
} as const;

function StatusBadge({ status }: { status: Project['status'] }) {
  const s = STATUS_COLORS[status] ?? STATUS_COLORS.active;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider"
      style={{ background: s.bg, color: s.color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} aria-hidden="true" />
      {status}
    </span>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function WorkspaceSkeleton() {
  return (
    <div className="flex h-full flex-col">
      <div
        className="flex h-14 shrink-0 items-center gap-4 border-b px-5"
        style={{ borderColor: 'rgba(255,255,255,0.06)' }}
      >
        <div className="h-4 w-32 animate-pulse rounded-md bg-white/[0.06]" />
        <div className="h-5 w-16 animate-pulse rounded-full bg-white/[0.04]" />
      </div>
      <div className="flex flex-1 overflow-hidden">
        <div className="w-60 shrink-0 animate-pulse" style={{ background: 'rgba(255,255,255,0.02)' }} />
        <div className="flex-1 animate-pulse" style={{ background: 'rgba(255,255,255,0.01)' }} />
      </div>
    </div>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

let _toastId = 0;

export default function ProjectWorkspacePage() {
  const params    = useParams<{ id: string }>();
  const router    = useRouter();
  const projectId = params?.id;

  // ── Project data ──────────────────────────────────────────────────────────────
  const [project,    setProject]    = useState<Project | null>(null);
  const [loading,    setLoading]    = useState(true);
  const [fetchError, setFetchError] = useState('');

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    setLoading(true);

    getProjectById(projectId)
      .then((res) => { if (!cancelled) setProject(res.data.project); })
      .catch((err) => {
        if (cancelled) return;
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 404) {
          router.replace('/dashboard');
        } else {
          setFetchError('Failed to load project. Please go back and try again.');
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [projectId, router]);

  // ── Physics state ─────────────────────────────────────────────────────────────
  // Seed antiGravity from the saved gravityMode so the toggle is correct on load
  const [antiGravity, setAntiGravity] = useState(false);
  const [entityCount, setEntityCount] = useState(0);
  const [isSaving,    setIsSaving]    = useState(false);
  const [toasts,      setToasts]      = useState<Toast[]>([]);

  // Once the project loads, apply its saved gravityMode to the toggle
  useEffect(() => {
    if (project?.simulationState) {
      setAntiGravity(project.simulationState.gravityMode);
    }
  }, [project]);

  const canvasRef = useRef<SimulationHandle>(null);

  // Poll entity count every 200 ms so the control panel stays live
  useEffect(() => {
    const id = setInterval(() => {
      const count = canvasRef.current?.entityCount() ?? 0;
      setEntityCount(count);
    }, 200);
    return () => clearInterval(id);
  }, []);

  // ── Toast helper ──────────────────────────────────────────────────────────────
  const addToast = useCallback((message: string, variant: ToastVariant, duration = 3000) => {
    const id = ++_toastId;
    setToasts((prev) => [...prev, { id, message, variant }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  // ── Handlers ──────────────────────────────────────────────────────────────────
  const handleToggleGravity = useCallback(() => {
    setAntiGravity((g) => !g);
  }, []);

  const handleSpawn = useCallback(() => {
    canvasRef.current?.spawnEntity();
  }, []);

  const handleClearAll = useCallback(() => {
    canvasRef.current?.clearAll();
  }, []);

  // ── Save Snapshot (Module 10) ─────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    if (!projectId || !canvasRef.current) return;
    setIsSaving(true);
    try {
      const state = canvasRef.current.getCurrentState();
      await saveSimulationState(projectId, state);
      // Update local project state so subsequent loads are consistent
      setProject((prev) =>
        prev ? { ...prev, simulationState: state as SimulationState } : prev
      );
      addToast('Snapshot saved! 🎉', 'success');
    } catch {
      addToast('Failed to save snapshot. Please try again.', 'error');
    } finally {
      setIsSaving(false);
    }
  }, [projectId, addToast]);

  // ── Derived state ─────────────────────────────────────────────────────────────
  // Build the initialState to pass to the canvas once the project has loaded.
  // We only pass it on first mount — the canvas ignores subsequent prop changes.
  const initialState = project?.simulationState ?? null;

  // ─────────────────────────────────────────────────────────────────────────────

  if (loading) return <WorkspaceSkeleton />;

  if (fetchError) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8">
        <p className="text-sm text-red-400">{fetchError}</p>
        <Link href="/dashboard" className="text-xs text-indigo-400 underline-offset-2 hover:underline">
          ← Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <>
      <div
        className="flex flex-col"
        style={{ height: 'calc(100vh - 64px)' }}
      >
        {/* ── Workspace header ───────────────────────────────────────────────── */}
        <header
          className="flex h-14 shrink-0 items-center gap-3 px-5"
          style={{
            background: 'rgba(255,255,255,0.02)',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
          }}
        >
          {/* Back button */}
          <Link
            href="/dashboard"
            aria-label="Back to Dashboard"
            className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-white/30 transition-all hover:bg-white/[0.06] hover:text-white/60"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" />
            </svg>
          </Link>

          {/* Divider */}
          <div className="h-4 w-px bg-white/10" aria-hidden="true" />

          {/* Project info */}
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div
              className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg"
              style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)' }}
              aria-hidden="true"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
              </svg>
            </div>
            <h1 className="truncate text-sm font-semibold text-white/80">
              {project?.title ?? 'Workspace'}
            </h1>
            {project?.status && <StatusBadge status={project.status} />}

            {/* Saved indicator */}
            {project?.simulationState && (
              <span
                className="hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium sm:flex"
                style={{ background: 'rgba(16,185,129,0.1)', color: '#6ee7b7', border: '1px solid rgba(16,185,129,0.2)' }}
              >
                <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M7.707 10.293a1 1 0 10-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 11.586V6h5a2 2 0 012 2v7a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2h5v5.586l-1.293-1.293zM9 4a1 1 0 012 0v2H9V4z" />
                </svg>
                Snapshot saved
              </span>
            )}
          </div>

          {/* Gravity status indicator — right side of header */}
          <div
            className="ml-auto flex items-center gap-2 rounded-full px-3 py-1"
            style={{
              background: antiGravity ? 'rgba(168,85,247,0.12)' : 'rgba(99,102,241,0.08)',
              border: `1px solid ${antiGravity ? 'rgba(168,85,247,0.3)' : 'rgba(99,102,241,0.2)'}`,
            }}
          >
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full"
              style={{ background: antiGravity ? '#c084fc' : '#818cf8' }}
              aria-hidden="true"
            />
            <span className="text-[11px] font-medium" style={{ color: antiGravity ? '#c084fc' : '#818cf8' }}>
              {antiGravity ? '⬆ Anti-Gravity' : '⬇ Normal Gravity'}
            </span>
          </div>
        </header>

        {/* ── Main workspace ─────────────────────────────────────────────────── */}
        <div className="flex flex-1 overflow-hidden">
          {/* Control Panel — fixed width sidebar */}
          <div className="w-60 shrink-0 overflow-hidden">
            <ControlPanel
              antiGravity={antiGravity}
              entityCount={entityCount}
              isSaving={isSaving}
              onToggleGravity={handleToggleGravity}
              onSpawn={handleSpawn}
              onClearAll={handleClearAll}
              onSave={handleSave}
            />
          </div>

          {/* Canvas area — fills all remaining space */}
          <div className="relative flex-1 overflow-hidden">
            <SimulationCanvas
              ref={canvasRef}
              antiGravity={antiGravity}
              initialState={initialState}
            />
          </div>
        </div>
      </div>

      {/* Toast stack — portal-free, positioned fixed */}
      <ToastStack toasts={toasts} />
    </>
  );
}
