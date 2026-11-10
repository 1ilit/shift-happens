import { circle, decalCanvas, ellipse, type Drawing } from '../render/blob/blob-decals';

/**
 * Hand-drawn cursors in the game's crayon style, one for each thing a click can do:
 * walk somewhere, look at / use something, talk to someone, go through an exit, or aim
 * at something down the microscope.
 */
export type CursorKind = 'walk' | 'use' | 'talk' | 'go' | 'aim';

/** Cursor images are this many CSS pixels square (drawn twice as big for sharp screens). */
const SIZE = 36;

const BLUE = '#a9cbe8';
const PAPER = '#f3eee2';

interface CursorArt {
  drawing: Drawing;
  /** The click point, in pixels from the top-left of a 44 px drawing. */
  hotspot: readonly [number, number];
  /** Used where custom cursors aren't supported. */
  fallback: string;
}

const CURSORS: Record<CursorKind, CursorArt> = {
  walk: {
    // A little crayon arrow.
    drawing: (pen) => {
      const p = new Path2D();
      p.moveTo(-0.4, 0.42);
      p.lineTo(-0.4, -0.18);
      p.lineTo(-0.24, -0.04);
      p.lineTo(-0.12, -0.32);
      p.lineTo(-0.02, -0.27);
      p.lineTo(-0.14, 0.0);
      p.lineTo(0.1, 0.0);
      p.closePath();
      pen.solid(p, BLUE);
    },
    hotspot: [4, 3],
    fallback: 'default',
  },
  use: {
    // The blob's own pseudopod, reaching out to poke.
    drawing: (pen) => {
      // A chubby arm, tapering to a round fingertip.
      const reach = new Path2D();
      reach.moveTo(-0.14, -0.1);
      reach.quadraticCurveTo(-0.26, 0.12, -0.36, 0.3);
      reach.arc(-0.3, 0.36, 0.085, Math.PI * 1.25, Math.PI * 0.25, true);
      reach.quadraticCurveTo(-0.08, 0.22, 0.1, 0.04);
      reach.closePath();
      pen.solid(reach, BLUE);
      pen.solid(ellipse(0.1, -0.14, 0.27, 0.24), BLUE);
      pen.solid(circle(0.13, -0.1, 0.055), '#1c1b22');
      pen.solid(circle(0.145, -0.085, 0.017), PAPER, false);
      pen.solid(ellipse(0.25, -0.2, 0.05, 0.028), '#ee9fb0', false);
    },
    hotspot: [5, 4],
    fallback: 'pointer',
  },
  talk: {
    // A speech bubble with three dots.
    drawing: (pen) => {
      const bubble = new Path2D();
      bubble.roundRect(-0.42, -0.08, 0.84, 0.5, 0.16);
      pen.solid(bubble, PAPER);
      const tail = new Path2D();
      tail.moveTo(-0.2, -0.06);
      tail.lineTo(-0.3, -0.36);
      tail.lineTo(-0.02, -0.06);
      tail.closePath();
      pen.solid(tail, PAPER);
      for (const x of [-0.2, 0, 0.2]) pen.solid(circle(x, 0.17, 0.055), '#241d2c', false);
    },
    hotspot: [22, 12],
    fallback: 'pointer',
  },
  go: {
    // A doorway with warm light inside.
    drawing: (pen) => {
      const arch = new Path2D();
      arch.moveTo(-0.3, -0.4);
      arch.lineTo(-0.3, 0.12);
      arch.quadraticCurveTo(0, 0.5, 0.3, 0.12);
      arch.lineTo(0.3, -0.4);
      arch.closePath();
      pen.solid(arch, '#e8a060');
      const inside = new Path2D();
      inside.moveTo(-0.16, -0.4);
      inside.lineTo(-0.16, 0.08);
      inside.quadraticCurveTo(0, 0.3, 0.16, 0.08);
      inside.lineTo(0.16, -0.4);
      inside.closePath();
      pen.solid(inside, '#3a2620', false);
    },
    hotspot: [22, 22],
    fallback: 'pointer',
  },
  aim: {
    // A pencilled crosshair: a wobbly ring, four ticks, and a pink dot in the middle.
    drawing: (pen) => {
      const ring = new Path2D();
      for (let k = 0; k <= 24; k++) {
        const a = (k / 24) * Math.PI * 2;
        const r = 0.27 + Math.sin(a * 3 + 0.6) * 0.012;
        if (k === 0) ring.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ring.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      pen.line(ring, 3.2);
      const ticks = new Path2D();
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        ticks.moveTo(dx * 0.16, dy * 0.16);
        ticks.lineTo(dx * 0.42, dy * 0.42);
      }
      pen.line(ticks, 3.2);
      pen.solid(circle(0, 0, 0.065), '#ee9fb0');
    },
    hotspot: [22, 22],
    fallback: 'crosshair',
  },
};

/**
 * Draws every cursor and publishes them as CSS variables (`--cursor-walk` and so on), so
 * stylesheets and scripts can both use them. Call once at startup.
 */
export function installCursors(): void {
  const root = document.documentElement;
  for (const [kind, art] of Object.entries(CURSORS) as [CursorKind, CursorArt][]) {
    const normal = decalCanvas(1, art.drawing, 'shapes', SIZE).toDataURL();
    const sharp = decalCanvas(1, art.drawing, 'shapes', SIZE * 2).toDataURL();
    // Hotspots are given for a 44 px drawing; scale them to the real size.
    const [x, y] = art.hotspot.map((v) => Math.round((v * SIZE) / 44));
    root.style.setProperty(
      `--cursor-${kind}`,
      `image-set(url(${normal}) 1x, url(${sharp}) 2x) ${x} ${y}, url(${normal}) ${x} ${y}, ${art.fallback}`,
    );
  }
}

/** The CSS `cursor` value for a kind of cursor (after `installCursors`). */
export function cursor(kind: CursorKind): string {
  return `var(--cursor-${kind})`;
}
