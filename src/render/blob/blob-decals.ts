import { CanvasTexture, SRGBColorSpace } from 'three';
import { pencilDraw } from '../../art/pencil';

/**
 * Flat pieces of the blob (eye, blush, antenna) drawn on small canvases by the same
 * pencil renderer as the background, so they get the same hatching and graphite lines.
 */

/** Drawing resolution: canvas pixels per model unit, close to the blob's on-screen size. */
export const DECAL_PX = 140;

/** Matches the background's outline colour. */
const GRAPHITE = '#241d2c';
const OUTLINE_WIDTH = 3.2;

interface DecalPen {
  ctx: CanvasRenderingContext2D;
  /** Fill a shape as its own hatched region, optionally outlining it in graphite. */
  solid(path: Path2D, color: string, outline?: boolean): void;
}

/** Draws a decal `size` model units square, centred on (0, 0), y up, and pencils it. */
function makeDecal(
  size: number,
  draw: (pen: DecalPen) => void,
  opacity: 'shapes' | 'strokes' = 'shapes',
): CanvasTexture {
  const px = Math.ceil(size * DECAL_PX);
  const layer = (): CanvasRenderingContext2D => {
    const c = document.createElement('canvas');
    c.width = px;
    c.height = px;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    // Model units, centred, y up.
    ctx.translate(px / 2, px / 2);
    ctx.scale(DECAL_PX, -DECAL_PX);
    return ctx;
  };
  const fill = layer();
  const lines = layer();
  const regions = layer();
  let nextId = 1;
  const pen: DecalPen = {
    ctx: fill,
    solid(path, color, outline = true) {
      fill.fillStyle = color;
      fill.fill(path);
      // Anything drawn over earlier lines hides them, like on the background.
      lines.save();
      lines.globalCompositeOperation = 'destination-out';
      lines.fill(path);
      lines.restore();
      const id = nextId++;
      regions.fillStyle = `rgb(${id & 255}, ${(id >> 8) & 255}, 255)`;
      regions.fill(path);
      if (outline) {
        lines.strokeStyle = GRAPHITE;
        lines.lineJoin = 'round';
        lines.lineWidth = OUTLINE_WIDTH / DECAL_PX;
        lines.stroke(path);
      }
    },
  };
  draw(pen);
  const canvas = pencilDraw(
    { fill: fill.canvas, lines: lines.canvas, regions: regions.canvas },
    { opacity, seed: 31 },
  );
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function circle(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  p.arc(x, y, r, 0, Math.PI * 2);
  return p;
}

function ellipse(x: number, y: number, rx: number, ry: number): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  return p;
}

export interface EyeColors {
  rim: string;
  black: string;
}

/** Eye size in model units (the decal is a square this wide). */
export const EYE_DECAL_SIZE = 0.4;
export const EYE_RADIUS = 0.165;

/** The big black eye in its blue rim: one closed ring, outlined all the way round. */
export function eyeDecal(colors: EyeColors): CanvasTexture {
  return makeDecal(EYE_DECAL_SIZE, (pen) => {
    pen.solid(circle(0, 0, EYE_RADIUS), colors.rim);
    pen.solid(circle(0, 0, EYE_RADIUS * 0.8), colors.black);
  });
}

/** The eye's glint: left as bare paper, like a highlight an artist leaves undrawn. */
export function glintDecal(): CanvasTexture {
  return makeDecal(0.1, (pen) => {
    pen.solid(circle(0, 0, 0.032), '#f6f3ea', false);
  });
}

export const BLUSH_DECAL_SIZE = 0.3;

/** A soft blush: a pink crayon oval with no outline, thinning toward its edge. */
export function blushDecal(color: string): CanvasTexture {
  return makeDecal(BLUSH_DECAL_SIZE, (pen) => {
    pen.solid(ellipse(0, 0, 0.1, 0.05), color, false);
  });
}

export const ANTENNA_DECAL_SIZE = 0.4;

/**
 * The antenna, standing up from (0, -0.16): a slightly curvy stalk and a ring on top,
 * in the body's colour with the same graphite outline.
 */
export function antennaDecal(body: string, ring: string): CanvasTexture {
  return makeDecal(ANTENNA_DECAL_SIZE, (pen) => {
    const stalk = new Path2D();
    stalk.moveTo(-0.022, -0.19);
    stalk.quadraticCurveTo(-0.03, -0.04, -0.012, 0.06);
    stalk.lineTo(0.012, 0.06);
    stalk.quadraticCurveTo(0.004, -0.04, 0.022, -0.19);
    stalk.closePath();
    pen.solid(stalk, body);
    const ringPath = new Path2D();
    ringPath.moveTo(0.062, 0.11);
    ringPath.arc(0, 0.11, 0.062, 0, Math.PI * 2);
    ringPath.moveTo(0.03, 0.11);
    ringPath.arc(0, 0.11, 0.03, 0, Math.PI * 2, true);
    pen.solid(ringPath, ring);
  });
}
