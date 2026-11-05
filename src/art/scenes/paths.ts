/**
 * Walkable lanes: the sandy paths a scene is drawn around and the blob walks on. Both the
 * drawing and the walking code use the same sampled polylines, so they always agree.
 */

/** A point in painting pixels (x right, y down). */
export type Vec = [number, number];

export interface Lane {
  /** Dense polyline along the lane's centre. */
  points: readonly Vec[];
  /** Half-width of the walkable sand, in painting pixels. */
  halfWidth: number;
}

/** Builds a lane from a few control points (smoothed through their midpoints). */
export function lane(control: readonly Vec[], halfWidth: number, steps = 16): Lane {
  return { points: samplePath(control, steps), halfWidth };
}

/** Quadratic curves through the midpoints of the control points, as a dense polyline. */
export function samplePath(control: readonly Vec[], steps: number): Vec[] {
  const out: Vec[] = [];
  const first = control[0];
  if (!first) return out;
  if (control.length === 2) {
    const last = control[1] ?? first;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      out.push([first[0] + (last[0] - first[0]) * t, first[1] + (last[1] - first[1]) * t]);
    }
    return out;
  }
  let start: Vec = first;
  for (let i = 1; i < control.length - 1; i++) {
    const p = control[i];
    const n = control[i + 1];
    if (!p || !n) continue;
    const end: Vec = i === control.length - 2 ? n : [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      out.push([
        u * u * start[0] + 2 * u * t * p[0] + t * t * end[0],
        u * u * start[1] + 2 * u * t * p[1] + t * t * end[1],
      ]);
    }
    start = end;
  }
  out.push(start);
  return out;
}

/** Closest point on one polyline. */
export function nearestOnPolyline(points: readonly Vec[], x: number, y: number): Vec {
  let best: Vec = points[0] ?? [0, 0];
  let bestD = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (!a || !b) continue;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = Math.max(
      0,
      Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)),
    );
    const p: Vec = [a[0] + dx * t, a[1] + dy * t];
    const d = Math.hypot(x - p[0], y - p[1]);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * The lane a point is "most inside": the nearest centreline point, and how far the
 * point is past that lane's edge (negative when it's on the sand).
 */
export function nearestLane(
  lanes: readonly Lane[],
  x: number,
  y: number,
): { point: Vec; lane: Lane; outside: number } {
  const first = lanes[0];
  if (!first) throw new Error('A scene needs at least one lane');
  let result = { point: [x, y] as Vec, lane: first, outside: Infinity };
  for (const l of lanes) {
    const point = nearestOnPolyline(l.points, x, y);
    const outside = Math.hypot(x - point[0], y - point[1]) - l.halfWidth;
    if (outside < result.outside) result = { point, lane: l, outside };
  }
  return result;
}

/** How far a point is from the nearest lane's edge (negative when on the sand). */
export function distanceOutsideLanes(lanes: readonly Lane[], x: number, y: number): number {
  return nearestLane(lanes, x, y).outside;
}
