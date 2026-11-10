import { regionId } from './regions';
import type { Layout } from './scenes/kit';

/** A standing object cut out of the finished drawing, ready to be layered with the player. */
export interface DepthSprite {
  canvas: HTMLCanvasElement;
  /** Top-left corner in painting pixels. */
  x: number;
  y: number;
  /** Where the object meets the ground; it hides the player when this is below his feet. */
  baseY: number;
}

/** How far around an object's colour region to include, so its outline comes along. */
const OUTLINE_PAD = 4;

/**
 * Cuts each occluder out of the finished drawing using the layout's region map: every
 * pixel belonging to the object's regions, plus a few pixels around them for the
 * outline. The rest of each cut-out is transparent.
 */
export function cutDepthSprites(painting: HTMLCanvasElement, layout: Layout): DepthSprite[] {
  const { width: w, height: h } = painting;
  const paintCtx = painting.getContext('2d', { willReadFrequently: true });
  const regionCtx = layout.regions.getContext('2d', { willReadFrequently: true });
  if (!paintCtx || !regionCtx) throw new Error('2D canvas unavailable');
  const paint = paintCtx.getImageData(0, 0, w, h).data;
  const regions = regionCtx.getImageData(0, 0, w, h).data;

  // Which occluder (if any) each region id belongs to.
  const maxId = layout.occluders.reduce((m, o) => Math.max(m, o.idEnd), 1);
  const groupOfId = new Int32Array(maxId + 1).fill(-1);
  layout.occluders.forEach((o, g) => {
    for (let id = o.idStart; id < o.idEnd && id <= maxId; id++) groupOfId[id] = g;
  });

  // Every pixel's object id (0: none, or a blended edge that fails the check).
  const ids = new Int32Array(w * h);
  for (let p = 0; p < w * h; p++) {
    const k = p * 4;
    ids[p] = regionId(regions[k] ?? 0, regions[k + 1] ?? 0, regions[k + 2] ?? 0);
  }

  // Per-pixel occluder index, and each occluder's bounding box. A pixel only counts if
  // its four neighbours have the same id: real shapes are solid, while the stray blends
  // left along antialiased edges are thin lines, and would otherwise turn specks of the
  // drawing far away into part of some rock (drawn over the player).
  const groupAt = new Int32Array(w * h).fill(-1);
  const boxes = layout.occluders.map(() => ({ x0: w, y0: h, x1: -1, y1: -1 }));
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const id = ids[p] ?? 0;
      if (!id || id > maxId) continue;
      if (ids[p - 1] !== id || ids[p + 1] !== id || ids[p - w] !== id || ids[p + w] !== id)
        continue;
      const g = groupOfId[id] ?? -1;
      if (g < 0) continue;
      groupAt[p] = g;
      const box = boxes[g];
      if (!box) continue;
      box.x0 = Math.min(box.x0, x);
      box.y0 = Math.min(box.y0, y);
      box.x1 = Math.max(box.x1, x);
      box.y1 = Math.max(box.y1, y);
    }
  }

  const belongs = (x: number, y: number, g: number): boolean =>
    x >= 0 && y >= 0 && x < w && y < h && groupAt[y * w + x] === g;

  const sprites: DepthSprite[] = [];
  layout.occluders.forEach((occluder, g) => {
    const box = boxes[g];
    if (!box || box.x1 < 0) return;
    const x0 = Math.max(0, box.x0 - OUTLINE_PAD);
    const y0 = Math.max(0, box.y0 - OUTLINE_PAD);
    const x1 = Math.min(w - 1, box.x1 + OUTLINE_PAD);
    const y1 = Math.min(h - 1, box.y1 + OUTLINE_PAD);
    const sw = x1 - x0 + 1;
    const sh = y1 - y0 + 1;
    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const image = ctx.createImageData(sw, sh);
    const out = image.data;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const inside =
          belongs(x, y, g) ||
          belongs(x + OUTLINE_PAD, y, g) ||
          belongs(x - OUTLINE_PAD, y, g) ||
          belongs(x, y + OUTLINE_PAD, g) ||
          belongs(x, y - OUTLINE_PAD, g) ||
          belongs(x + 2, y + 2, g) ||
          belongs(x - 2, y - 2, g) ||
          belongs(x + 2, y - 2, g) ||
          belongs(x - 2, y + 2, g);
        if (!inside) continue;
        const src = (y * w + x) * 4;
        const dst = ((y - y0) * sw + (x - x0)) * 4;
        out[dst] = paint[src] ?? 0;
        out[dst + 1] = paint[src + 1] ?? 0;
        out[dst + 2] = paint[src + 2] ?? 0;
        out[dst + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    sprites.push({ canvas, x: x0, y: y0, baseY: occluder.baseY });
  });
  return sprites;
}
