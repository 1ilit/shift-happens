import type { Vec2 } from '../core/math';
import { Tile, type TileGrid } from '../world/tile-grid';

/** An axis-aligned box simulated against the tile grid. `pos` is the box centre. */
export interface Body {
  pos: Vec2;
  half: Vec2;
  vel: Vec2;
}

export interface TileCoord {
  tx: number;
  ty: number;
}

export type Axis = 'x' | 'y';

/** Decides whether a brittle tile shatters when hit at `impactSpeed` along `axis`. */
export type BreakRule = (impactSpeed: number, axis: Axis) => boolean;

export interface MoveResult {
  hitLeft: boolean;
  hitRight: boolean;
  hitFloor: boolean;
  hitCeiling: boolean;
  /** Speed along the axis at the moment of each collision (before it was zeroed). */
  impactX: number;
  impactY: number;
  broken: TileCoord[];
}

/** Largest distance moved before re-checking collisions, so fast bodies never tunnel. */
const MAX_SUBSTEP = 0.25;
/** Shrinks overlap ranges so touching edges don't count as overlapping. */
const EDGE = 1e-6;
/** Gap left after being pushed out of a tile, to avoid float re-overlap. */
const SKIN = 1e-5;

interface TileRange {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

function tileRange(pos: Vec2, half: Vec2): TileRange {
  return {
    x0: Math.floor(pos.x - half.x + EDGE),
    x1: Math.floor(pos.x + half.x - EDGE),
    y0: Math.floor(pos.y - half.y + EDGE),
    y1: Math.floor(pos.y + half.y - EDGE),
  };
}

/** True if a box at `pos` with `half` extents overlaps any blocking tile. */
export function overlapsBlocking(grid: TileGrid, pos: Vec2, half: Vec2): boolean {
  const r = tileRange(pos, half);
  for (let ty = r.y0; ty <= r.y1; ty++) {
    for (let tx = r.x0; tx <= r.x1; tx++) {
      if (grid.isBlocking(tx, ty)) return true;
    }
  }
  return false;
}

/** True if a blocking tile sits directly under the body. */
export function isGrounded(grid: TileGrid, body: Body): boolean {
  const probe = { x: body.pos.x, y: body.pos.y - body.half.y - 0.02 };
  return overlapsBlocking(grid, probe, { x: body.half.x - 0.01, y: 0.01 });
}

/** Fraction (0..1) of the body's area that overlaps fluid tiles. */
export function submersion(grid: TileGrid, body: Body): number {
  const { pos, half } = body;
  const r = tileRange(pos, half);
  let area = 0;
  for (let ty = r.y0; ty <= r.y1; ty++) {
    for (let tx = r.x0; tx <= r.x1; tx++) {
      if (grid.get(tx, ty) !== Tile.Fluid) continue;
      const w = Math.min(tx + 1, pos.x + half.x) - Math.max(tx, pos.x - half.x);
      const h = Math.min(ty + 1, pos.y + half.y) - Math.max(ty, pos.y - half.y);
      if (w > 0 && h > 0) area += w * h;
    }
  }
  return Math.min(1, area / (4 * half.x * half.y));
}

function emptyResult(): MoveResult {
  return {
    hitLeft: false,
    hitRight: false,
    hitFloor: false,
    hitCeiling: false,
    impactX: 0,
    impactY: 0,
    broken: [],
  };
}

/**
 * Moves the body by its velocity over `dt`, one axis at a time, resolving collisions
 * against the grid. Brittle tiles are removed from the grid when `breaks` allows it,
 * and the body keeps moving through them.
 */
export function moveAndCollide(
  grid: TileGrid,
  body: Body,
  dt: number,
  breaks?: BreakRule,
): MoveResult {
  const result = emptyResult();
  moveAxis(grid, body, 'x', body.vel.x * dt, result, breaks);
  moveAxis(grid, body, 'y', body.vel.y * dt, result, breaks);
  return result;
}

function moveAxis(
  grid: TileGrid,
  body: Body,
  axis: Axis,
  delta: number,
  result: MoveResult,
  breaks: BreakRule | undefined,
): void {
  if (delta === 0) return;
  const steps = Math.ceil(Math.abs(delta) / MAX_SUBSTEP);
  const stepDelta = delta / steps;
  const dir = Math.sign(delta);

  for (let i = 0; i < steps; i++) {
    body.pos[axis] += stepDelta;
    const r = tileRange(body.pos, body.half);
    // The nearest blocking tile edge in the direction of travel.
    let limit = dir > 0 ? Infinity : -Infinity;

    for (let ty = r.y0; ty <= r.y1; ty++) {
      for (let tx = r.x0; tx <= r.x1; tx++) {
        const tile = grid.get(tx, ty);
        if (tile !== Tile.Solid && tile !== Tile.Brittle) continue;
        const impact = Math.abs(body.vel[axis]);
        if (tile === Tile.Brittle && breaks?.(impact, axis)) {
          grid.set(tx, ty, Tile.Empty);
          result.broken.push({ tx, ty });
          continue;
        }
        const edge = axis === 'x' ? tx : ty;
        limit = dir > 0 ? Math.min(limit, edge) : Math.max(limit, edge + 1);
      }
    }

    if (Number.isFinite(limit)) {
      body.pos[axis] = dir > 0 ? limit - body.half[axis] - SKIN : limit + body.half[axis] + SKIN;
      recordHit(result, axis, dir, body.vel[axis]);
      body.vel[axis] = 0;
      return;
    }
  }
}

function recordHit(result: MoveResult, axis: Axis, dir: number, speed: number): void {
  if (axis === 'x') {
    result.impactX = Math.abs(speed);
    if (dir > 0) result.hitRight = true;
    else result.hitLeft = true;
  } else {
    result.impactY = Math.abs(speed);
    if (dir > 0) result.hitCeiling = true;
    else result.hitFloor = true;
  }
}
