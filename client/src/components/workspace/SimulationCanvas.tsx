'use client';

/**
 * @file src/components/workspace/SimulationCanvas.tsx
 * @description HTML5 Canvas renderer for the Anti-Gravity physics workspace.
 *
 * Responsibilities:
 *  - Owns the <canvas> element and its 2D rendering context.
 *  - Runs the requestAnimationFrame render loop.
 *  - Reads entity state from physicsEngine and draws each frame.
 *  - Exposes an imperative handle (SimulationHandle) so the workspace page
 *    can trigger spawns, clear entities, and extract the current state for
 *    persistence without prop-drilling.
 *
 * Rendering pipeline (each frame):
 *  1. Calculate delta time.
 *  2. Call updatePhysics() — mutates entity array in place.
 *  3. Clear canvas with a subtle fade (motion blur effect).
 *  4. Draw entity trails (gradient fading lines).
 *  5. Draw entity glows (radial gradient circles).
 *  6. Draw entity bodies (solid filled circles).
 *  7. Draw HUD overlay (entity count, gravity mode label).
 *
 * Module 10 additions:
 *  - Accepts `initialState?: SimulationState` prop to restore saved canvas.
 *  - `getCurrentState()` on the handle: snapshots all live entities + mode.
 *
 * The canvas auto-resizes to its parent container via ResizeObserver.
 */

import {
  useRef,
  useEffect,
  useImperativeHandle,
  forwardRef,
  useCallback,
} from 'react';
import {
  type Entity,
  type EntitySnapshot,
  createInitialEntities,
  spawnEntity,
  snapshotEntity,
  restoreEntities,
  updatePhysics,
} from '@/lib/physicsEngine';
import type { SimulationState } from '@/types/project.types';

// ─── Public API (imperative handle) ────────────────────────────────────────────

export interface SimulationHandle {
  /** Spawns a new entity at a random position. */
  spawnEntity: () => void;
  /** Removes all entities from the simulation. */
  clearAll: () => void;
  /** Returns the current entity count. */
  entityCount: () => number;
  /**
   * Returns a serialisable snapshot of the current simulation state.
   * Used by the workspace page to build the Save Snapshot payload.
   */
  getCurrentState: () => { gravityMode: boolean; entities: EntitySnapshot[] };
}

// ─── Props ─────────────────────────────────────────────────────────────────────

interface Props {
  /** When true the gravity direction is reversed (upward). */
  antiGravity: boolean;
  /**
   * Optional saved state loaded from MongoDB.
   * If provided the canvas hydrates from this data instead of spawning
   * random entities. Pass `null` or `undefined` for a fresh workspace.
   */
  initialState?: SimulationState | null;
}

// ─── Component ─────────────────────────────────────────────────────────────────

const SimulationCanvas = forwardRef<SimulationHandle, Props>(
  function SimulationCanvas({ antiGravity, initialState }, ref) {
    const canvasRef   = useRef<HTMLCanvasElement>(null);
    const entitiesRef = useRef<Entity[]>([]);
    const rafRef      = useRef<number>(0);
    const lastTimeRef = useRef<number>(0);
    // Keep a mutable ref so the RAF closure always reads the latest value
    const antiGravRef = useRef(antiGravity);

    // Sync prop → ref every render
    antiGravRef.current = antiGravity;

    // ── Imperative handle ──────────────────────────────────────────────────────
    useImperativeHandle(ref, () => ({
      spawnEntity() {
        const canvas = canvasRef.current;
        if (!canvas) return;
        entitiesRef.current.push(
          spawnEntity(canvas.width, canvas.height)
        );
      },
      clearAll() {
        entitiesRef.current = [];
      },
      entityCount() {
        return entitiesRef.current.length;
      },
      getCurrentState() {
        return {
          gravityMode: antiGravRef.current,
          entities:    entitiesRef.current.map(snapshotEntity),
        };
      },
    }));

    // ── Draw helpers ───────────────────────────────────────────────────────────

    const drawTrail = useCallback(
      (ctx: CanvasRenderingContext2D, e: Entity) => {
        if (e.trail.length < 2) return;
        for (let i = 1; i < e.trail.length; i++) {
          const alpha = i / e.trail.length;          // fades in toward the entity
          const w     = e.radius * 0.5 * alpha;      // tapers toward the start
          ctx.beginPath();
          ctx.moveTo(e.trail[i - 1].x, e.trail[i - 1].y);
          ctx.lineTo(e.trail[i].x,     e.trail[i].y);
          ctx.strokeStyle = e.color + Math.round(alpha * 180).toString(16).padStart(2, '0');
          ctx.lineWidth   = Math.max(w, 1);
          ctx.lineCap     = 'round';
          ctx.stroke();
        }
      },
      []
    );

    const drawGlow = useCallback(
      (ctx: CanvasRenderingContext2D, e: Entity) => {
        const grad = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, e.radius * 2.5);
        grad.addColorStop(0,   e.glowColor);
        grad.addColorStop(1,   'transparent');
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * 2.5, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
      },
      []
    );

    const drawEntity = useCallback(
      (ctx: CanvasRenderingContext2D, e: Entity) => {
        // Body
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
        ctx.fillStyle = e.color;
        ctx.fill();

        // Specular highlight
        ctx.beginPath();
        ctx.arc(e.x - e.radius * 0.3, e.y - e.radius * 0.3, e.radius * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fill();
      },
      []
    );

    const drawHUD = useCallback(
      (ctx: CanvasRenderingContext2D, w: number, h: number, ag: boolean, count: number) => {
        // Anti-gravity mode indicator — top centre
        const label      = ag ? '⬆ ANTI-GRAVITY' : '⬇ NORMAL GRAVITY';
        const labelColor = ag ? '#c084fc' : '#818cf8';

        ctx.save();
        ctx.font          = 'bold 11px "Inter", system-ui, sans-serif';
        ctx.textAlign     = 'center';
        ctx.textBaseline  = 'middle';

        // Pill background
        const tw = ctx.measureText(label).width + 24;
        const th = 22;
        const tx = w / 2 - tw / 2;
        const ty = 12;
        ctx.fillStyle = ag ? 'rgba(168,85,247,0.18)' : 'rgba(99,102,241,0.18)';
        ctx.beginPath();
        ctx.roundRect(tx, ty, tw, th, 11);
        ctx.fill();

        ctx.fillStyle = labelColor;
        ctx.fillText(label, w / 2, ty + th / 2);

        // Entity count — top-left corner
        ctx.textAlign  = 'left';
        ctx.fillStyle  = 'rgba(255,255,255,0.2)';
        ctx.font       = '10px "Inter", system-ui, sans-serif';
        ctx.fillText(`${count} object${count !== 1 ? 's' : ''}`, 12, 22);

        ctx.restore();
      },
      []
    );

    // ── Render loop ────────────────────────────────────────────────────────────

    const renderLoop = useCallback(
      (timestamp: number) => {
        const canvas = canvasRef.current;
        const ctx    = canvas?.getContext('2d');
        if (!canvas || !ctx) return;

        const dt = lastTimeRef.current
          ? (timestamp - lastTimeRef.current) / 1000
          : 0.016;
        lastTimeRef.current = timestamp;

        const { width: W, height: H } = canvas;
        const ag = antiGravRef.current;

        // 1. Physics step
        updatePhysics(entitiesRef.current, dt, W, H, ag);

        // 2. Clear with semi-transparent fill → motion blur / trail fade
        ctx.fillStyle = 'rgba(7, 7, 26, 0.22)';
        ctx.fillRect(0, 0, W, H);

        // 3. Draw each entity
        for (const e of entitiesRef.current) {
          drawTrail(ctx, e);
          drawGlow(ctx,   e);
          drawEntity(ctx, e);
        }

        // 4. HUD overlay
        drawHUD(ctx, W, H, ag, entitiesRef.current.length);

        rafRef.current = requestAnimationFrame(renderLoop);
      },
      [drawTrail, drawGlow, drawEntity, drawHUD]
    );

    // ── Resize observer + init ─────────────────────────────────────────────────

    useEffect(() => {
      const canvas    = canvasRef.current;
      const container = canvas?.parentElement;
      if (!canvas || !container) return;

      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const { width, height } = entry.contentRect;
          canvas.width  = width;
          canvas.height = height;
        }
      });

      observer.observe(container);

      // Initial size
      canvas.width  = container.clientWidth;
      canvas.height = container.clientHeight;

      // ── Seed or restore entities ─────────────────────────────────────────────
      if (initialState && initialState.entities.length > 0) {
        // Hydrate from saved MongoDB state
        entitiesRef.current = restoreEntities(initialState.entities);
      } else {
        // Fresh workspace — spawn 5 random entities
        entitiesRef.current = createInitialEntities(canvas.width, canvas.height, 5);
      }

      // Start render loop
      lastTimeRef.current = 0;
      rafRef.current = requestAnimationFrame(renderLoop);

      return () => {
        observer.disconnect();
        cancelAnimationFrame(rafRef.current);
      };
      // NOTE: initialState is intentionally excluded from the deps array.
      // It should only be read once on mount — not re-applied on every update.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [renderLoop]);

    // ─────────────────────────────────────────────────────────────────────────

    return (
      <canvas
        ref={canvasRef}
        id="simulation-canvas"
        aria-label="Anti-Gravity physics simulation"
        className="block h-full w-full"
        style={{ background: '#07071a' }}
      />
    );
  }
);

SimulationCanvas.displayName = 'SimulationCanvas';
export default SimulationCanvas;
