/** Small drawing helpers shared by the minigames (close-up model units, y up). */

export const FONT = "'Gaegu', 'Comic Sans MS', cursive";

/** A rectangle centred on (cx, cy). */
export function rect(cx: number, cy: number, w: number, h: number): Path2D {
  const p = new Path2D();
  p.rect(cx - w / 2, cy - h / 2, w, h);
  return p;
}

/** Draws an image (y down) centred at (x, y), `w` by `h` model units, the right way up. */
export function place(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  x: number,
  y: number,
  w: number,
  h = w,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, -1);
  ctx.drawImage(image, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** An ellipse outline (a ripple ring), `width` in canvas pixels at 360 px per unit. */
export function ring(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  width: number,
): void {
  if (rx <= 0 || ry <= 0) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width / 360;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Handwritten text at (x, y), the right way up. */
export function write(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color = '#241d2c',
  align: CanvasTextAlign = 'center',
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, -1);
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** A wonky blob's outline: the path, and points sampled along it (for moss and such). */
export interface WonkyShape {
  path: Path2D;
  edge: [number, number][];
}

/**
 * A wonky blob: a lumpy, uneven outline round (x, y), never a clean oval. Some lumps
 * bulge, some sides go flat, and the whole thing is turned (up to `tilt` radians).
 */
export function wonkyShape(
  x: number,
  y: number,
  rx: number,
  ry: number,
  rand: () => number,
  /** How far it may be turned, in radians (π: any way; small: lying flat). */
  tilt = Math.PI,
): WonkyShape {
  const n = 7 + Math.floor(rand() * 4);
  const turn = (rand() - 0.5) * tilt;
  const pts: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + (rand() - 0.5) * 0.5;
    const r = 0.72 + rand() * 0.5;
    const px = Math.cos(a) * rx * r;
    const py = Math.sin(a) * ry * r;
    pts.push([
      x + px * Math.cos(turn) - py * Math.sin(turn),
      y + px * Math.sin(turn) + py * Math.cos(turn),
    ]);
  }
  // Smooth through the midpoints, so the lumps are soft, not spiky.
  const path = new Path2D();
  const edge: [number, number][] = [];
  const mid = (i: number): [number, number] => {
    const a = pts[i % n] ?? [x, y];
    const b = pts[(i + 1) % n] ?? [x, y];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  let [sx, sy] = mid(0);
  path.moveTo(sx, sy);
  for (let i = 1; i <= n; i++) {
    const [cx, cy] = pts[i % n] ?? [x, y];
    const [mx, my] = mid(i);
    path.quadraticCurveTo(cx, cy, mx, my);
    for (let k = 0; k < 6; k++) {
      const t = k / 6;
      const u = 1 - t;
      edge.push([
        u * u * sx + 2 * u * t * cx + t * t * mx,
        u * u * sy + 2 * u * t * cy + t * t * my,
      ]);
    }
    [sx, sy] = [mx, my];
  }
  path.closePath();
  return { path, edge };
}

/** Just the path of a wonky blob (see `wonkyShape`). */
export function wonky(
  x: number,
  y: number,
  rx: number,
  ry: number,
  rand: () => number,
  tilt = Math.PI,
): Path2D {
  return wonkyShape(x, y, rx, ry, rand, tilt).path;
}

/**
 * Moss growing over the top of a shape (y up): it follows the shape's own outline across
 * the top, so it sits right on it, and its lower edge is soft and lumpy, with the odd
 * strand hanging down. `cover` is how far down it reaches, as a fraction of the height.
 */
export function mossCap(
  edge: readonly [number, number][],
  cover: number,
  rand: () => number,
): Path2D {
  const ys = edge.map(([, y]) => y);
  const top = Math.max(...ys);
  const bottom = Math.min(...ys);
  const cut = top - (top - bottom) * cover;
  // The outline above the cut, walked from its right end to its left.
  const above = edge.filter(([, y]) => y >= cut).sort((a, b) => b[0] - a[0]);
  const path = new Path2D();
  const first = above[0];
  const last = above[above.length - 1];
  if (!first || !last || above.length < 3) return path;
  // Order the arc by angle round its centre so it doesn't zig-zag.
  const cx = edge.reduce((s, [x]) => s + x, 0) / edge.length;
  const cy = (top + bottom) / 2;
  above.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  const [x0, y0] = above[0] ?? first;
  path.moveTo(x0, y0);
  for (const [x, y] of above) path.lineTo(x, y);
  // Back along the underside: lumpy, dipping into little hanging drips.
  const [xl] = above[above.length - 1] ?? last;
  const span = x0 - xl;
  const steps = 10;
  for (let k = 0; k <= steps; k++) {
    const x = xl + (span * k) / steps;
    const dip =
      rand() < 0.25 ? (top - bottom) * (0.08 + rand() * 0.1) : rand() * (top - bottom) * 0.04;
    path.lineTo(x, cut - dip);
  }
  path.closePath();
  return path;
}
