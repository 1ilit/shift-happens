import { CanvasTexture, SRGBColorSpace } from 'three';
import { pencilDraw } from '../../art/pencil';

/**
 * Flat pieces of a character (eyes, blush, antenna, glasses...) drawn on small canvases
 * by the same pencil renderer as the background, so they get the same strokes and
 * graphite lines. Each piece is a drawing function, so it can become a texture on a 3D
 * character or be drawn straight into a portrait.
 */

/** Drawing resolution: canvas pixels per model unit, close to a character's on-screen size. */
export const DECAL_PX = 140;

/** Matches the background's outline colour. */
const GRAPHITE = '#241d2c';
const OUTLINE_WIDTH = 3.2;

export interface DecalPen {
  /** Fill a shape as its own coloured region, optionally outlining it in graphite. */
  solid(path: Path2D, color: string, outline?: boolean): void;
  /** A graphite line along a path, with no fill. */
  line(path: Path2D, width?: number): void;
  /** Draws with the origin moved to (x, y), and optionally rotated. */
  at(x: number, y: number, draw: () => void, rotation?: number): void;
}

/** A drawing in model units, centred on (0, 0), y up. */
export type Drawing = (pen: DecalPen) => void;

/** Draws a square `size` model units wide, centred on (0, 0), and pencils it. */
export function decalCanvas(
  size: number,
  draw: Drawing,
  opacity: 'shapes' | 'strokes' = 'shapes',
  pxPerUnit = DECAL_PX,
): HTMLCanvasElement {
  const px = Math.ceil(size * pxPerUnit);
  const layer = (): CanvasRenderingContext2D => {
    const c = document.createElement('canvas');
    c.width = px;
    c.height = px;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    ctx.translate(px / 2, px / 2);
    ctx.scale(pxPerUnit, -pxPerUnit);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    return ctx;
  };
  const fill = layer();
  const lines = layer();
  const regions = layer();
  const all = [fill, lines, regions];
  let nextId = 1;
  const outline = (path: Path2D, width: number): void => {
    lines.strokeStyle = GRAPHITE;
    lines.lineWidth = width / pxPerUnit;
    lines.stroke(path);
  };
  const pen: DecalPen = {
    solid(path, color, withOutline = true) {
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
      if (withOutline) outline(path, OUTLINE_WIDTH);
    },
    line(path, width = OUTLINE_WIDTH) {
      outline(path, width);
    },
    at(x, y, draw, rotation = 0) {
      for (const ctx of all) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotation);
      }
      draw();
      for (const ctx of all) ctx.restore();
    },
  };
  draw(pen);
  return pencilDraw(
    { fill: fill.canvas, lines: lines.canvas, regions: regions.canvas },
    { opacity, seed: 31 },
  );
}

/** A decal as a texture for a 3D character. */
export function decalTexture(
  size: number,
  draw: Drawing,
  opacity: 'shapes' | 'strokes' = 'shapes',
): CanvasTexture {
  const texture = new CanvasTexture(decalCanvas(size, draw, opacity));
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function circle(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  p.arc(x, y, r, 0, Math.PI * 2);
  return p;
}

export function ellipse(x: number, y: number, rx: number, ry: number, rotation = 0): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  return p;
}

function roundRect(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
}

// ---- Eyes ----

/** The big eye's radius in model units. */
export const CYCLOPS_RADIUS = 0.165;

/** The player's one big black eye in a closed coloured rim, outlined all the way round. */
export function cyclopsEye(rim: string, black: string): Drawing {
  return (pen) => {
    pen.solid(circle(0, 0, CYCLOPS_RADIUS), rim);
    pen.solid(circle(0, 0, CYCLOPS_RADIUS * 0.8), black);
  };
}

/** A small bead eye: just a black dot. */
export function beadEye(black: string, radius: number): Drawing {
  return (pen) => pen.solid(circle(0, 0, radius), black);
}

/** An eye's glint: left as bare paper, like a highlight an artist leaves undrawn. */
export function glint(radius = 0.032): Drawing {
  return (pen) => pen.solid(circle(0, 0, radius), '#f6f3ea', false);
}

// ---- Face and accessories ----

/** A soft blush: a pink crayon oval with no outline, thinning toward its edge. */
export function blush(color: string): Drawing {
  return (pen) => pen.solid(ellipse(0, 0, 0.1, 0.05), color, false);
}

/**
 * The antenna, standing up from (0, -0.19): a slightly curvy stalk and a ring on top,
 * in the body's colour with the same graphite outline.
 */
export function antenna(body: string, ring: string): Drawing {
  return (pen) => {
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
  };
}

/** Round reading glasses: two thin rims and a bridge, lenses with a faint glare. */
export function glasses(spacing: number, radius: number): Drawing {
  return (pen) => {
    for (const side of [-1, 1]) {
      const x = side * spacing;
      pen.line(circle(x, 0, radius), 3.4);
      pen.solid(
        ellipse(x - radius * 0.35, radius * 0.4, radius * 0.28, radius * 0.12, 0.5),
        '#ffffff',
        false,
      );
    }
    const bridge = new Path2D();
    bridge.moveTo(-spacing + radius, 0.01);
    bridge.quadraticCurveTo(0, 0.04, spacing - radius, 0.01);
    pen.line(bridge, 3);
  };
}

/** A small, very professional tie. */
export function tie(color: string): Drawing {
  return (pen) => {
    const knot = new Path2D();
    knot.moveTo(-0.04, 0.04);
    knot.lineTo(0.04, 0.04);
    knot.lineTo(0.026, -0.016);
    knot.lineTo(-0.026, -0.016);
    knot.closePath();
    pen.solid(knot, color);
    const blade = new Path2D();
    blade.moveTo(-0.022, -0.016);
    blade.lineTo(0.022, -0.016);
    blade.lineTo(0.05, -0.17);
    blade.lineTo(0, -0.22);
    blade.lineTo(-0.05, -0.17);
    blade.closePath();
    pen.solid(blade, color);
  };
}

/** A clipboard with a sheet of paper, a metal clip and a few scribbled lines. */
export function clipboard(): Drawing {
  return (pen) => {
    pen.solid(roundRect(-0.11, -0.15, 0.22, 0.3, 0.02), '#a8794e');
    pen.solid(roundRect(-0.09, -0.13, 0.18, 0.24, 0.008), '#f3eee2');
    for (let k = 0; k < 4; k++) {
      const y = 0.06 - k * 0.045;
      const l = new Path2D();
      l.moveTo(-0.065, y);
      l.lineTo(0.065 - (k % 2) * 0.03, y);
      pen.line(l, 1.6);
    }
    pen.solid(roundRect(-0.045, 0.12, 0.09, 0.05, 0.012), '#b8bcc4');
  };
}
