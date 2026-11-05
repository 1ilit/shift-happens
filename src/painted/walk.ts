import { nearestOnPath, PATH_HALF_WIDTH } from '../art/scenes/vent';

/** A point in painting pixels (x right, y down), the space the walk code works in. */
export type Px = [number, number];

/** True if a point is on the painted sand. */
export function isWalkable([x, y]: Px): boolean {
  const [px, py] = nearestOnPath(x, y);
  return Math.hypot(x - px, y - py) <= PATH_HALF_WIDTH;
}

/** The closest walkable point: clicks off the sand still send you as near as you can get. */
export function clampToWalkable(p: Px): Px {
  if (isWalkable(p)) return p;
  const [px, py] = nearestOnPath(p[0], p[1]);
  const dx = p[0] - px;
  const dy = p[1] - py;
  const len = Math.hypot(dx, dy) || 1;
  const r = PATH_HALF_WIDTH * 0.97;
  return [px + (dx / len) * r, py + (dy / len) * r];
}

/**
 * Moves from `from` toward `to` by at most `step`, staying on the sand. If the straight
 * line would leave it, the point slides back onto the nearest walkable spot.
 */
export function stepToward(from: Px, to: Px, step: number): { pos: Px; arrived: boolean } {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  if (len <= step) return { pos: clampToWalkable(to), arrived: true };
  const next: Px = [from[0] + (dx / len) * step, from[1] + (dy / len) * step];
  return { pos: clampToWalkable(next), arrived: false };
}
