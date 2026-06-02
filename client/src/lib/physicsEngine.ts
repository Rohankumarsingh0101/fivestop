/**
 * @file src/lib/physicsEngine.ts
 * @description Pure TypeScript physics engine — zero React imports.
 *
 * Intentionally decoupled from React so it can be unit-tested independently
 * and swapped for a WASM / WebWorker implementation later without touching
 * any component code.
 *
 * Concepts:
 *  - Standard gravity pulls entities DOWN  (positive vy acceleration)
 *  - Anti-gravity pulls entities UP         (negative vy acceleration)
 *  - Entities bounce off canvas walls with energy loss (restitution)
 *  - Each entity carries colour + radius for the canvas renderer
 *
 * Module 10 additions:
 *  - EntitySnapshot   : serialisable subset of Entity (what we store in DB)
 *  - snapshotEntity() : Entity → EntitySnapshot (for getCurrentState())
 *  - restoreEntity()  : EntitySnapshot → Entity (for loading saved state)
 *
 * The renderer (SimulationCanvas) owns the RAF loop; this module only
 * performs the math for a single time step.
 */

// ─── Constants ─────────────────────────────────────────────────────────────────

export const GRAVITY_STRENGTH = 420;   // px / s²  (downward)
export const ANTI_GRAVITY_STR = 340;   // px / s²  (upward)
export const DRAG_COEFFICIENT = 0.985; // velocity multiplier per frame (~1.5% drag)
export const RESTITUTION      = 0.72;  // energy kept on wall bounce (0–1)
export const MAX_SPEED        = 800;   // px / s  — clamp to prevent tunnelling

// ─── Entity Interface ──────────────────────────────────────────────────────────

export interface Entity {
  /** Unique identifier — used as React key and for targeted mutations. */
  id: string;

  // ── Position ───────────────────────────────────────────────────────────────
  x: number;   // pixels from left edge
  y: number;   // pixels from top edge

  // ── Velocity ───────────────────────────────────────────────────────────────
  vx: number;  // horizontal velocity (px / s)
  vy: number;  // vertical velocity   (px / s), positive = downward

  // ── Physical properties ────────────────────────────────────────────────────
  mass:   number;  // arbitrary units — heavier objects accelerate more slowly
  radius: number;  // collision / render radius in pixels

  // ── Render properties ──────────────────────────────────────────────────────
  color:     string;  // CSS colour string for canvas fillStyle
  glowColor: string;  // CSS colour for the outer glow ring
  trail: Array<{ x: number; y: number }>; // last N positions for trail effect
}

// ─── Serialisable Snapshot (Module 10) ────────────────────────────────────────

/**
 * A lightweight, JSON-safe subset of Entity that is safe to store in MongoDB.
 *
 * Excluded from snapshots (derived on load):
 *  - id        : regenerated with a fresh counter to avoid collisions
 *  - glowColor : derived from color in restoreEntity()
 *  - trail     : always starts empty on load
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

// ─── Factory ───────────────────────────────────────────────────────────────────

const PALETTE: Array<[string, string]> = [
  ['#818cf8', '#6366f150'], // indigo
  ['#c084fc', '#a855f750'], // purple
  ['#38bdf8', '#0ea5e950'], // sky
  ['#34d399', '#10b98150'], // emerald
  ['#fb923c', '#f9731640'], // orange
  ['#f472b6', '#ec489940'], // pink
];

let _idCounter = 0;

/** Derives a glow colour from a hex entity colour by appending an alpha byte. */
function deriveGlowColor(color: string): string {
  // Palette colors are 7-char hex. Append '50' for ~31% opacity glow.
  return color.length === 7 ? `${color}50` : `${color.slice(0, 7)}50`;
}

/**
 * Spawns a single entity at a random horizontal position in the upper third
 * of the canvas, with a randomised initial velocity and visual style.
 *
 * @param canvasW - Current canvas width in pixels (for clamping spawn X).
 * @param canvasH - Current canvas height in pixels (for clamping spawn Y).
 */
export function spawnEntity(canvasW: number, canvasH: number): Entity {
  const [color, glowColor] = PALETTE[Math.floor(Math.random() * PALETTE.length)];
  const radius = 10 + Math.random() * 16;  // 10–26 px

  return {
    id: `entity-${++_idCounter}`,
    x:  radius + Math.random() * (canvasW - radius * 2),
    y:  canvasH * 0.1 + Math.random() * canvasH * 0.4, // upper 10–50%
    vx: (Math.random() - 0.5) * 220,   // ±110 px/s horizontal drift
    vy: (Math.random() - 0.5) * 100,   // small initial vertical nudge
    mass:   0.8 + Math.random() * 0.6, // 0.8–1.4
    radius,
    color,
    glowColor,
    trail: [],
  };
}

// ─── Snapshot ↔ Entity  (Module 10) ───────────────────────────────────────────

/**
 * Extracts a serialisable snapshot from a live Entity.
 * Call this for every entity when building the getCurrentState() payload.
 */
export function snapshotEntity(e: Entity): EntitySnapshot {
  return {
    x:      e.x,
    y:      e.y,
    vx:     e.vx,
    vy:     e.vy,
    radius: e.radius,
    mass:   e.mass,
    color:  e.color,
  };
}

/**
 * Reconstructs a live Entity from a stored EntitySnapshot.
 * Assigns a fresh unique id and derives glowColor + empty trail.
 *
 * @param snap - The EntitySnapshot loaded from MongoDB.
 */
export function restoreEntity(snap: EntitySnapshot): Entity {
  return {
    id:        `entity-${++_idCounter}`,
    x:         snap.x,
    y:         snap.y,
    vx:        snap.vx,
    vy:        snap.vy,
    radius:    snap.radius,
    mass:      snap.mass,
    color:     snap.color,
    glowColor: deriveGlowColor(snap.color),
    trail:     [],
  };
}

// ─── Physics Step ──────────────────────────────────────────────────────────────

/**
 * Advances the simulation by one time step (`dt` seconds).
 *
 * Mutates entities IN PLACE for performance (avoids allocating a new array
 * every frame at 60 fps). The canvas renderer re-reads the same objects.
 *
 * @param entities    - Array of active entities (mutated in place).
 * @param dt          - Delta time in seconds (typically ~0.016 at 60 fps).
 * @param canvasW     - Canvas width — used for wall collision.
 * @param canvasH     - Canvas height — used for floor/ceiling collision.
 * @param antiGravity - When true, gravity direction is reversed (upward).
 */
export function updatePhysics(
  entities: Entity[],
  dt: number,
  canvasW: number,
  canvasH: number,
  antiGravity: boolean,
): void {
  // Clamp dt to avoid huge jumps if the tab was backgrounded
  const safeDt = Math.min(dt, 0.05);

  const gravAccel = antiGravity
    ? -ANTI_GRAVITY_STR // anti-gravity → upward force
    :  GRAVITY_STRENGTH; // normal gravity → downward force

  for (const e of entities) {
    // ── 1. Record trail ────────────────────────────────────────────────────────
    e.trail.push({ x: e.x, y: e.y });
    if (e.trail.length > 12) e.trail.shift(); // keep last 12 positions

    // ── 2. Apply gravity ───────────────────────────────────────────────────────
    e.vy += gravAccel * safeDt / e.mass;

    // ── 3. Apply drag ──────────────────────────────────────────────────────────
    e.vx *= DRAG_COEFFICIENT;
    e.vy *= DRAG_COEFFICIENT;

    // ── 4. Clamp speed ─────────────────────────────────────────────────────────
    const speed = Math.hypot(e.vx, e.vy);
    if (speed > MAX_SPEED) {
      e.vx = (e.vx / speed) * MAX_SPEED;
      e.vy = (e.vy / speed) * MAX_SPEED;
    }

    // ── 5. Integrate position ──────────────────────────────────────────────────
    e.x += e.vx * safeDt;
    e.y += e.vy * safeDt;

    // ── 6. Wall collisions (AABB) ──────────────────────────────────────────────
    // Left / right walls
    if (e.x - e.radius < 0) {
      e.x  = e.radius;
      e.vx = Math.abs(e.vx) * RESTITUTION;
    } else if (e.x + e.radius > canvasW) {
      e.x  = canvasW - e.radius;
      e.vx = -Math.abs(e.vx) * RESTITUTION;
    }

    // Floor / ceiling
    if (e.y - e.radius < 0) {
      e.y  = e.radius;
      e.vy = Math.abs(e.vy) * RESTITUTION;
    } else if (e.y + e.radius > canvasH) {
      e.y  = canvasH - e.radius;
      e.vy = -Math.abs(e.vy) * RESTITUTION;
    }
  }
}

// ─── Seed entities ─────────────────────────────────────────────────────────────

/**
 * Creates an initial population of entities for a fresh workspace.
 * Call this once when the canvas initialises with no saved state.
 */
export function createInitialEntities(
  canvasW: number,
  canvasH: number,
  count = 5,
): Entity[] {
  return Array.from({ length: count }, () => spawnEntity(canvasW, canvasH));
}

/**
 * Restores entities from a saved EntitySnapshot array.
 * Call this when the workspace page loads a project with existing simulationState.
 */
export function restoreEntities(snapshots: EntitySnapshot[]): Entity[] {
  return snapshots.map(restoreEntity);
}
