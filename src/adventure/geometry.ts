import type { Point, Rect } from './types';

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

export function inRect(p: Point, r: Rect): boolean {
  return p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1;
}

/** Even-odd ray casting test. */
export function inPolygon(p: Point, polygon: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    if (!a || !b) continue;
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/** True if a circle of `radius` at `p` overlaps the rectangle. */
export function circleHitsRect(p: Point, radius: number, r: Rect): boolean {
  const cx = Math.max(r.x0, Math.min(p.x, r.x1));
  const cz = Math.max(r.z0, Math.min(p.z, r.z1));
  return Math.hypot(p.x - cx, p.z - cz) < radius;
}
