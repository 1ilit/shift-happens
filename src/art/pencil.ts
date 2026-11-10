import { regionId } from './regions';
import type { Layout } from './scenes/kit';

/**
 * Coloured-pencil (crayon) rendering, like a drawing where the artist outlines every shape
 * firmly and then fills it in with lighter, grainy strokes. Each object is coloured on
 * its own, with its own stroke direction. Darker colours are "pressed harder" so they stay
 * rich; lighter ones let more paper sparkle through. The outline layer goes on top as graphite.
 */

export interface PencilOptions {
  /** Paper colour showing through the grain. */
  paper: [number, number, number];
  /** Main stroke angle, in radians. */
  strokeAngle: number;
  seed: number;
  /**
   * What stays opaque: the whole canvas (a full painting), the filled shapes (a piece
   * drawn onto something else, like the blob's eye), or only the crayon strokes, with the
   * gaps between them see-through (a light touch of colour, like the blob's blush).
   */
  opacity: 'canvas' | 'shapes' | 'strokes';
}

export const DEFAULT_PENCIL: PencilOptions = {
  paper: [242, 237, 226],
  strokeAngle: -1.2,
  seed: 7,
  opacity: 'canvas',
};

/**
 * Crayon stroke layout, shared with the blob's shader so both are drawn by the same hand:
 * band width across a stroke, stroke lengths along it, and how much paper shows in gaps.
 */
export const STROKE = {
  band: 18,
  segMin: 70,
  segRange: 90,
  paperMix: 0.55,
} as const;

/** The parts of a layout the pencil needs. */
export type PencilSource = Pick<Layout, 'fill' | 'lines' | 'regions'>;

function pixels(canvas: HTMLCanvasElement): ImageData {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas unavailable');
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/** Integer lattice hash in 0..1. */
function hash2(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth value noise on a lattice. */
function valueNoise(u: number, v: number, seed: number): number {
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const fx = u - x0;
  const fy = v - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

/**
 * How firmly crayon covers this pixel in one layer of strokes (0..1+), and a tone
 * variation for the stroke it belongs to. Strokes are parallel bands of staggered
 * length; each is lighter and flakier toward its edges and ends, with fibrous grain.
 */
function crayonLayer(
  along: number,
  across: number,
  seed: number,
): { pressure: number; tone: number; grain: number } {
  const wavy = across + Math.sin(along * 0.012 + seed) * 2.5;
  const bandPos = wavy / STROKE.band;
  const band = Math.floor(bandPos);
  const f = bandPos - band;
  const len = STROKE.segMin + hash2(band, 0, seed) * STROKE.segRange;
  const segPos = (along + hash2(band, 1, seed) * len) / len;
  const seg = Math.floor(segPos);
  const t = segPos - seg;
  const strength = 0.88 + hash2(band, seg + 7, seed) * 0.16;
  const edge = 1 - Math.abs(2 * f - 1) ** 2.5;
  const ends = Math.min(1, t / 0.08) * Math.min(1, (1 - t) / 0.12);
  // Fibrous grain: streaks along the stroke plus fine speckle.
  const grain =
    valueNoise(along / 8, across / 1.6, seed + 3) * 0.6 +
    hash2(Math.floor(along / 1.5), Math.floor(across / 1.2), seed + 5) * 0.4;
  return {
    pressure: strength * (0.4 + 0.6 * edge) * (0.65 + 0.35 * ends),
    tone: (hash2(band, seg + 13, seed) - 0.5) * 0.22,
    grain,
  };
}

export function pencilDraw(
  layout: PencilSource,
  overrides: Partial<PencilOptions> = {},
): HTMLCanvasElement {
  const options = { ...DEFAULT_PENCIL, ...overrides };
  const { width: w, height: h } = layout.fill;
  const fill = pixels(layout.fill).data;
  const lines = pixels(layout.lines).data;
  const regions = pixels(layout.regions).data;
  const regionAt = (x: number, y: number): number => {
    const k = (Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 4;
    return regionId(regions[k] ?? 0, regions[k + 1] ?? 0, regions[k + 2] ?? 0);
  };
  // Each object is coloured on its own: its own stroke angle, offset and rhythm.
  const strokeFor = new Map<number, { ca: number; sa: number; shift: number; seed: number }>();
  const styleOf = (id: number) => {
    let style = strokeFor.get(id);
    if (!style) {
      const angle = options.strokeAngle + (hash2(id, 1, options.seed) - 0.5) * 1.1;
      style = {
        ca: Math.cos(angle),
        sa: Math.sin(angle),
        shift: hash2(id, 2, options.seed) * 500,
        seed: options.seed + id * 17,
      };
      strokeFor.set(id, style);
    }
    return style;
  };
  const [pr, pg, pb] = options.paper;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const image = ctx.createImageData(w, h);
  const d = image.data;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const fa = options.opacity !== 'canvas' ? (fill[i + 3] ?? 0) / 255 : 1;
      const la = (lines[i + 3] ?? 0) / 255;
      if (fa === 0 && la === 0) continue;
      const r = fill[i] ?? 0;
      const g = fill[i + 1] ?? 0;
      const b = fill[i + 2] ?? 0;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const id = regionAt(x, y);
      const style = styleOf(id);
      const along = x * style.ca + y * style.sa + style.shift;
      const across = -x * style.sa + y * style.ca + style.shift;
      // Two overlapping layers of strokes, like going over an area twice.
      const l1 = crayonLayer(along, across, style.seed);
      const l2 = crayonLayer(along + 37, across + STROKE.band / 2, style.seed + 101);
      // Colour thins out just inside an object's border, where strokes stop short.
      const nearEdge =
        id !== 0 &&
        (regionAt(x + 4, y) !== id ||
          regionAt(x - 4, y) !== id ||
          regionAt(x, y + 4) !== id ||
          regionAt(x, y - 4) !== id);
      // Darker colours get pressed harder, so less paper shows through them.
      const base = (0.74 + (1 - lum) * 0.18) * (nearEdge ? 0.82 : 1);
      const c1 = base * l1.pressure - l1.grain;
      const c2 = base * l2.pressure - l2.grain;
      const best = c1 >= c2 ? l1 : l2;
      const cover = Math.max(c1, c2);
      const t = best.grain;
      let cr: number;
      let cg: number;
      let cb: number;
      let alpha = fa;
      if (cover > 0) {
        // Waxy pigment: thinner where it barely caught, heavier where pressed in.
        // Streaks of heavier and lighter wax along each stroke.
        const v = 0.74 + Math.min(1, cover * 2.5) * 0.38 + best.tone - (0.5 - t) * 0.14;
        cr = r * v;
        cg = g * v;
        cb = b * v;
      } else {
        // A fleck of paper, faintly tinted by pigment around it.
        const k = Math.min(1, -cover * 4);
        if (options.opacity === 'strokes') {
          // Let whatever this piece is drawn on show through the gaps instead.
          cr = r;
          cg = g;
          cb = b;
          alpha *= 1 - k;
        } else {
          cr = r + (pr - r) * k * STROKE.paperMix;
          cg = g + (pg - g) * k * STROKE.paperMix;
          cb = b + (pb - b) * k * STROKE.paperMix;
        }
      }

      // Outlines on top: graphite, a little grainy too.
      if (la > 0) {
        const a = la * (t > 0.82 ? 0.45 : 1);
        cr = cr * (1 - a) + (lines[i] ?? 0) * a;
        cg = cg * (1 - a) + (lines[i + 1] ?? 0) * a;
        cb = cb * (1 - a) + (lines[i + 2] ?? 0) * a;
        alpha = Math.max(alpha, a);
      }
      d[i] = cr;
      d[i + 1] = cg;
      d[i + 2] = cb;
      d[i + 3] = alpha * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return out;
}
