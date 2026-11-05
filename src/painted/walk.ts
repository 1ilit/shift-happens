import { nearestLane, type Lane } from '../art/scenes/paths';

/** A point in painting pixels (x right, y down), the space the walk code works in. */
export type Px = [number, number];

/** True if a point is on the painted sand. */
export function isWalkable(lanes: readonly Lane[], [x, y]: Px): boolean {
  return nearestLane(lanes, x, y).outside <= 0;
}

/** The closest walkable point: clicks off the sand still send you as near as you can get. */
export function clampToWalkable(lanes: readonly Lane[], p: Px): Px {
  const { point, lane, outside } = nearestLane(lanes, p[0], p[1]);
  if (outside <= 0) return p;
  const dx = p[0] - point[0];
  const dy = p[1] - point[1];
  const len = Math.hypot(dx, dy) || 1;
  const r = lane.halfWidth * 0.97;
  return [point[0] + (dx / len) * r, point[1] + (dy / len) * r];
}

/**
 * Moves from `from` toward `to` by at most `step`, staying on the sand. If the straight
 * line would leave it, the point slides back onto the nearest walkable spot.
 */
export function stepToward(
  lanes: readonly Lane[],
  from: Px,
  to: Px,
  step: number,
): { pos: Px; arrived: boolean } {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  if (len <= step) return { pos: clampToWalkable(lanes, to), arrived: true };
  const next: Px = [from[0] + (dx / len) * step, from[1] + (dy / len) * step];
  return { pos: clampToWalkable(lanes, next), arrived: false };
}

/**
 * Waypoints from one point to another over the sand. On the same lane it's a straight
 * walk; onto another lane (a branch), it follows the lane's centre to where the two
 * meet, then the other lane's centre, so it never cuts across a bend.
 */
export function route(lanes: readonly Lane[], from: Px, to: Px): Px[] {
  const a = nearestLane(lanes, from[0], from[1]).lane;
  const b = nearestLane(lanes, to[0], to[1]).lane;
  if (a === b) return [to];
  const j = junction(a, b);
  return [
    ...alongLane(a, nearestIndex(a, from), j.ia),
    j.point,
    ...alongLane(b, j.ib, nearestIndex(b, to)),
    to,
  ];
}

/** Every few centreline points from index `i0` toward `i1` (not including `i0`). */
function alongLane(lane: Lane, i0: number, i1: number): Px[] {
  const out: Px[] = [];
  const dir = Math.sign(i1 - i0);
  for (let i = i0 + dir * 6; dir !== 0 && (i1 - i) * dir > 0; i += dir * 6) {
    const p = lane.points[i];
    if (p) out.push([p[0], p[1]]);
  }
  return out;
}

function nearestIndex(lane: Lane, [x, y]: Px): number {
  let best = 0;
  let bestD = Infinity;
  lane.points.forEach(([px, py], i) => {
    const d = Math.hypot(px - x, py - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

interface Junction {
  point: Px;
  /** Indices of the meeting points on each lane. */
  ia: number;
  ib: number;
}

const junctions = new Map<Lane, Map<Lane, Junction>>();

/** Where two lanes meet: the closest pair of points on their centrelines (cached). */
function junction(a: Lane, b: Lane): Junction {
  let byB = junctions.get(a);
  if (!byB) {
    byB = new Map();
    junctions.set(a, byB);
  }
  const cached = byB.get(b);
  if (cached) return cached;
  let best: Junction = { point: [0, 0], ia: 0, ib: 0 };
  let bestD = Infinity;
  a.points.forEach((p, ia) => {
    b.points.forEach((q, ib) => {
      const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < bestD) {
        bestD = d;
        best = { point: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ia, ib };
      }
    });
  });
  byB.set(b, best);
  return best;
}
