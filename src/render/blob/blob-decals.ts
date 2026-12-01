import { regionColor } from '../../art/regions';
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
  /** Draws with the origin moved to (x, y), and optionally rotated and scaled (or [x, y] scaled). */
  at(
    x: number,
    y: number,
    draw: () => void,
    rotation?: number,
    scale?: number | readonly [number, number],
  ): void;
  /**
   * Hand-written graphite text, `size` model units tall, centred on (x, y), or starting
   * at x with `align: 'left'`.
   */
  /** Hand lettering; `fit` (model units) shrinks it until it's no wider than that. */
  text(
    text: string,
    x: number,
    y: number,
    size: number,
    align?: 'center' | 'left',
    fit?: number,
  ): void;
}

/** Handwriting for text on things (mugs, notes, signs). */
const HAND_FONT = "'Gaegu', 'Comic Sans MS', cursive";

/** A drawing in model units, centred on (0, 0), y up. */
export type Drawing = (pen: DecalPen) => void;

/**
 * Draws an area `size` model units across (a square, or [width, height]), centred on
 * (0, 0), and pencils it.
 */
export function decalCanvas(
  size: number | readonly [number, number],
  draw: Drawing,
  opacity: 'shapes' | 'strokes' = 'shapes',
  pxPerUnit = DECAL_PX,
): HTMLCanvasElement {
  const [sw, sh] = typeof size === 'number' ? [size, size] : size;
  const pw = Math.ceil(sw * pxPerUnit);
  const ph = Math.ceil(sh * pxPerUnit);
  const layer = (): CanvasRenderingContext2D => {
    const c = document.createElement('canvas');
    c.width = pw;
    c.height = ph;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    ctx.translate(pw / 2, ph / 2);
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
      regions.fillStyle = regionColor(id);
      regions.fill(path);
      if (withOutline) outline(path, OUTLINE_WIDTH);
    },
    line(path, width = OUTLINE_WIDTH) {
      outline(path, width);
    },
    at(x, y, draw, rotation = 0, scale = 1) {
      for (const ctx of all) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rotation);
        if (typeof scale === 'number') ctx.scale(scale, scale);
        else ctx.scale(scale[0], scale[1]);
      }
      draw();
      for (const ctx of all) ctx.restore();
    },
    text(text, x, y, size, align = 'center', fit = Infinity) {
      lines.save();
      lines.font = `700 100px ${HAND_FONT}`;
      const wide = (lines.measureText(text).width * size) / 100;
      const s = wide > fit ? (size * fit) / wide : size;
      lines.translate(x, y);
      // The canvas is y-up; text is drawn y-down, so flip it back for the letters.
      lines.scale(s / 100, -s / 100);
      lines.fillStyle = GRAPHITE;
      lines.textAlign = align;
      lines.textBaseline = 'middle';
      lines.fillText(text, 0, 0);
      lines.restore();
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

/** A closed, sleeping eye: a little downward curve. */
export function closedEye(width: number): Drawing {
  return (pen) => {
    const p = new Path2D();
    p.moveTo(-width, 0.006);
    p.quadraticCurveTo(0, -width * 0.9, width, 0.006);
    pen.line(p, 3.4);
  };
}

/** A tardigrade's round little snout: a pink ring of a mouth. */
export function snout(color: string): Drawing {
  return (pen) => {
    pen.solid(ellipse(0, 0, 0.05, 0.04), color);
    pen.solid(ellipse(0, 0, 0.022, 0.017), '#5a3040', false);
  };
}

/** Body folds: a couple of soft curved lines across the front, for a segmented look. */
export function folds(width: number, count: number, gap: number): Drawing {
  return (pen) => {
    for (let k = 0; k < count; k++) {
      const y = -k * gap;
      const p = new Path2D();
      p.moveTo(-width, y + 0.02);
      p.quadraticCurveTo(0, y - 0.03, width, y + 0.02);
      pen.line(p, 2.2);
    }
  };
}

/** A tuft of short wiggly hairs (cilia) along the top of a head. */
export function cilia(width: number, color: string): Drawing {
  return (pen) => {
    for (let k = -3; k <= 3; k++) {
      const x = (k / 3) * width;
      const p = new Path2D();
      p.moveTo(x - 0.008, 0);
      p.quadraticCurveTo(x + 0.03, 0.05, x + 0.006, 0.09);
      p.lineTo(x + 0.016, 0.088);
      p.quadraticCurveTo(x + 0.04, 0.05, x + 0.008, 0);
      p.closePath();
      pen.solid(p, color, true);
    }
  };
}

/** A wide, slightly too eager smile. */
export function smile(width: number): Drawing {
  return (pen) => {
    const p = new Path2D();
    p.moveTo(-width, 0.02);
    p.quadraticCurveTo(0, -width * 0.9, width, 0.02);
    p.quadraticCurveTo(0, -width * 0.55, -width, 0.02);
    p.closePath();
    pen.solid(p, '#5a2a3a');
  };
}

/** A name badge on a lanyard: a little white card with scribbled lines. */
export function badge(): Drawing {
  return (pen) => {
    const strap = new Path2D();
    strap.moveTo(-0.07, 0.14);
    strap.lineTo(0, 0.05);
    strap.lineTo(0.07, 0.14);
    pen.line(strap, 2.4);
    const card = new Path2D();
    card.roundRect(-0.06, -0.05, 0.12, 0.1, 0.012);
    pen.solid(card, '#f6f1e6');
    pen.solid(ellipse(0, 0.025, 0.03, 0.012), '#5d8fd0', false);
    const line = new Path2D();
    line.moveTo(-0.035, -0.02);
    line.lineTo(0.035, -0.02);
    pen.line(line, 1.6);
  };
}

/** A mitochondrion's inner folds (cristae): a wavy line running across its middle. */
export function cristae(width: number, color: string): Drawing {
  return (pen) => {
    const p = new Path2D();
    p.moveTo(-width, 0);
    const waves = 4;
    for (let k = 0; k < waves; k++) {
      const x0 = -width + (k * 2 * width) / waves;
      const x1 = -width + ((k + 1) * 2 * width) / waves;
      p.quadraticCurveTo((x0 + x1) / 2, k % 2 === 0 ? 0.05 : -0.05, x1, 0);
    }
    p.lineTo(width, -0.012);
    for (let k = waves - 1; k >= 0; k--) {
      const x0 = -width + ((k + 1) * 2 * width) / waves;
      const x1 = -width + (k * 2 * width) / waves;
      p.quadraticCurveTo((x0 + x1) / 2, k % 2 === 0 ? 0.035 : -0.065, x1, -0.012);
    }
    p.closePath();
    pen.solid(p, color);
  };
}

/** An eye caught mid-blink: a closed lid with three little lashes hanging off it. */
export function blinkingEye(width: number): Drawing {
  return (pen) => {
    const lid = new Path2D();
    lid.moveTo(-width, 0.01);
    lid.quadraticCurveTo(0, 0.05, width, 0.01);
    pen.line(lid, 4.4);
    for (const x of [-0.55, 0, 0.55]) {
      const lash = new Path2D();
      lash.moveTo(x * width, 0.03 - Math.abs(x) * 0.02);
      lash.lineTo(x * width * 1.15, -0.03);
      pen.line(lash, 3);
    }
  };
}

/** A sticking plaster, stuck on at an angle. */
export function plaster(): Drawing {
  return (pen) => {
    const strip = new Path2D();
    strip.roundRect(-0.09, -0.03, 0.18, 0.06, 0.025);
    pen.solid(strip, '#f2c8a8');
    const pad = new Path2D();
    pad.rect(-0.03, -0.022, 0.06, 0.044);
    pen.solid(pad, '#e8b090');
  };
}

/** A janitor's mop: a long handle and a floppy head of strings. */
export function mop(): Drawing {
  return (pen) => {
    const handle = new Path2D();
    handle.roundRect(-0.014, -0.12, 0.028, 0.34, 0.01);
    pen.solid(handle, '#c99a62');
    const head = new Path2D();
    head.moveTo(-0.07, -0.12);
    head.lineTo(0.07, -0.12);
    for (let k = 0; k <= 6; k++) {
      const x = 0.07 - (k / 6) * 0.14;
      head.lineTo(x + 0.01, -0.21 - (k % 2) * 0.025);
    }
    head.closePath();
    pen.solid(head, '#eae4d4');
  };
}

/** Sunglasses: two dark round lenses with a shine, and a bridge. */
export function sunglasses(spacing: number, radius: number): Drawing {
  return (pen) => {
    for (const side of [-1, 1]) {
      const x = side * spacing;
      pen.solid(circle(x, 0, radius), '#2a2533');
      pen.solid(
        ellipse(x - radius * 0.3, radius * 0.35, radius * 0.3, radius * 0.12, 0.4),
        '#8a8ab0',
        false,
      );
    }
    const bridge = new Path2D();
    bridge.moveTo(-spacing + radius, 0.01);
    bridge.quadraticCurveTo(0, 0.035, spacing - radius, 0.01);
    pen.line(bridge, 3);
  };
}

/** A sheet of paper folded into a little hat (Gary's sun hat; it's the visitor log). */
export function paperHat(): Drawing {
  return (pen) => {
    const hat = new Path2D();
    hat.moveTo(-0.16, -0.04);
    hat.lineTo(0, 0.12);
    hat.lineTo(0.16, -0.04);
    hat.closePath();
    pen.solid(hat, '#f4ead2');
    const lines = new Path2D();
    for (let k = 0; k < 3; k++) {
      lines.moveTo(-0.07 + k * 0.012, -0.0 + k * 0.03);
      lines.lineTo(0.07 - k * 0.012, -0.0 + k * 0.03);
    }
    pen.line(lines, 1.2);
  };
}

/** A clear, stiff little sail (a by-the-wind sailor's), standing up off its float. */
export function sail(): Drawing {
  return (pen) => {
    const s = new Path2D();
    s.moveTo(-0.16, -0.12);
    s.lineTo(0.12, 0.2);
    s.lineTo(0.18, -0.12);
    s.closePath();
    pen.solid(s, '#e2f2fb');
    const ribs = new Path2D();
    ribs.moveTo(-0.04, -0.12);
    ribs.lineTo(0.13, 0.12);
    ribs.moveTo(0.06, -0.12);
    ribs.lineTo(0.15, 0.05);
    pen.line(ribs, 1.2);
  };
}

/** Feathery barnacle legs, waving up out of the top of the shell (for eating with). */
export function cirri(): Drawing {
  return (pen) => {
    for (let k = -2; k <= 2; k++) {
      const p = new Path2D();
      const x = k * 0.03;
      p.moveTo(x, 0);
      p.quadraticCurveTo(x + k * 0.03, 0.08, x + k * 0.05 + 0.02, 0.14);
      pen.line(p, 2.2);
      for (let f = 1; f <= 3; f++) {
        const t = f / 4;
        const fx = x + (k * 0.05 + 0.02) * t;
        const fy = 0.14 * t;
        const feather = new Path2D();
        feather.moveTo(fx, fy);
        feather.lineTo(fx + 0.02, fy + 0.01);
        pen.line(feather, 1.2);
      }
    }
  };
}

/** Grana: little stacks of green discs (where a chloroplast catches its light). */
export function grana(): Drawing {
  return (pen) => {
    for (const [x, y] of [
      [-0.09, 0.02],
      [0.0, -0.03],
      [0.09, 0.02],
    ] as const) {
      for (let k = 0; k < 3; k++) {
        pen.solid(ellipse(x, y + k * 0.025, 0.035, 0.011), '#3f8a34');
      }
    }
  };
}

/** A headset: a band over the top and a little microphone (for a team lead). */
export function headset(): Drawing {
  return (pen) => {
    const band = new Path2D();
    band.arc(0, -0.02, 0.16, Math.PI * 1.05, Math.PI * 1.95);
    pen.line(band, 3);
    const mic = new Path2D();
    mic.moveTo(0.15, -0.05);
    mic.quadraticCurveTo(0.14, -0.15, 0.05, -0.16);
    pen.line(mic, 2.4);
    pen.solid(circle(0.04, -0.16, 0.022), '#2a2533');
    pen.solid(circle(0.155, -0.04, 0.035), '#2a2533');
  };
}

/** A long wavy whip of a tail (a flagellum), trailing off to one side. */
export function whip(color: string): Drawing {
  return (pen) => {
    const p = new Path2D();
    p.moveTo(0, 0);
    p.bezierCurveTo(0.08, 0.06, 0.12, -0.06, 0.2, 0.0);
    p.bezierCurveTo(0.26, 0.05, 0.3, -0.02, 0.34, 0.02);
    pen.line(p, 2.8);
    pen.solid(circle(0, 0, 0.012), color);
  };
}
