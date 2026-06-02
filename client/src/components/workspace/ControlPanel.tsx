'use client';

/**
 * @file src/components/workspace/ControlPanel.tsx
 * @description Left-hand physics control panel for the Anti-Gravity workspace.
 *
 * Controls:
 *  - Gravity mode toggle (Normal ↔ Anti-Gravity) — the feature centrepiece
 *  - Spawn Object — adds a new entity to the simulation
 *  - Clear All — removes all entities from the canvas
 *  - Object count readout
 *  - Physics parameters display (read-only for now; editable in Module 10)
 *
 * Props are intentionally minimal — state lives in the parent workspace page
 * and flows down as controlled props so the URL can eventually serialise state.
 */

import { useCallback } from 'react';
import { GRAVITY_STRENGTH, ANTI_GRAVITY_STR, RESTITUTION } from '@/lib/physicsEngine';

// ─── Stat row ──────────────────────────────────────────────────────────────────

function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between py-2">
      <span className="text-[11px] font-medium text-white/30">{label}</span>
      <span className="font-mono text-xs text-white/60">{value}</span>
    </div>
  );
}

// ─── Section header ────────────────────────────────────────────────────────────

function SectionHeader({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-3 text-[10px] font-semibold uppercase tracking-widest text-white/20">
      {children}
    </p>
  );
}

// ─── Props ─────────────────────────────────────────────────────────────────────

export interface ControlPanelProps {
  antiGravity:     boolean;
  entityCount:     number;
  isSaving:        boolean;
  onToggleGravity: () => void;
  onSpawn:         () => void;
  onClearAll:      () => void;
  onSave:          () => void;
}

// ─── Component ─────────────────────────────────────────────────────────────────

export default function ControlPanel({
  antiGravity,
  entityCount,
  isSaving,
  onToggleGravity,
  onSpawn,
  onClearAll,
  onSave,
}: ControlPanelProps) {
  const handleSpawn = useCallback(() => {
    if (entityCount < 60) onSpawn();
  }, [entityCount, onSpawn]);

  return (
    <aside
      className="flex h-full flex-col gap-5 overflow-y-auto p-4"
      aria-label="Physics controls"
      style={{
        background: 'rgba(255,255,255,0.02)',
        borderRight: '1px solid rgba(255,255,255,0.06)',
      }}
    >

      {/* ── Gravity Toggle — the star of the show ──────────────────────────── */}
      <section>
        <SectionHeader>Gravity Mode</SectionHeader>

        <button
          type="button"
          id="toggle-gravity-btn"
          onClick={onToggleGravity}
          aria-pressed={antiGravity}
          className="relative w-full overflow-hidden rounded-2xl px-4 py-4 text-left transition-all duration-300 active:scale-[0.98]"
          style={
            antiGravity
              ? {
                  background:
                    'linear-gradient(135deg, rgba(168,85,247,0.25) 0%, rgba(99,102,241,0.15) 100%)',
                  border: '1px solid rgba(168,85,247,0.5)',
                  boxShadow: '0 0 24px rgba(168,85,247,0.15)',
                }
              : {
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid rgba(255,255,255,0.1)',
                }
          }
        >
          {/* Animated orb */}
          <div
            className="absolute right-3 top-1/2 h-10 w-10 -translate-y-1/2 rounded-full opacity-30 transition-all duration-700"
            style={{
              background: antiGravity
                ? 'radial-gradient(circle, #c084fc, #6366f1)'
                : 'radial-gradient(circle, #6366f1, #4f46e5)',
              filter: 'blur(8px)',
              transform: `translateY(${antiGravity ? '-160%' : '-50%'})`,
            }}
            aria-hidden="true"
          />

          {/* Icon + text */}
          <div className="flex items-start gap-3">
            <div
              className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-xl text-lg transition-transform duration-300"
              style={{
                background: antiGravity
                  ? 'rgba(168,85,247,0.2)'
                  : 'rgba(99,102,241,0.15)',
                transform: antiGravity ? 'rotate(180deg)' : 'none',
              }}
              aria-hidden="true"
            >
              🌍
            </div>
            <div>
              <p
                className="text-sm font-bold transition-colors duration-200"
                style={{ color: antiGravity ? '#c084fc' : '#818cf8' }}
              >
                {antiGravity ? 'Anti-Gravity' : 'Normal Gravity'}
              </p>
              <p className="mt-0.5 text-[11px] text-white/30">
                {antiGravity
                  ? 'Objects float upwards'
                  : 'Objects fall downwards'}
              </p>
            </div>
          </div>

          {/* Toggle pill */}
          <div className="mt-3 flex items-center gap-2">
            <div
              className="relative h-5 w-9 rounded-full transition-colors duration-300"
              style={{
                background: antiGravity
                  ? 'linear-gradient(90deg, #a855f7, #6366f1)'
                  : 'rgba(255,255,255,0.1)',
              }}
            >
              <div
                className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all duration-300"
                style={{ left: antiGravity ? '20px' : '2px' }}
              />
            </div>
            <span className="text-[11px] text-white/40">
              {antiGravity ? 'ON' : 'OFF'}
            </span>
          </div>
        </button>
      </section>

      {/* ── Object controls ─────────────────────────────────────────────────── */}
      <section>
        <SectionHeader>Objects</SectionHeader>

        <div className="flex flex-col gap-2">
          {/* Save Snapshot — primary persistence action */}
          <button
            type="button"
            id="save-snapshot-btn"
            onClick={onSave}
            disabled={isSaving || entityCount === 0}
            aria-label="Save simulation snapshot to database"
            aria-busy={isSaving}
            className="flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white transition-all hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              background: isSaving
                ? 'rgba(16,185,129,0.3)'
                : 'linear-gradient(135deg, #10b981, #059669)',
              boxShadow: isSaving ? 'none' : '0 0 20px rgba(16,185,129,0.25)',
            }}
          >
            {isSaving ? (
              <>
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Saving…
              </>
            ) : (
              <>
                <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M7.707 10.293a1 1 0 10-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 11.586V6h5a2 2 0 012 2v7a2 2 0 01-2 2H4a2 2 0 01-2-2V8a2 2 0 012-2h5v5.586l-1.293-1.293zM9 4a1 1 0 012 0v2H9V4z" />
                </svg>
                Save Snapshot
              </>
            )}
          </button>

          {/* Spawn */}
          <button
            type="button"
            id="spawn-object-btn"
            onClick={handleSpawn}
            disabled={entityCount >= 60}
            aria-label="Spawn a new physics object"
            className="flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-white transition-all hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            style={{ background: 'linear-gradient(135deg, #6366f1, #a855f7)' }}
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" />
            </svg>
            Spawn Object
            {entityCount >= 60 && (
              <span className="text-[10px] opacity-60">(max)</span>
            )}
          </button>

          {/* Clear */}
          <button
            type="button"
            id="clear-all-btn"
            onClick={onClearAll}
            disabled={entityCount === 0}
            aria-label="Remove all objects from the simulation"
            className="flex items-center justify-center gap-2 rounded-xl border py-3 text-sm font-medium text-white/40 transition-all hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
            style={{ borderColor: 'rgba(255,255,255,0.08)' }}
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" />
            </svg>
            Clear All
          </button>
        </div>

        {/* Object count */}
        <div
          className="mt-3 flex items-center justify-between rounded-xl px-3 py-2.5"
          style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}
        >
          <span className="text-xs text-white/30">Active objects</span>
          <span className="font-mono text-sm font-bold text-indigo-400">
            {entityCount}
            <span className="ml-1 text-[10px] font-normal text-white/20">/ 60</span>
          </span>
        </div>
      </section>

      {/* ── Physics parameters (read-only) ──────────────────────────────────── */}
      <section>
        <SectionHeader>Physics Parameters</SectionHeader>

        <div
          className="rounded-xl px-3"
          style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)' }}
        >
          <div className="divide-y divide-white/[0.05]">
            <StatRow
              label="Gravity"
              value={`${antiGravity ? '-' : '+'}${antiGravity ? ANTI_GRAVITY_STR : GRAVITY_STRENGTH} px/s²`}
            />
            <StatRow label="Restitution" value={`${(RESTITUTION * 100).toFixed(0)}%`} />
            <StatRow label="Mode" value={antiGravity ? 'Anti-Grav' : 'Normal'} />
          </div>
        </div>
      </section>

      {/* ── Legend ──────────────────────────────────────────────────────────── */}
      <section className="mt-auto">
        <SectionHeader>Legend</SectionHeader>
        <ul className="space-y-1.5 text-[11px] text-white/25">
          <li className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-indigo-400" aria-hidden="true" />
            Circles are physics entities
          </li>
          <li className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-purple-400" aria-hidden="true" />
            Trails show velocity
          </li>
          <li className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            Glow indicates energy
          </li>
        </ul>
      </section>
    </aside>
  );
}
