import { seeded } from './rng';

/**
 * Stroke-based painting: repaints a flat "layout" image with brush dabs, coarse to fine.
 * Each layer blurs the layout, then places strokes where the painting still differs
 * from it. Strokes take their colour from the layout and curve along its contours,
 * so shapes read as painted with a loaded brush.
 */

export interface BrushLayer {
  /** Brush radius in pixels. */
  radius: number;
  /** Only paint where the colour error is above this (0..255 per channel, summed). */
  threshold: number;
  /** Max stroke length in steps of `radius`. */
  maxSteps: number;
}

export interface PaintOptions {
  layers: readonly BrushLayer[];
  /** Random hue/value wobble per stroke, 0..1. */
  jitter: number;
  seed: number;
}

export const DEFAULT_PAINT: PaintOptions = {
  layers: [
    { radius: 28, threshold: 0, maxSteps: 6 },
    { radius: 14, threshold: 40, maxSteps: 7 },
    { radius: 7, threshold: 50, maxSteps: 8 },
    { radius: 3.5, threshold: 70, maxSteps: 6 },
  ],
  jitter: 0.11,
  seed: 3,
};

function blurred(source: HTMLCanvasElement, radius: number): ImageData {
  const c = document.createElement('canvas');
  c.width = source.width;
  c.height = source.height;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.filter = `blur(${Math.max(1, radius * 0.6)}px)`;
  ctx.drawImage(source, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

const lum = (d: Uint8ClampedArray, i: number): number =>
  0.299 * (d[i] ?? 0) + 0.587 * (d[i + 1] ?? 0) + 0.114 * (d[i + 2] ?? 0);

/** Paints `layout` into a new canvas of the same size. */
export function paint(
  layout: HTMLCanvasElement,
  options: PaintOptions = DEFAULT_PAINT,
): HTMLCanvasElement {
  const { width: w, height: h } = layout;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas unavailable');
  const rand = seeded(options.seed);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const layer of options.layers) {
    const ref = blurred(layout, layer.radius).data;
    const current = ctx.getImageData(0, 0, w, h).data;
    const first = layer === options.layers[0];
    const step = Math.max(2, Math.round(layer.radius));
    const strokes: [number, number][] = [];
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const cx = Math.min(w - 1, Math.round(x + rand() * step));
        const cy = Math.min(h - 1, Math.round(y + rand() * step));
        const i = (cy * w + cx) * 4;
        const err =
          Math.abs((ref[i] ?? 0) - (current[i] ?? 0)) +
          Math.abs((ref[i + 1] ?? 0) - (current[i + 1] ?? 0)) +
          Math.abs((ref[i + 2] ?? 0) - (current[i + 2] ?? 0));
        if (first || err > layer.threshold) strokes.push([cx, cy]);
      }
    }
    // Random order hides the grid.
    for (let i = strokes.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const a = strokes[i];
      const b = strokes[j];
      if (a && b) {
        strokes[i] = b;
        strokes[j] = a;
      }
    }
    for (const [sx, sy] of strokes) drawStroke(ctx, ref, w, h, sx, sy, layer, options.jitter, rand);
  }
  return out;
}

function drawStroke(
  ctx: CanvasRenderingContext2D,
  ref: Uint8ClampedArray,
  w: number,
  h: number,
  x0: number,
  y0: number,
  layer: BrushLayer,
  jitter: number,
  rand: () => number,
): void {
  const i0 = (y0 * w + x0) * 4;
  const r = ref[i0] ?? 0;
  const g = ref[i0 + 1] ?? 0;
  const b = ref[i0 + 2] ?? 0;
  const points: [number, number][] = [[x0, y0]];
  let x = x0;
  let y = y0;
  let lastDx = 0;
  let lastDy = 0;
  for (let s = 0; s < layer.maxSteps; s++) {
    const xi = Math.max(1, Math.min(w - 2, Math.round(x)));
    const yi = Math.max(1, Math.min(h - 2, Math.round(y)));
    const i = (yi * w + xi) * 4;
    // Stop when the colour under the brush changes too much.
    const diff =
      Math.abs((ref[i] ?? 0) - r) +
      Math.abs((ref[i + 1] ?? 0) - g) +
      Math.abs((ref[i + 2] ?? 0) - b);
    if (s > 1 && diff > 60) break;
    const gx = lum(ref, i + 4) - lum(ref, i - 4);
    const gy = lum(ref, i + w * 4) - lum(ref, i - w * 4);
    if (Math.hypot(gx, gy) < 1) {
      // Flat areas: short horizontal-ish dabs, like the sandy ground in the reference.
      if (s === 0) {
        lastDx = 1;
        lastDy = (rand() - 0.5) * 0.4;
      }
    } else {
      // Follow the contour: perpendicular to the gradient, keeping direction steady.
      let dx = -gy;
      let dy = gx;
      if (dx * lastDx + dy * lastDy < 0) {
        dx = -dx;
        dy = -dy;
      }
      const len = Math.hypot(dx, dy);
      lastDx = dx / len;
      lastDy = dy / len;
    }
    x += lastDx * layer.radius;
    y += lastDy * layer.radius;
    if (x < 0 || y < 0 || x >= w || y >= h) break;
    points.push([x, y]);
  }

  const v = 1 + (rand() - 0.5) * jitter * 2;
  const shift = (rand() - 0.5) * jitter * 60;
  ctx.strokeStyle = `rgb(${clamp(r * v + shift)}, ${clamp(g * v)}, ${clamp(b * v - shift)})`;
  ctx.lineWidth = layer.radius * (1.4 + rand() * 0.5);
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  const [p0] = points;
  if (!p0) return;
  ctx.moveTo(p0[0], p0[1]);
  if (points.length === 1) ctx.lineTo(p0[0] + layer.radius * 0.6, p0[1] + 0.5);
  for (const [px, py] of points.slice(1)) ctx.lineTo(px, py);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

const clamp = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));
