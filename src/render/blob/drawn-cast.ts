import type { Mood } from '../../story/cutscene';
import { circle, decalCanvas, ellipse, type DecalPen, type Drawing } from './blob-decals';

/**
 * The cast, drawn: each character as its real species, in the backgrounds' coloured
 * pencil. Used by the game (as sprite characters and dialogue portraits) and by the
 * `?cast` design sheet. Drawings are in drawing units, y up, standing on the ground at
 * y = GROUND.
 */

const GROUND = -0.56;
const INK = '#1c1b22';

type Vec = [number, number];

/** The face being drawn right now (see `withFace`). */
let MOOD: Mood = 'neutral';
let BLINK = false;
let SHADOW = true;

// ---- The house style ----
//
// Every character is one soft blob: a single smooth outline, its species in the shape
// itself, with at most a faint marking inside. Same face for everyone: small dot eyes,
// a tiny mouth, blush in a deeper shade of the body. A clear pastel each.

/** A smooth closed outline through the points (a closed Catmull-Rom spline). */
function blob(points: readonly Vec[]): Path2D {
  const n = points.length;
  const at = (i: number): Vec => points[((i % n) + n) % n] ?? [0, 0];
  const p = new Path2D();
  const [x0, y0] = at(0);
  p.moveTo(x0, y0);
  for (let i = 0; i < n; i++) {
    const [ax, ay] = at(i - 1);
    const [bx, by] = at(i);
    const [cx, cy] = at(i + 1);
    const [dx, dy] = at(i + 2);
    p.bezierCurveTo(
      bx + (cx - ax) / 6,
      by + (cy - ay) / 6,
      cx - (dx - bx) / 6,
      cy - (dy - by) / 6,
      cx,
      cy,
    );
  }
  p.closePath();
  return p;
}

/** Points round a soft shape: radius r(a) round (cx, cy), `n` of them. */
function ring(cx: number, cy: number, r: (a: number) => number, n = 18): Vec[] {
  const out: Vec[] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    out.push([cx + Math.cos(a) * r(a), cy + Math.sin(a) * r(a)]);
  }
  return out;
}

/** A soft bump: 1 at angle a0, falling away over about `w` radians either side. */
function bump(a: number, a0: number, w: number): number {
  const d = Math.atan2(Math.sin(a - a0), Math.cos(a - a0));
  return Math.exp(-((d / w) ** 2));
}

/** The points, with the first again on the end (to draw a closed line with `mark`). */
function closed(points: readonly Vec[]): Vec[] {
  const first = points[0];
  return first ? [...points, first] : [...points];
}

/** An ellipse's radius at angle a (for `ring`). */
function oval(rx: number, ry: number): (a: number) => number {
  return (a) => (rx * ry) / Math.hypot(ry * Math.cos(a), rx * Math.sin(a));
}

/** A tapering strand along a quadratic curve (a flagellum), rounded at the tip. */
function strand(a: Vec, c: Vec, b: Vec, w0: number, w1: number): Path2D {
  const left: Vec[] = [];
  const right: Vec[] = [];
  const at = (t: number): Vec => {
    const u = 1 - t;
    return [
      u * u * a[0] + 2 * u * t * c[0] + t * t * b[0],
      u * u * a[1] + 2 * u * t * c[1] + t * t * b[1],
    ];
  };
  for (let k = 0; k <= 20; k++) {
    const t = k / 20;
    const [x, y] = at(t);
    const [x1, y1] = at(Math.min(1, t + 0.02));
    const [x0, y0] = at(Math.max(0, t - 0.02));
    const d = Math.hypot(x1 - x0, y1 - y0) || 1;
    const half = (w0 + (w1 - w0) * t) / 2;
    left.push([x - ((y1 - y0) / d) * half, y + ((x1 - x0) / d) * half]);
    right.push([x + ((y1 - y0) / d) * half, y - ((x1 - x0) / d) * half]);
  }
  const p = new Path2D();
  left.forEach(([x, y], k) => (k === 0 ? p.moveTo(x, y) : p.lineTo(x, y)));
  const [tx, ty] = at(1);
  p.arc(tx, ty, w1 / 2, 0, Math.PI * 2);
  for (let k = right.length - 1; k >= 0; k--) {
    const [x, y] = right[k] ?? a;
    p.lineTo(x, y);
  }
  p.closePath();
  return p;
}

function curve(a: Vec, c: Vec, b: Vec): Path2D {
  const p = new Path2D();
  p.moveTo(a[0], a[1]);
  p.quadraticCurveTo(c[0], c[1], b[0], b[1]);
  return p;
}

interface Face {
  eyes?: 'dot' | 'sleepy' | 'squeeze' | 'wink' | 'happy';
  mouth?: 'smile' | 'o' | 'grin' | 'flat' | 'frown' | 'wobble' | 'w' | 'none';
  /** Distance between the eyes. */
  apart?: number;
  blush: string;
  brows?: 'grumpy' | 'sad';
}

/** The house face: dot eyes, a tiny mouth, two blush ovals. Centred on (x, y). */
function face(pen: DecalPen, x: number, y: number, f: Face): void {
  const apart = (f.apart ?? 0.075) * 1.15;
  // The mood being drawn bends the face: it changes mouth and brows, and the eyes only
  // where it must (so sleepy characters stay sleepy-eyed when sad, say).
  let eyes = f.eyes ?? 'dot';
  let mouth = f.mouth ?? 'smile';
  let brows = f.brows;
  const speaks = mouth !== 'none';
  switch (MOOD) {
    case 'happy':
    case 'smug':
      eyes = 'happy';
      if (speaks && mouth !== 'grin' && mouth !== 'w') mouth = 'smile';
      if (brows === 'grumpy' && MOOD === 'happy') brows = undefined;
      break;
    case 'surprised':
      if (eyes !== 'dot') eyes = 'dot';
      if (speaks) mouth = 'o';
      break;
    case 'annoyed':
      brows = 'grumpy';
      if (speaks) mouth = 'flat';
      break;
    case 'sad':
      brows = 'sad';
      if (speaks) mouth = 'frown';
      break;
    case 'determined':
      brows = 'grumpy';
      break;
    case 'sleepy':
      eyes = 'sleepy';
      break;
    case 'neutral':
      break;
  }
  if (BLINK && (eyes === 'dot' || eyes === 'wink')) eyes = 'sleepy';
  for (const side of [-1, 1]) {
    const ex = x + side * apart;
    if (eyes === 'dot' || (eyes === 'wink' && side < 0)) {
      pen.solid(ellipse(ex, y, 0.027, 0.032), INK, false);
      pen.solid(circle(ex + 0.009, y + 0.012, 0.009), '#ffffff', false);
    } else if (eyes === 'sleepy') {
      pen.line(curve([ex - 0.024, y + 0.004], [ex, y - 0.016], [ex + 0.024, y + 0.004]), 3.4);
    } else if (eyes === 'squeeze') {
      pen.line(
        line3([ex - side * 0.02, y + 0.014], [ex + side * 0.014, y], [ex - side * 0.02, y - 0.014]),
        3.2,
      );
    } else {
      // 'happy', and the shut eye of a wink: a little arch.
      pen.line(curve([ex - 0.022, y - 0.004], [ex, y + 0.014], [ex + 0.022, y - 0.004]), 3.2);
    }
    pen.solid(ellipse(x + side * (apart + 0.055), y - 0.045, 0.04, 0.022), f.blush, false);
  }
  if (brows) {
    // Grumpy brows slope down towards the middle; sad ones slope up towards it.
    const [outer, inner] = brows === 'grumpy' ? [0.05, 0.032] : [0.036, 0.054];
    for (const side of [-1, 1]) {
      const ex = x + side * apart;
      pen.line(
        curve(
          [ex + side * 0.03, y + outer],
          [ex, y + (outer + inner) / 2],
          [ex - side * 0.02, y + inner],
        ),
        3,
      );
    }
  }
  const my = y - 0.042;
  switch (mouth) {
    case 'smile':
      pen.line(curve([x - 0.026, my + 0.006], [x, my - 0.022], [x + 0.026, my + 0.006]), 3);
      break;
    case 'o':
      pen.solid(ellipse(x, my - 0.004, 0.014, 0.017), INK, false);
      break;
    case 'grin': {
      const g = new Path2D();
      g.moveTo(x - 0.05, my + 0.008);
      g.quadraticCurveTo(x, my + 0.0, x + 0.05, my + 0.008);
      g.quadraticCurveTo(x, my - 0.07, x - 0.05, my + 0.008);
      g.closePath();
      pen.solid(g, '#4a2c44');
      pen.solid(ellipse(x, my - 0.034, 0.022, 0.01), '#e58fa6', false);
      break;
    }
    case 'flat':
      pen.line(curve([x - 0.02, my], [x, my - 0.002], [x + 0.02, my]), 3);
      break;
    case 'frown':
      pen.line(curve([x - 0.024, my - 0.012], [x, my + 0.008], [x + 0.024, my - 0.012]), 3);
      break;
    case 'w': {
      // An inverted 3: two little bumps, a contented "ω".
      const w = new Path2D();
      w.moveTo(x - 0.034, my + 0.006);
      w.quadraticCurveTo(x - 0.017, my - 0.03, x, my + 0.002);
      w.quadraticCurveTo(x + 0.017, my - 0.03, x + 0.034, my + 0.006);
      pen.line(w, 3);
      break;
    }
    case 'none':
      break;
    case 'wobble':
      pen.line(line3([x - 0.028, my], [x, my - 0.012], [x + 0.028, my]), 2.6);
      break;
  }
}

function line3(a: Vec, b: Vec, c: Vec): Path2D {
  const p = new Path2D();
  p.moveTo(a[0], a[1]);
  p.lineTo(b[0], b[1]);
  p.lineTo(c[0], c[1]);
  return p;
}

/**
 * A faint marking inside a body (a groove, a stripe, a pattern): a soft line of the
 * points, in a tint of the body's colour, with no pencil edge. Drawn as a chain of
 * small dots so it's coloured in with the same crayon as the rest.
 */
function mark(pen: DecalPen, points: readonly Vec[], color: string, width: number): void {
  const p = new Path2D();
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1] ?? [0, 0];
    const [bx, by] = points[i] ?? [ax, ay];
    const steps = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.004));
    for (let k = 0; k <= steps; k++) {
      const x = ax + ((bx - ax) * k) / steps;
      const y = ay + ((by - ay) * k) / steps;
      p.moveTo(x + width / 2, y);
      p.arc(x, y, width / 2, 0, Math.PI * 2);
    }
  }
  pen.solid(p, color, false);
}

function arcPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  from: number,
  to: number,
  n = 24,
): Vec[] {
  const out: Vec[] = [];
  for (let k = 0; k <= n; k++) {
    const a = from + ((to - from) * k) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

/** Mixes two #rrggbb colours: t = 0 is `a`, 1 is `b`. */
function mix(a: string, b: string, t: number): string {
  const n = (c: string, i: number): number => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** A shape's bounding box, found by sampling it (design sheet only, so speed is fine). */
function bounds(path: Path2D): { x0: number; x1: number; y0: number; y1: number } {
  const ctx = document.createElement('canvas').getContext('2d');
  const box = { x0: 9, x1: -9, y0: 9, y1: -9 };
  if (!ctx) return { x0: -0.3, x1: 0.3, y0: -0.5, y1: 0 };
  for (let i = 0; i <= 120; i++) {
    for (let j = 0; j <= 120; j++) {
      const x = -0.7 + (i / 120) * 1.4;
      const y = -0.75 + (j / 120) * 1.2;
      if (!ctx.isPointInPath(path, x, y)) continue;
      box.x0 = Math.min(box.x0, x);
      box.x1 = Math.max(box.x1, x);
      box.y0 = Math.min(box.y0, y);
      box.y1 = Math.max(box.y1, y);
    }
  }
  return box;
}

/**
 * A body with form, lit from the top-left like the backgrounds: drawn whole in a
 * shaded tone, then a smaller copy shifted up-left in the base colour (leaving a soft
 * crescent of shade along the bottom-right), then a glossy highlight top-left.
 */
function shaded(pen: DecalPen, path: Path2D, base: string): void {
  const { x0, x1, y0, y1 } = bounds(path);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const w = x1 - x0;
  const h = y1 - y0;
  pen.solid(path, mix(base, '#4a3a6a', 0.26));
  const lit = new Path2D();
  lit.addPath(
    path,
    new DOMMatrix()
      .translateSelf(cx - w * 0.022, cy + h * 0.026)
      .scaleSelf(0.94, 0.95)
      .translateSelf(-cx, -cy),
  );
  pen.solid(lit, base, false);
  // A soft lighter glow, and the glossy spot.
  pen.solid(
    ellipse(cx - w * 0.16, cy + h * 0.16, w * 0.22, h * 0.16, 0.5),
    mix(base, '#ffffff', 0.28),
    false,
  );
  pen.solid(
    ellipse(cx - w * 0.24, cy + h * 0.28, w * 0.06, h * 0.035, 0.6),
    mix(base, '#ffffff', 0.75),
    false,
  );
}

/** A little cluster of freckles (granules, pores...) in a deeper shade of the body. */
function freckles(pen: DecalPen, x: number, y: number, color: string): void {
  for (const [dx, dy] of [
    [0, 0],
    [0.022, 0.012],
    [-0.018, 0.016],
    [0.006, -0.02],
  ] as const)
    pen.solid(circle(x + dx, y + dy, 0.006), color, false);
}

function shadow(pen: DecalPen, w: number, x = 0): void {
  if (!SHADOW) return;
  pen.solid(ellipse(x, GROUND - 0.005, w, w * 0.15), 'rgba(10, 6, 18, 0.4)', false);
}

// ---- The cast ----

/** You: the blue gumdrop, as he is in the game: big eye, antenna, scalloped hem. */
const drawYou: Drawing = (pen) => {
  shadow(pen, 0.38);
  const BODY = '#9cc8ee';
  pen.solid(strand([0, 0.06], [0.07, 0.17], [0.03, 0.24], 0.02, 0.016), '#2f69b3', false);
  pen.solid(circle(0.03, 0.26, 0.036), '#2f69b3');
  const body = blob([
    [0, 0.1],
    [-0.22, 0.04],
    [-0.32, -0.16],
    [-0.35, -0.4],
    [-0.33, -0.5],
    [-0.25, -0.548],
    [-0.13, -0.522],
    [-0.02, -0.552],
    [0.1, -0.53],
    [0.23, -0.55],
    [0.325, -0.505],
    [0.35, -0.4],
    [0.32, -0.16],
    [0.22, 0.04],
  ]);
  shaded(pen, body, BODY);
  // His big eye (the one thing that's always been his), and blush.
  pen.solid(circle(0, -0.16, 0.12), '#2f69b3', false);
  pen.solid(circle(0, -0.16, 0.095), INK, false);
  pen.solid(circle(0.036, -0.12, 0.03), '#ffffff', false);
  pen.solid(circle(-0.03, -0.2, 0.011), '#ffffff', false);
  pen.solid(ellipse(-0.2, -0.24, 0.036, 0.02), '#e895ac', false);
  pen.solid(ellipse(0.2, -0.24, 0.036, 0.02), '#e895ac', false);
};

/** Gary: a tardigrade. A long, chubby peach blob on four pairs of stubby nub legs. */
function gary(kind: 'awake' | 'dry' | 'shades' | 'hat'): Drawing {
  const dry = kind === 'dry';
  const draw: Drawing = (pen) => {
    shadow(pen, 0.3);
    const BODY = dry ? '#c8a987' : '#ecc9a0';
    const SPECK = '#b98658';
    /** Three little dark claws on a paw, pointing `dir` (radians). */
    const claws = (x: number, y: number, dir: number): void => {
      for (const spread of [-0.5, 0, 0.5]) {
        const a = dir + spread;
        const tip: Vec = [x + Math.cos(a) * 0.045, y + Math.sin(a) * 0.045];
        const mid: Vec = [x + Math.cos(a + 0.2) * 0.025, y + Math.sin(a + 0.2) * 0.025];
        pen.solid(strand([x, y], mid, tip, 0.02, 0.01), '#6a4a3c', false);
      }
    };
    /** A cluster of freckles. */
    const specks = (x: number, y: number): void => {
      for (const [dx, dy] of [
        [0, 0],
        [0.022, 0.012],
        [-0.018, 0.016],
        [0.008, -0.02],
        [-0.024, -0.008],
      ] as const)
        pen.solid(circle(x + dx, y + dy, 0.007), SPECK, false);
    };
    const FOLD = '#dcb084';
    // One chunky body, head and all, with some shape to it: a wide round head, then
    // three rolls bulging out down his sides, each smaller than the last, to a soft
    // little bottom. Right side from the top down; the left mirrors it.
    const right: Vec[] = [
      [0.11, 0.075],
      [0.21, 0.03],
      [0.268, -0.05],
      [0.29, -0.12],
      [0.308, -0.17],
      [0.316, -0.215],
      [0.3, -0.26],
      [0.262, -0.285],
      [0.298, -0.335],
      [0.284, -0.385],
      [0.248, -0.405],
      [0.274, -0.455],
      [0.245, -0.515],
      [0.14, -0.55],
      [0.04, -0.54],
    ];
    const outline: Vec[] = [
      [0, 0.09],
      ...right.map(([x, y]): Vec => [-x, y]),
      ...[...right].reverse(),
    ];
    shaded(pen, blob(outline), BODY);
    // Subtle rolls: a faint hood fold over his brow, and soft creases between the rolls.
    mark(pen, arcPoints(0, -0.025, 0.22, 0.07, Math.PI * 0.14, Math.PI * 0.86, 24), FOLD, 0.009);
    for (const [y, w] of [
      [-0.155, 0.2],
      [-0.265, 0.24],
      [-0.39, 0.225],
    ] as const)
      mark(pen, arcPoints(0, y, w, 0.035, Math.PI * 1.08, Math.PI * 1.92, 24), FOLD, 0.008);
    // A pair of small arms on each roll, reaching in towards each other, with dark claws.
    for (const [y, half, size] of [
      [-0.215, 0.3, 1],
      [-0.345, 0.285, 0.95],
      [-0.47, 0.26, 0.9],
    ] as const) {
      for (const side of [-1, 1]) {
        const ax = side * (half - 0.085 * size);
        const r = (a: number): number => oval(0.066 * size, 0.034 * size)(a - side * 0.3);
        // No pencil edge: the arm's outer end just runs into his side.
        pen.solid(blob(ring(ax, y, r, 14)), '#e4b98c', false);
        // A warm brown line round the rest of it, left open where it joins his body.
        const out = side > 0 ? 0.3 : Math.PI - 0.3;
        const edge: Vec[] = [];
        for (let n = 0; n <= 28; n++) {
          const t = out + 1.0 + ((Math.PI * 2 - 2.0) * n) / 28;
          edge.push([ax + Math.cos(t) * r(t), y + Math.sin(t) * r(t)]);
        }
        mark(pen, edge, '#8c5836', 0.014);
        claws(ax - side * 0.054 * size, y - 0.018 * size, side > 0 ? Math.PI + 0.3 : -0.3);
      }
    }
    specks(-0.13, 0.04);
    specks(0.12, 0.045);
    // His mouth: a small round ring with stylets (how tardigrades really eat).
    const my = -0.105;
    pen.solid(circle(0, my, 0.04), '#f8eedc');
    const ticks = new Path2D();
    for (let n = 0; n < 10; n++) {
      const a = (n / 10) * Math.PI * 2;
      ticks.moveTo(Math.cos(a) * 0.026, my + Math.sin(a) * 0.026);
      ticks.lineTo(Math.cos(a) * 0.038, my + Math.sin(a) * 0.038);
    }
    pen.line(ticks, 1.2);
    pen.solid(circle(0, my, 0.024), '#7a5a4a');
    face(pen, 0, -0.06, {
      blush: dry ? '#c98f7c' : '#ee9a8a',
      apart: 0.085,
      mouth: 'none',
      ...(dry && { eyes: 'sleepy' as const }),
    });
    if (kind === 'shades' || kind === 'hat') {
      // Sunglasses: two dark lenses and a bridge.
      for (const side of [-1, 1])
        pen.solid(blob(ring(side * 0.098, -0.058, oval(0.062, 0.045), 12)), INK);
      pen.line(curve([-0.04, -0.05], [0, -0.04], [0.04, -0.05]), 3);
      pen.solid(ellipse(-0.115, -0.045, 0.016, 0.009, 0.5), '#ffffff', false);
      pen.solid(ellipse(0.08, -0.045, 0.016, 0.009, 0.5), '#ffffff', false);
    }
    if (kind === 'hat') {
      // A sun hat folded out of paper (it's the visitor log).
      const hat = new Path2D();
      hat.moveTo(-0.17, 0.06);
      hat.lineTo(0.01, 0.27);
      hat.lineTo(0.18, 0.07);
      hat.quadraticCurveTo(0, 0.1, -0.17, 0.06);
      hat.closePath();
      pen.solid(hat, '#f3eee2');
      pen.line(curve([-0.08, 0.1], [0.0, 0.15], [0.01, 0.27]), 1.6);
    }
  };
  // Dried up, he's a shrivelled little crumb of himself: smaller, duller, eyes shut.
  return dry ? (pen) => pen.at(0, GROUND * (1 - 0.62), () => draw(pen), 0, 0.62) : draw;
}
const drawGary = gary('awake');
const drawGaryDry = gary('dry');
const drawGaryShades = gary('shades');
const drawGaryHat = gary('hat');

/** Mito: a mitochondrion. A grumpy, chunky orange bean; you can see its cristae. */
const drawMito: Drawing = (pen) => {
  shadow(pen, 0.32);
  const BODY = '#f6a768';
  const DEEP = '#d97632';
  const PALE = '#fcd9ac';
  const cy = -0.34;
  const r = (a: number): number => oval(0.34, 0.215)(a) - 0.045 * bump(a, Math.PI / 2, 0.4);
  shaded(pen, blob(ring(0, cy, r, 30)), BODY);
  // Its inner membrane, just inside the outer one...
  mark(pen, closed(ring(0, cy, (a) => r(a) - 0.036, 48)), PALE, 0.008);
  // ...folded up into cristae: little fingers reaching in from the bottom.
  for (let k = 0; k < 6; k++) {
    const x = -0.2 + k * 0.08;
    const yb = cy - 0.172 * Math.sqrt(1 - (x / 0.31) ** 2);
    const h = 0.045;
    mark(
      pen,
      [
        [x - 0.017, yb],
        [x - 0.017, yb + h],
        [x - 0.009, yb + h + 0.014],
        [x + 0.009, yb + h + 0.014],
        [x + 0.017, yb + h],
        [x + 0.017, yb],
      ],
      DEEP,
      0.009,
    );
  }
  freckles(pen, -0.23, cy + 0.03, DEEP);
  freckles(pen, 0.24, cy + 0.02, DEEP);
  // Energy: a couple of little sparks coming off it.
  for (const [x, y, s] of [
    [0.37, -0.12, 0.03],
    [-0.38, -0.17, 0.022],
  ] as const) {
    mark(
      pen,
      [
        [x - s, y],
        [x + s, y],
      ],
      '#f6e27a',
      0.012,
    );
    mark(
      pen,
      [
        [x, y - s],
        [x, y + s],
      ],
      '#f6e27a',
      0.012,
    );
  }
  face(pen, 0, cy + 0.055, { mouth: 'frown', brows: 'grumpy', blush: '#e6804a', apart: 0.07 });
};

// ---- Everyone else: blobs like him ----
//
// Everyone built like him: the same gumdrop body with its soft, uneven hem, in their own
// colour and proportions, with their species worn as a few small details (cilia, a cap,
// a bud, a flagellum) and the house face of two dot eyes (the big eye stays his).

/** His body outline, in his units (with his soft, uneven hem). */
const GUMDROP: readonly Vec[] = [
  [0, 0.1],
  [-0.22, 0.04],
  [-0.32, -0.16],
  [-0.35, -0.4],
  [-0.33, -0.5],
  [-0.25, -0.548],
  [-0.13, -0.522],
  [-0.02, -0.552],
  [0.1, -0.53],
  [0.23, -0.55],
  [0.325, -0.505],
  [0.35, -0.4],
  [0.32, -0.16],
  [0.22, 0.04],
];

/** A touch stubbier than him: this much as tall, and this much wider. */
const SQUAT = 0.92;
const WIDE = 1.03;

/** A body shaped like his, `w` as wide and `h` as tall, standing on the ground at `x`. */
function gumdrop(w: number, h: number, x = 0): Path2D {
  return blob(GUMDROP.map(([px, py]) => [x + px * w * WIDE, GROUND + (py - GROUND) * h * SQUAT]));
}

/** A height on his body (his eye is at -0.16), on a body `h` times as tall. */
function up(y: number, h: number): number {
  return GROUND + (y - GROUND) * h * SQUAT;
}

/** Points round the top and sides of a gumdrop (for hairs, rims, glows). */
function rim(w: number, h: number, from: number, to: number, n: number): Vec[] {
  const cy = up(-0.22, h);
  const ry = up(0.1, h) - cy;
  return arcPoints(0, cy, 0.345 * w * WIDE, ry, from, to, n);
}

/** HR: a Paramecium. Pink and tall, fringed with cilia; glasses, tie and clipboard. */
const blobHr: Drawing = (pen) => {
  const [w, h] = [0.92, 1.18];
  shadow(pen, 0.34);
  const BODY = '#f4a9c4';
  const DEEP = '#d8739a';
  // Cilia: a fringe of short hairs round her top and sides, behind her.
  const cy = up(-0.22, h);
  for (const [x, y] of rim(w, h, -0.2, Math.PI + 0.2, 30)) {
    const dx = x;
    const dy = y - cy;
    const d = Math.hypot(dx, dy) || 1;
    const [ux, uy] = [dx / d, dy / d];
    pen.solid(
      strand(
        [x - ux * 0.02, y - uy * 0.02],
        [x + ux * 0.02 - uy * 0.008, y + uy * 0.02 + ux * 0.008],
        [x + ux * 0.045 - uy * 0.016, y + uy * 0.045 + ux * 0.016],
        0.018,
        0.01,
      ),
      '#e58fb0',
      false,
    );
  }
  shaded(pen, gumdrop(w, h), BODY);
  // Her oral groove: a soft fold down one side.
  mark(
    pen,
    arcPoints(0.36, up(-0.34, h), 0.16, 0.14, Math.PI * 0.6, Math.PI * 1.02, 16),
    DEEP,
    0.01,
  );
  freckles(pen, -0.17, up(-0.42, h), DEEP);
  const fy = up(-0.16, h);
  face(pen, 0, fy, { blush: '#e8799c', apart: 0.07 });
  for (const side of [-1, 1])
    pen.line(
      ring(side * 0.08, fy, () => 0.052, 20).reduce(
        (path, [x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y), path),
        new Path2D(),
      ),
      2.2,
    );
  pen.line(curve([-0.028, fy + 0.006], [0, fy + 0.016], [0.028, fy + 0.006]), 2.2);
  // The tie, just under her face.
  const ty = fy - 0.1;
  pen.solid(
    blob([
      [0, ty],
      [-0.025, ty - 0.02],
      [-0.038, ty - 0.11],
      [0, ty - 0.155],
      [0.038, ty - 0.11],
      [0.025, ty - 0.02],
    ]),
    '#e0606c',
  );
  pen.solid(blob(ring(0, ty, oval(0.032, 0.022), 10)), '#c84c5a');
  // Her clipboard, against her side.
  pen.at(
    -0.3,
    up(-0.36, h),
    () => {
      const board = new Path2D();
      board.roundRect(-0.075, -0.1, 0.15, 0.2, 0.03);
      pen.solid(board, '#d8a878');
      const paper = new Path2D();
      paper.roundRect(-0.056, -0.08, 0.112, 0.15, 0.018);
      pen.solid(paper, '#fbf6ea', false);
      for (const [y, len] of [
        [0.03, 0.07],
        [-0.003, 0.07],
        [-0.036, 0.045],
      ] as const)
        mark(
          pen,
          [
            [-0.035, y],
            [-0.035 + len, y],
          ],
          '#b8a9c4',
          0.01,
        );
      const clip = new Path2D();
      clip.roundRect(-0.03, 0.075, 0.06, 0.035, 0.012);
      pen.solid(clip, '#9a8e98');
    },
    0.2,
  );
};

/**
 * The Recruiter: an amoeba. Big, lilac, reaching out with pseudopods; with Mito inside,
 * swallowed whole and still "in onboarding" (until it hiccups him out).
 */
function recruiter(withMito: boolean): Drawing {
  return (pen) => {
    const [w, h] = [1.2, 1.12];
    shadow(pen, 0.46);
    const BODY = '#b8b4f4';
    const DEEP = '#8780dc';
    const PALE = '#dedcfc';
    // Two pseudopods reaching out from its sides, behind the body: soft lobes.
    shaded(pen, ellipse(-0.38, up(-0.2, h), 0.17, 0.075, -0.9), BODY);
    shaded(pen, ellipse(0.42, up(-0.3, h), 0.15, 0.07, 0.5), BODY);
    shaded(pen, gumdrop(w, h), BODY);
    // A nucleus, a vacuole, and its latest hire: Mito, a grumpy orange bean, still whole.
    pen.solid(ellipse(0.2, up(-0.38, h), 0.075, 0.062), PALE, false);
    mark(pen, closed(ring(0.2, up(-0.38, h), oval(0.075, 0.062), 16)), DEEP, 0.007);
    pen.solid(circle(-0.22, up(-0.4, h), 0.04), mix(BODY, '#ffffff', 0.45), false);
    if (withMito) {
      const [mx, my] = [-0.04, up(-0.43, h)];
      // A food vacuole round him (a bubble of the Recruiter), then the bean.
      pen.solid(ellipse(mx, my, 0.1, 0.075), mix(BODY, '#ffffff', 0.3), false);
      pen.solid(ellipse(mx, my, 0.075, 0.048, 0.15), '#f6a768');
      mark(pen, arcPoints(mx, my, 0.05, 0.02, Math.PI * 1.1, Math.PI * 1.9, 10), '#d97632', 0.006);
      // Grumpy little face: two dots, and a frown.
      for (const side of [-1, 1])
        pen.solid(circle(mx + side * 0.022, my + 0.012, 0.007), INK, false);
      pen.line(curve([mx - 0.012, my - 0.012], [mx, my - 0.002], [mx + 0.012, my - 0.012]), 1.6);
    }
    face(pen, 0, up(-0.15, h), { mouth: 'grin', blush: '#9a8ee6', apart: 0.09 });
    // HIRING badge.
    pen.at(0.22, up(-0.2, h), () => {
      const badge = new Path2D();
      badge.roundRect(-0.07, -0.03, 0.14, 0.06, 0.015);
      pen.solid(badge, '#f3eee2');
      pen.text('HIRING', 0, 0, 0.034);
    });
  };
}
const blobRecruiter = recruiter(true);
const blobRecruiterEmpty = recruiter(false);

/** Pam: a diatom. Gold-green, in her glass house: a clear glass band with pores round her. */
const blobPam: Drawing = (pen) => {
  const [w, h] = [1.02, 0.95];
  shadow(pen, 0.37);
  const BODY = '#e4d27a';
  const DEEP = '#b89a3a';
  shaded(pen, gumdrop(w, h), BODY);
  // Golden chloroplasts glowing through.
  for (const [x, y] of [
    [-0.2, -0.38],
    [0.18, -0.42],
    [0.02, -0.46],
  ] as const)
    pen.solid(ellipse(x, up(y, h), 0.05, 0.026, 0.3), mix(BODY, '#c08a20', 0.45), false);
  // Her glass: a clear stripe round her middle, with a row of little pores.
  const gy = up(-0.3, h);
  mark(
    pen,
    arcPoints(0, gy + 0.03, 0.335 * w, 0.05, Math.PI * 1.02, Math.PI * 1.98, 30),
    'rgba(226, 248, 252, 0.6)',
    0.06,
  );
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * (1.12 + (0.76 * k) / 8);
    pen.solid(
      circle(Math.cos(a) * 0.3 * w, gy + 0.03 + Math.sin(a) * 0.05, 0.009),
      '#7aaab8',
      false,
    );
  }
  // And a little glass cap on top: the other half of the pillbox.
  const top = up(0.1, h);
  const lid = new Path2D();
  lid.ellipse(0, top - 0.035, 0.13, 0.05, 0, Math.PI, 0);
  lid.closePath();
  pen.solid(lid, 'rgba(226, 248, 252, 0.7)');
  for (const x of [-0.06, 0, 0.06]) pen.solid(circle(x, top - 0.01, 0.007), '#7aaab8', false);
  face(pen, 0, up(-0.15, h), { mouth: 'o', blush: '#e8a0a8', apart: 0.065 });
  freckles(pen, -0.16, up(-0.06, h), DEEP);
};

/** Dennis: Cyanothece. Teal, sleepy, in a night cap; thylakoid rings inside. */
const blobDennis: Drawing = (pen) => {
  const [w, h] = [1.0, 0.98];
  shadow(pen, 0.36);
  const BODY = '#86c2bc';
  const DEEP = '#4c968f';
  shaded(pen, gumdrop(w, h), BODY);
  const cy = up(-0.34, h);
  mark(pen, arcPoints(0, cy, 0.24, 0.1, Math.PI * 1.08, Math.PI * 1.92, 26), DEEP, 0.007);
  mark(pen, arcPoints(0, cy + 0.02, 0.18, 0.075, Math.PI * 1.15, Math.PI * 1.85, 20), DEEP, 0.007);
  // His night cap, flopped over to one side, with a moon.
  const top = up(0.1, h);
  pen.solid(
    blob([
      [-0.25, top - 0.13],
      [-0.2, top - 0.02],
      [0.0, top + 0.05],
      [0.2, top + 0.02],
      [0.34, top - 0.06],
      [0.4, top - 0.18],
      [0.31, top - 0.11],
      [0.2, top - 0.1],
      [0.0, top - 0.075],
    ]),
    '#6f78b8',
  );
  pen.solid(circle(0.4, top - 0.21, 0.032), '#f3eee2');
  pen.solid(circle(-0.04, top - 0.03, 0.028), '#f6e27a', false);
  pen.solid(circle(-0.025, top - 0.02, 0.024), '#6f78b8', false);
  const fy = up(-0.16, h);
  face(pen, 0, fy, { eyes: 'sleepy', mouth: 'flat', blush: '#6aa49e', apart: 0.08 });
  for (const side of [-1, 1])
    mark(
      pen,
      arcPoints(side * 0.092, fy - 0.03, 0.028, 0.014, Math.PI * 1.1, Math.PI * 1.9, 10),
      DEEP,
      0.007,
    );
};

/** The printer: budding yeast. A cream blob with its bud stuck halfway out the top. */
const blobPrinter: Drawing = (pen) => {
  const [w, h] = [1.05, 0.95];
  shadow(pen, 0.38);
  const BODY = '#f6dd94';
  const DEEP = '#d6a448';
  // The bud: a little copy of the body, stuck coming out of the top.
  const bud = new Path2D();
  bud.addPath(
    gumdrop(0.42, 0.42),
    new DOMMatrix().translateSelf(0.12, up(0.06, h) - GROUND - 0.06).rotateSelf(-18),
  );
  shaded(pen, bud, BODY);
  shaded(pen, gumdrop(w, h), BODY);
  // The neck where it's stuck, and the bud scars of every copy before.
  mark(
    pen,
    arcPoints(0.1, up(0.04, h), 0.09, 0.03, Math.PI * 1.05, Math.PI * 1.95, 12),
    DEEP,
    0.009,
  );
  for (const [x, y] of [
    [-0.2, -0.36],
    [0.2, -0.42],
    [-0.05, -0.47],
  ] as const)
    mark(pen, closed(ring(x, up(y, h), oval(0.03, 0.022), 12)), DEEP, 0.007);
  face(pen, 0, up(-0.16, h), { eyes: 'squeeze', mouth: 'wobble', blush: '#eeae7a', apart: 0.08 });
  // A drop of sweat.
  pen.solid(
    blob([
      [-0.27, up(-0.02, h)],
      [-0.295, up(-0.09, h)],
      [-0.27, up(-0.11, h)],
      [-0.245, up(-0.09, h)],
    ]),
    '#bfe6f6',
  );
  // PAPER JAM.
  pen.at(
    0.24,
    up(-0.34, h),
    () => {
      const note = new Path2D();
      note.rect(-0.08, -0.05, 0.16, 0.1);
      pen.solid(note, '#f5e27a');
      pen.text('PAPER', 0, 0.018, 0.03);
      pen.text('JAM', 0, -0.022, 0.034);
    },
    -0.12,
  );
};

/** One half of the printer in the game: the same cream blob, straining to finish dividing. */
const blobPrinterHalf: Drawing = (pen) => {
  const [w, h] = [1.0, 0.95];
  shadow(pen, 0.36);
  const BODY = '#f6dd94';
  const DEEP = '#d6a448';
  shaded(pen, gumdrop(w, h), BODY);
  for (const [x, y] of [
    [-0.2, -0.36],
    [0.2, -0.42],
  ] as const)
    mark(pen, closed(ring(x, up(y, h), oval(0.03, 0.022), 12)), DEEP, 0.007);
  face(pen, 0, up(-0.16, h), { eyes: 'squeeze', mouth: 'wobble', blush: '#eeae7a', apart: 0.08 });
  pen.solid(
    blob([
      [-0.27, up(-0.02, h)],
      [-0.295, up(-0.09, h)],
      [-0.27, up(-0.11, h)],
      [-0.245, up(-0.09, h)],
    ]),
    '#bfe6f6',
  );
};

/** Steve: Chlamydomonas. Green, one flagellum left, a plaster where the other was. */
const blobSteve: Drawing = (pen) => {
  const [w, h] = [0.95, 1.0];
  shadow(pen, 0.34);
  const BODY = '#c6e8a2';
  const DEEP = '#74b450';
  const top = up(0.1, h);
  pen.solid(
    strand([0.04, top - 0.02], [0.12, top + 0.14], [0.3, top + 0.12], 0.024, 0.012),
    DEEP,
    false,
  );
  shaded(pen, gumdrop(w, h), BODY);
  // His cup-shaped chloroplast, a red eyespot, and a crease from being crumpled.
  mark(pen, arcPoints(0, up(-0.3, h), 0.22, 0.17, Math.PI * 1.05, Math.PI * 1.95, 24), DEEP, 0.012);
  pen.solid(circle(0.2, up(-0.06, h), 0.022), '#e0505a', false);
  mark(
    pen,
    [
      [-0.24, up(-0.3, h)],
      [-0.18, up(-0.36, h)],
      [-0.22, up(-0.42, h)],
    ],
    DEEP,
    0.006,
  );
  // The plaster, where the other flagellum was.
  pen.at(
    -0.06,
    top - 0.015,
    () => {
      const plaster = new Path2D();
      plaster.roundRect(-0.06, -0.022, 0.12, 0.044, 0.02);
      pen.solid(plaster, '#f3d2b0');
      mark(
        pen,
        [
          [-0.018, 0],
          [0.018, 0],
        ],
        '#d8a888',
        0.006,
      );
    },
    0.35,
  );
  face(pen, 0, up(-0.16, h), { eyes: 'wink', mouth: 'wobble', blush: '#a0cc78', apart: 0.07 });
};

/** Lyso: a lysosome. Calm violet, with little chomping enzymes inside, leaning on his mop. */
const blobLyso: Drawing = (pen) => {
  const [w, h] = [0.98, 0.94];
  shadow(pen, 0.36);
  const BODY = '#c8a6ec';
  const PALE = '#e8d8f8';
  // His mop, leaning behind him.
  pen.solid(
    strand([0.4, GROUND + 0.02], [0.37, up(-0.1, h)], [0.33, up(0.12, h)], 0.03, 0.026),
    '#b08a5a',
  );
  pen.solid(
    blob([
      [0.32, GROUND + 0.06],
      [0.48, GROUND + 0.06],
      [0.52, GROUND - 0.005],
      [0.28, GROUND - 0.005],
    ]),
    '#e8e0d0',
  );
  shaded(pen, gumdrop(w, h), BODY);
  // Enzymes: little open mouths, chomping.
  for (const [x, y, a] of [
    [-0.18, -0.36, 0.3],
    [0.16, -0.4, 2.4],
    [-0.02, -0.46, 4.2],
  ] as const) {
    const cx = x;
    const cyy = up(y, h);
    const chomp = new Path2D();
    chomp.moveTo(cx, cyy);
    chomp.arc(cx, cyy, 0.035, a + 0.5, a + Math.PI * 2 - 0.5);
    chomp.closePath();
    pen.solid(chomp, PALE, false);
  }
  face(pen, 0, up(-0.16, h), { eyes: 'sleepy', blush: '#b688dc', apart: 0.075 });
};

/** Lumi: a dinoflagellate. Glowing teal, a groove round her waist, a lantern horn and a star. */
const blobLumi: Drawing = (pen) => {
  const [w, h] = [0.92, 1.05];
  shadow(pen, 0.33);
  const BODY = '#9fe6dc';
  const DEEP = '#4fb0a4';
  const cy = up(-0.22, h);
  for (const [r, alpha] of [
    [0.5, 0.07],
    [0.42, 0.09],
    [0.35, 0.11],
  ] as const)
    pen.solid(circle(0, cy, r), `rgba(246, 230, 140, ${alpha})`, false);
  // Her horn, with the lantern on the tip, and a trailing flagellum.
  const top = up(0.1, h);
  pen.solid(strand([0, top - 0.04], [0.0, top + 0.04], [0.02, top + 0.1], 0.06, 0.03), BODY);
  pen.solid(circle(0.02, top + 0.11, 0.032), '#f6e27a');
  pen.solid(
    strand([0.18, GROUND + 0.06], [0.34, GROUND + 0.02], [0.44, GROUND + 0.1], 0.02, 0.01),
    DEEP,
    false,
  );
  shaded(pen, gumdrop(w, h), BODY);
  // The groove round her waist, a flagellum rippling along it.
  const gy = up(-0.3, h);
  mark(
    pen,
    arcPoints(0, gy, 0.33 * w, 0.045, Math.PI * 1.03, Math.PI * 1.97, 30),
    mix(BODY, DEEP, 0.45),
    0.045,
  );
  const whip: Vec[] = [];
  for (let k = 0; k <= 40; k++) {
    const a = Math.PI * (1.05 + (0.9 * k) / 40);
    whip.push([Math.cos(a) * 0.32 * w, gy + Math.sin(a) * 0.045 + Math.sin(k * 1.2) * 0.01]);
  }
  mark(pen, whip, DEEP, 0.007);
  // Two armour plate seams, and her security star.
  mark(
    pen,
    [
      [-0.12, up(-0.38, h)],
      [-0.1, up(-0.5, h)],
    ],
    DEEP,
    0.007,
  );
  mark(
    pen,
    [
      [0.12, up(-0.38, h)],
      [0.11, up(-0.5, h)],
    ],
    DEEP,
    0.007,
  );
  const star = new Path2D();
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + (k / 10) * Math.PI * 2;
    const rr = k % 2 ? 0.017 : 0.038;
    const x = 0.2 + Math.cos(a) * rr;
    const y = up(-0.42, h) + Math.sin(a) * rr;
    if (k === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  star.closePath();
  pen.solid(star, '#f0cf60');
  face(pen, 0, up(-0.16, h), { blush: '#7cc8bc', apart: 0.075 });
};

/**
 * Barb, reception: a barnacle. Her whole self is her shell: a soft coral dome of plates
 * fanning out from the bottom, with her face right on it. Reading glasses, on a chain.
 */
const blobBarb: Drawing = (pen) => {
  shadow(pen, 0.36);
  const SHELL = '#ee8e72';
  const DEEP = '#c8614a';
  const LIT = '#f8b8a0';
  // Sitting right on the ground (no feet, no legs: just shell).
  const cy = -0.33;
  const [rx, ry] = [0.4, 0.28];
  const LOBES = 5;
  /** Lobe centres: a fan across the top, from one side round to the other. */
  const lobeAt = (k: number): number => Math.PI * (0.06 + (0.88 * (k + 0.5)) / LOBES);
  // The shell: a wide dome, its top edge in soft lobes (one per plate), its bottom
  // nearly flat.
  const r = (a: number): number => {
    const up = Math.sin(a) > 0;
    let lobes = 0;
    if (up) for (let k = 0; k < LOBES; k++) lobes += 0.04 * bump(a, lobeAt(k), 0.14);
    return oval(rx, up ? ry : ry * 0.82)(a) + lobes;
  };
  shaded(pen, blob(ring(0, cy, r, 60)), SHELL);
  // The plates: grooves fanning out from the bottom between the lobes, and a glossy
  // highlight on each.
  const hinge: Vec = [0, cy - ry * 0.8];
  for (let k = 1; k < LOBES; k++) {
    const a = Math.PI * (0.06 + (0.88 * k) / LOBES);
    const edge: Vec = [Math.cos(a) * r(a) * 0.93, cy + Math.sin(a) * r(a) * 0.93];
    const from: Vec = [
      hinge[0] + (edge[0] - hinge[0]) * 0.55,
      hinge[1] + (edge[1] - hinge[1]) * 0.55,
    ];
    mark(pen, [from, edge], DEEP, 0.012);
  }
  for (let k = 0; k < LOBES; k++) {
    const a = lobeAt(k);
    const x = Math.cos(a) * r(a) * 0.74;
    const y = cy + Math.sin(a) * r(a) * 0.74;
    pen.solid(ellipse(x, y, 0.026, 0.06, a - Math.PI / 2), LIT, false);
  }
  // Her face, low on the shell, and her reading glasses on a chain.
  const fy = cy - 0.08;
  face(pen, 0, fy, { blush: '#e0604c', apart: 0.08, mouth: 'smile' });
  for (const side of [-1, 1])
    pen.line(
      closed(ring(side * 0.092, fy - 0.004, oval(0.052, 0.04), 18)).reduce(
        (path, [x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y), path),
        new Path2D(),
      ),
      2,
    );
  pen.line(curve([-0.04, fy + 0.004], [0, fy + 0.016], [0.04, fy + 0.004]), 2);
  mark(
    pen,
    arcPoints(0, fy - 0.02, 0.15, 0.09, Math.PI * 1.05, Math.PI * 1.95, 18),
    '#c8a860',
    0.006,
  );
};

/**
 * The leaf shuttle: a by-the-wind sailor (Velella). A round blue jelly of a bell with a
 * wavy, flared rim, freckles, long wavy tentacles hanging underneath, and (being a
 * sailor) a little white sailor's cap.
 */
const blobVelella: Drawing = (pen) => {
  const BODY = '#7ea8ec';
  const DEEP = '#4a72c0';
  const TENTACLE = '#8fa6ea';
  const cy = -0.02;
  const [rx, ry] = [0.36, 0.3];
  const rim = -0.215;
  // No ground shadow: it floats.
  // A little smaller than the frame, so the cap fits.
  pen.at(
    0,
    -0.07,
    () => {
      // Long wavy tentacles, from under the rim nearly to the ground.
      const wavy = (x0: number, phase: number, len: number): Path2D => {
        const left: Vec[] = [];
        const right: Vec[] = [];
        const n = 24;
        for (let k = 0; k <= n; k++) {
          const t = k / n;
          const y = rim + 0.02 - t * len;
          const x = x0 + Math.sin(t * Math.PI * 2.2 + phase) * 0.035 * (0.4 + t);
          const half = (0.064 - t * 0.026) / 2;
          left.push([x - half, y]);
          right.push([x + half, y]);
        }
        const path = new Path2D();
        left.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
        const [tx, ty] = left[n] ?? [x0, rim];
        path.arc(tx + 0.015, ty, 0.015, Math.PI, 0, false);
        for (let k = n; k >= 0; k--) {
          const [x, y] = right[k] ?? [x0, rim];
          path.lineTo(x, y);
        }
        path.closePath();
        return path;
      };
      for (const [x, phase, len] of [
        [-0.27, 0.3, 0.24],
        [-0.16, 2.1, 0.29],
        [-0.05, 1.0, 0.27],
        [0.06, 2.8, 0.3],
        [0.17, 0.6, 0.28],
        [0.28, 1.8, 0.23],
      ] as const)
        pen.solid(wavy(x, phase, len), TENTACLE);
      // The bell: a round dome, its sides flaring out into a wavy rim.
      const points: Vec[] = [];
      for (let k = 0; k <= 8; k++) {
        const a = Math.PI / 2 + (k / 8) * (Math.PI / 2);
        points.push([Math.cos(a) * rx, cy + Math.sin(a) * ry]);
      }
      points.push([-0.375, -0.13], [-0.43, rim + 0.01], [-0.4, rim - 0.035]);
      const waves = 5;
      for (let k = 1; k < waves * 2; k++) {
        const x = -0.4 + (0.8 * k) / (waves * 2);
        points.push([x, rim - (k % 2 ? 0.005 : 0.03)]);
      }
      points.push([0.4, rim - 0.035], [0.43, rim + 0.01], [0.375, -0.13]);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * (Math.PI / 2);
        points.push([Math.cos(a) * rx, cy + Math.sin(a) * ry]);
      }
      shaded(pen, blob(points), BODY);
      // Freckles, here and there.
      for (const [x, y] of [
        [-0.2, 0.16],
        [0.12, 0.22],
        [0.25, 0.08],
        [-0.28, -0.02],
        [0.3, -0.1],
        [-0.08, 0.25],
      ] as const)
        pen.solid(circle(x, y, 0.011), mix(BODY, DEEP, 0.45), false);
      face(pen, 0, -0.07, { blush: '#c0b0f0', apart: 0.1, mouth: 'smile' });
      // A little white sailor's cap, perched at an angle: a dome in an upturned brim.
      pen.at(
        0.05,
        cy + ry - 0.02,
        () => {
          pen.solid(ellipse(0, 0.05, 0.17, 0.035), '#d8dde4');
          const dome = new Path2D();
          dome.ellipse(0, 0.05, 0.1, 0.1, 0, Math.PI, 0, true);
          dome.closePath();
          pen.solid(dome, '#fbfbf8');
          pen.solid(ellipse(0.04, 0.1, 0.025, 0.035, 0.4), '#e6e9ee', false);
          const band = new Path2D();
          band.moveTo(-0.17, 0.05);
          band.ellipse(0, 0.05, 0.17, 0.035, 0, Math.PI, 0, true);
          band.lineTo(0.135, -0.045);
          band.quadraticCurveTo(0, -0.075, -0.135, -0.045);
          band.closePath();
          pen.solid(band, '#f6f6f2');
          mark(
            pen,
            [
              [0.1, 0.02],
              [0.09, -0.04],
            ],
            '#dfe3e8',
            0.02,
          );
        },
        -0.18,
      );
    },
    0,
    0.9,
  );
};

/**
 * A guard cell (stoma security): tall and leafy green, with the thick inner wall guard
 * cells really have (the side that faces the pore) as a darker curve, a peaked security
 * cap and a badge. The night pair are the same job, slumped: at night guard cells lose
 * water and go limp (that's how a stoma shuts), so they're squat and droopy, a dusky
 * green, with a moon on the cap and a thermos of coffee.
 */
function guardCell(night: boolean): Drawing {
  return (pen) => {
    const [w, h] = night ? [0.96, 0.9] : [0.86, 1.12];
    shadow(pen, night ? 0.36 : 0.32);
    const BODY = night ? '#8fb89a' : '#9fd27a';
    const DEEP = night ? '#55806a' : '#5f9a46';
    shaded(pen, gumdrop(w, h), BODY);
    // The thick inner wall, curving down one side like a kidney's dip.
    mark(
      pen,
      arcPoints(0.3, up(-0.3, h), 0.09, 0.2, Math.PI * 0.62, Math.PI * 1.38, 22),
      DEEP,
      0.022,
    );
    freckles(pen, -0.18, up(-0.42, h), DEEP);
    face(pen, 0, up(-0.16, h), { blush: night ? '#d898a8' : '#e8a0a0', apart: 0.07 });
    // The cap: a navy crown and a peak, with a gold star (a moon, at night).
    const top = up(0.1, h);
    pen.solid(
      blob([
        [-0.2, top - 0.06],
        [-0.17, top + 0.04],
        [0, top + 0.08],
        [0.17, top + 0.04],
        [0.2, top - 0.06],
      ]),
      night ? '#2c3460' : '#3c4a78',
    );
    pen.solid(ellipse(0.06, top - 0.07, 0.17, 0.035, -0.05), night ? '#1f2546' : '#2c3658');
    if (night) {
      pen.solid(circle(0, top + 0.01, 0.028), '#f0cf60', false);
      pen.solid(circle(0.014, top + 0.018, 0.024), '#2c3460', false);
    } else {
      pen.solid(circle(0, top + 0.01, 0.024), '#f0cf60');
    }
    // Badge.
    pen.at(0.16, up(-0.38, h), () => {
      const badge = new Path2D();
      badge.roundRect(-0.045, -0.03, 0.09, 0.06, 0.012);
      pen.solid(badge, '#f3eee2');
      mark(
        pen,
        [
          [-0.025, 0.005],
          [0.025, 0.005],
        ],
        '#9a8e98',
        0.008,
      );
    });
    if (night) {
      // A thermos of coffee at his side, steaming.
      pen.at(-0.42, up(-0.72, h), () => {
        const flask = new Path2D();
        flask.roundRect(-0.045, -0.08, 0.09, 0.16, 0.02);
        pen.solid(flask, '#c84c5a');
        const cup = new Path2D();
        cup.rect(-0.035, 0.075, 0.07, 0.03);
        pen.solid(cup, '#e8e0d0');
        mark(
          pen,
          [
            [-0.01, 0.12],
            [0.01, 0.15],
            [-0.005, 0.18],
          ],
          '#b8b0b8',
          0.008,
        );
      });
    }
  };
}
const blobGuard = guardCell(false);
const blobGuardNight = guardCell(true);

/** A chloroplast: a deep-green blob with stacks of grana (green coins) showing inside. */
function chloroplast(lead: boolean): Drawing {
  return (pen) => {
    const [w, h] = [1.05, 0.86];
    shadow(pen, 0.38);
    const BODY = '#7cc45a';
    const DEEP = '#3f8a34';
    shaded(pen, gumdrop(w, h), BODY);
    // Grana: little stacks of thylakoid discs, three of them.
    for (const [x, y] of [
      [-0.2, -0.36],
      [0.0, -0.44],
      [0.2, -0.36],
    ] as const)
      for (let k = 0; k < 3; k++)
        pen.solid(ellipse(x, up(y, h) + k * 0.026, 0.045, 0.014), mix(BODY, DEEP, 0.7), false);
    face(pen, 0, up(-0.15, h), { blush: '#f0b0a0', apart: 0.08, mouth: lead ? 'grin' : 'smile' });
    if (!lead) return;
    // Chlo's headset: a band over the top, an earpiece, a mic by her mouth.
    const top = up(0.1, h);
    mark(
      pen,
      arcPoints(0, top - 0.1, 0.3, 0.12, Math.PI * 0.05, Math.PI * 0.95, 22),
      '#3e3a4a',
      0.016,
    );
    pen.solid(ellipse(0.31, top - 0.12, 0.035, 0.05), '#3e3a4a');
    mark(
      pen,
      [
        [0.31, top - 0.16],
        [0.24, up(-0.22, h)],
        [0.11, up(-0.22, h)],
      ],
      '#3e3a4a',
      0.01,
    );
    pen.solid(circle(0.095, up(-0.22, h), 0.018), '#3e3a4a');
  };
}
const blobChlo = chloroplast(true);
const blobChloro = chloroplast(false);

/**
 * Euglena: green like a plant (it photosynthesises) but it swims and eats like an
 * animal. Slender, bright green, a red eyespot up top, little chloroplast specks, and a
 * long wavy flagellum.
 */
const blobEuglena: Drawing = (pen) => {
  const [w, h] = [0.78, 1.12];
  shadow(pen, 0.28);
  const BODY = '#a6dc7e';
  const DEEP = '#5f9a4a';
  const top = up(0.1, h);
  // The flagellum: a long wave out of the top, behind her.
  const whip: Vec[] = [];
  for (let k = 0; k <= 30; k++) {
    const t = k / 30;
    whip.push([0.04 + t * 0.32, top - 0.02 + t * 0.1 + Math.sin(t * Math.PI * 3) * 0.04]);
  }
  mark(pen, whip, DEEP, 0.016);
  shaded(pen, gumdrop(w, h), BODY);
  for (const [x, y] of [
    [-0.16, -0.36],
    [0.14, -0.42],
    [-0.02, -0.48],
    [0.18, -0.28],
  ] as const)
    pen.solid(ellipse(x, up(y, h), 0.03, 0.018, 0.4), mix(BODY, DEEP, 0.55), false);
  // Her red eyespot, just under the top.
  pen.solid(circle(0.07, top - 0.09, 0.026), '#e04a3a');
  face(pen, 0, up(-0.17, h), { blush: '#f0a0a0', apart: 0.068 });
};

// ---- Act 3: the fish's bloodstream ----

/** A rectangle centred on (cx, cy). */
function rect(cx: number, cy: number, w: number, h: number): Path2D {
  const p = new Path2D();
  p.rect(cx - w / 2, cy - h / 2, w, h);
  return p;
}

/** Little dark sunglasses over the eyes (Security, and the consultant). */
function shades(pen: DecalPen, y: number, apart: number, r: number): void {
  for (const side of [-1, 1]) {
    const lens = new Path2D();
    lens.roundRect(side * apart - r, y - r * 0.7, r * 2, r * 1.4, r * 0.5);
    pen.solid(lens, '#2a2533');
    pen.solid(
      ellipse(side * apart - r * 0.35, y + r * 0.25, r * 0.3, r * 0.15, -0.3),
      '#7a7488',
      false,
    );
  }
  mark(
    pen,
    [
      [-apart + r, y + 0.005],
      [apart - r, y + 0.005],
    ],
    '#2a2533',
    0.012,
  );
}

/** A little tie, hanging from (0, y). */
function necktie(pen: DecalPen, x: number, y: number, color: string, size = 1): void {
  const s = size;
  pen.solid(
    blob([
      [x - 0.025 * s, y],
      [x + 0.025 * s, y],
      [x + 0.012 * s, y - 0.03 * s],
    ]),
    color,
  );
  pen.solid(
    blob([
      [x - 0.014 * s, y - 0.03 * s],
      [x + 0.014 * s, y - 0.03 * s],
      [x + 0.03 * s, y - 0.12 * s],
      [x, y - 0.15 * s],
      [x - 0.03 * s, y - 0.12 * s],
    ]),
    color,
  );
}

/** A clip-on name badge, with a word on it (or just a line). */
function nameBadge(pen: DecalPen, x: number, y: number, word?: string, tilt = 0): void {
  pen.at(
    x,
    y,
    () => {
      const card = new Path2D();
      card.roundRect(-0.06, -0.035, 0.12, 0.07, 0.012);
      pen.solid(card, '#f3eee2');
      if (word) pen.text(word, 0, -0.002, 0.045, 'center', 0.1);
      else
        mark(
          pen,
          [
            [-0.03, 0.005],
            [0.03, 0.005],
          ],
          '#9a8e98',
          0.008,
        );
    },
    tilt,
  );
}

/**
 * Mac, Head of Security: a macrophage. Big, pale lilac (he engulfs people), sunglasses on indoors, a headset, a badge.
 */
const blobMac: Drawing = (pen) => {
  const [w, h] = [1.16, 0.98];
  shadow(pen, 0.42);
  const BODY = '#cdb8ec';
  const DEEP = '#8e76c0';
  shaded(pen, gumdrop(w, h), BODY);
  freckles(pen, -0.2, up(-0.45, h), mix(BODY, DEEP, 0.5));
  freckles(pen, 0.22, up(-0.36, h), mix(BODY, DEEP, 0.4));
  const fy = up(-0.16, h);
  face(pen, 0, fy, { mouth: 'flat', blush: '#b89ad8', apart: 0.08 });
  shades(pen, fy + 0.012, 0.092, 0.05);
  // His headset: a band over the top, an earpiece, a little mic.
  const top = up(0.1, h);
  mark(
    pen,
    arcPoints(0, top - 0.09, 0.3, 0.12, Math.PI * 0.08, Math.PI * 0.92, 24),
    '#3a3446',
    0.016,
  );
  pen.solid(circle(0.3, top - 0.08, 0.035), '#3a3446');
  mark(
    pen,
    [
      [0.3, top - 0.09],
      [0.24, fy - 0.08],
      [0.14, fy - 0.1],
    ],
    '#3a3446',
    0.01,
  );
  pen.solid(circle(0.13, fy - 0.1, 0.016), '#3a3446');
  nameBadge(pen, -0.2, up(-0.42, h));
};

/**
 * Ruby, courier: a fish's red blood cell, so an oval with a nucleus in the middle (fish
 * keep theirs). Plump, red, out of breath, a courier bag across her front.
 */
const blobRuby: Drawing = (pen) => {
  const [w, h] = [1.06, 0.72];
  shadow(pen, 0.38);
  const BODY = '#ec5a66';
  const DEEP = '#a8283c';
  shaded(pen, gumdrop(w, h), BODY);
  // Her nucleus, a darker oval low on her middle.
  pen.solid(ellipse(-0.14, up(-0.42, h), 0.08, 0.055, 0.2), mix(BODY, DEEP, 0.55), false);
  // The courier bag: a strap across, and the bag at her side.
  mark(
    pen,
    [
      [-0.28, up(-0.05, h)],
      [0.0, up(-0.3, h)],
      [0.24, up(-0.48, h)],
    ],
    '#6a4a3a',
    0.022,
  );
  const bag = new Path2D();
  bag.roundRect(0.18, up(-0.6, h), 0.18, 0.13, 0.03);
  pen.solid(bag, '#c8a070');
  pen.solid(rect(0.27, up(-0.505, h), 0.18, 0.03), '#a8805a', false);
  face(pen, 0, up(-0.17, h), { mouth: 'o', blush: '#ffb0b8', apart: 0.08 });
};

/** A platelet: a tiny pale chip of a cell. Facilities, but for leaks. A tiny hard hat. */
const blobPlatelet: Drawing = (pen) => {
  const [w, h] = [0.86, 0.66];
  shadow(pen, 0.3);
  const BODY = '#f6dca0';
  shaded(pen, gumdrop(w, h), BODY);
  freckles(pen, 0.14, up(-0.42, h), '#d8b070');
  face(pen, 0, up(-0.18, h), { eyes: 'sleepy', blush: '#f0a080', apart: 0.07 });
  // The hard hat.
  const top = up(0.1, h);
  pen.solid(
    blob([
      [-0.17, top - 0.04],
      [-0.13, top + 0.05],
      [0, top + 0.08],
      [0.13, top + 0.05],
      [0.17, top - 0.04],
    ]),
    '#f0a030',
  );
  pen.solid(ellipse(0, top - 0.05, 0.22, 0.03), '#d88820');
};

/**
 * The consultant in the line-up: a bacterium. Rod-shaped (tall and narrow), yellow-green,
 * a little whip of a flagellum, a tie, and a hand-written badge that says SELF. Too keen.
 */
const blobBacterium: Drawing = (pen) => {
  const [w, h] = [0.66, 1.2];
  shadow(pen, 0.26);
  const BODY = '#d4dc84';
  const DEEP = '#8e9a40';
  pen.solid(
    strand([0.2, GROUND + 0.08], [0.36, GROUND + 0.02], [0.44, GROUND + 0.12], 0.02, 0.01),
    DEEP,
    false,
  );
  shaded(pen, gumdrop(w, h), BODY);
  face(pen, 0, up(-0.14, h), { mouth: 'grin', blush: '#e0b060', apart: 0.065 });
  necktie(pen, 0, up(-0.27, h), '#4a6ac0', 1.1);
  nameBadge(pen, 0.12, up(-0.42, h), 'SELF', -0.2);
};

/**
 * The night intruder: a virus, here to "help you scale". Not really a cell at all: a
 * purple capsule bristling with little knobbed spikes, sunglasses, a tie, a clipboard.
 */
const blobVirus: Drawing = (pen) => {
  const [w, h] = [0.92, 0.94];
  shadow(pen, 0.34);
  const BODY = '#b98ad8';
  const DEEP = '#6a3a90';
  // Spikes, all round the top, each with a knob.
  for (const [x, y] of rim(w, h, Math.PI * 0.05, Math.PI * 0.95, 7)) {
    const cx = x * 1.18;
    const cy = up(-0.22, h) + (y - up(-0.22, h)) * 1.18;
    mark(
      pen,
      [
        [x * 0.95, up(-0.22, h) + (y - up(-0.22, h)) * 0.95],
        [cx, cy],
      ],
      DEEP,
      0.014,
    );
    pen.solid(circle(cx, cy, 0.026), DEEP);
  }
  shaded(pen, gumdrop(w, h), BODY);
  const fy = up(-0.15, h);
  face(pen, 0, fy, { mouth: 'grin', blush: '#a070c8', apart: 0.075 });
  shades(pen, fy + 0.012, 0.085, 0.045);
  necktie(pen, 0, up(-0.3, h), '#2a2533');
  // The clipboard, held to one side.
  pen.at(
    0.36,
    up(-0.45, h),
    () => {
      const board = new Path2D();
      board.roundRect(-0.07, -0.09, 0.14, 0.18, 0.015);
      pen.solid(board, '#b08a5a');
      pen.solid(rect(0, -0.01, 0.1, 0.13), '#f6f1e6');
      pen.solid(rect(0, 0.085, 0.05, 0.02), '#7a7488');
    },
    0.2,
  );
};

/**
 * Sales: a muscle cell. Long, pink, striped across (that's what muscle looks like up
 * close), a tie loosened, worn out by mid-afternoon.
 */
const blobSales: Drawing = (pen) => {
  const [w, h] = [1.28, 0.8];
  shadow(pen, 0.44);
  const BODY = '#f0949a';
  const DEEP = '#b8505e';
  shaded(pen, gumdrop(w, h), BODY);
  // The stripes: thin bands across, like muscle under a microscope.
  for (let k = 0; k < 7; k++) {
    const x = -0.34 + k * 0.113;
    mark(
      pen,
      [
        [x, up(-0.5, h)],
        [x + 0.01, up(-0.3, h)],
        [x, up(-0.06, h)],
      ],
      mix(BODY, DEEP, 0.6),
      0.018,
    );
  }
  face(pen, 0, up(-0.18, h), { eyes: 'sleepy', mouth: 'wobble', blush: '#e06a78', apart: 0.085 });
  necktie(pen, 0.04, up(-0.3, h), '#3a3a6a');
};

/**
 * A white blood cell (a neutrophil): pale lilac, its nucleus showing through in three
 * lobes, and fine specks (granules) all over. Security, like Mac, but junior.
 */
const blobNeutrophil: Drawing = (pen) => {
  const [w, h] = [0.98, 0.96];
  shadow(pen, 0.34);
  const BODY = '#ddd0f2';
  const DEEP = '#8e70c4';
  shaded(pen, gumdrop(w, h), BODY);
  for (const [x, y, r] of [
    [-0.12, -0.42, 0.065],
    [0.0, -0.48, 0.07],
    [0.13, -0.42, 0.062],
  ] as const)
    pen.solid(circle(x, up(y, h), r), mix(BODY, DEEP, 0.55), false);
  freckles(pen, -0.2, up(-0.3, h), mix(BODY, DEEP, 0.35));
  freckles(pen, 0.22, up(-0.28, h), mix(BODY, DEEP, 0.35));
  face(pen, 0, up(-0.16, h), { blush: '#c8a8e8', apart: 0.075 });
};

/**
 * A nerve cell: cream, a few branching dendrites reaching up off its head like antlers,
 * and its long axon trailing off behind. IT, basically.
 */
const blobNerve: Drawing = (pen) => {
  const [w, h] = [0.9, 0.92];
  shadow(pen, 0.32);
  const BODY = '#f2dfae';
  const DEEP = '#b08a4a';
  const top = up(0.1, h);
  for (const [x, lean] of [
    [-0.12, -0.12],
    [0.12, 0.12],
  ] as const) {
    const stem: Vec[] = [
      [x, top - 0.04],
      [x + lean * 0.5, top + 0.08],
      [x + lean, top + 0.14],
    ];
    mark(pen, stem, DEEP, 0.026);
    mark(
      pen,
      [
        [x + lean * 0.5, top + 0.08],
        [x + lean * 0.5 - Math.sign(lean) * 0.05, top + 0.16],
      ],
      DEEP,
      0.018,
    );
  }
  pen.solid(
    strand([0.2, GROUND + 0.06], [0.36, GROUND + 0.0], [0.48, GROUND + 0.05], 0.03, 0.014),
    DEEP,
    false,
  );
  shaded(pen, gumdrop(w, h), BODY);
  freckles(pen, -0.16, up(-0.42, h), mix(BODY, DEEP, 0.4));
  face(pen, 0, up(-0.16, h), { blush: '#e8a888', apart: 0.07 });
};

/**
 * Tik, Head of Expansion: Tiktaalik, a lobe-finned fish, side on and facing right. A long
 * flat head with its eyes up on top, a wide grin, a cream belly and jaw, a salmon body
 * with gill marks on the neck, two pink lobed fins planted on the sand like feet (very
 * nearly legs), and a long tail tapering off behind with a pink fin along it.
 */
const blobTik: Drawing = (pen) => {
  shadow(pen, 0.46, 0.02);
  const BODY = '#ee8a62';
  const DEEP = '#b8583e';
  const BELLY = '#f8dcaa';
  const FIN = '#f08aa0';
  const FIN_DEEP = '#c05a78';
  /**
   * A lobe fin (not a leg, yet): a fleshy lobe propping him up, ending in a fan of pink
   * fin rays swept back along the sand. No toes.
   */
  const limb = (x: number, color: string, ray: string, far: boolean): void => {
    // The lobe, lying back from his body; the fan opens out from its tip.
    pen.solid(ellipse(x - 0.015, GROUND + 0.06, 0.075, 0.036, 0.7), color);
    const base: [number, number] = [x - 0.065, GROUND + 0.018];
    const fan = new Path2D();
    fan.moveTo(base[0], base[1]);
    fan.arc(base[0], base[1], 0.12, Math.PI * 0.84, Math.PI * 1.04);
    fan.closePath();
    pen.solid(fan, ray);
    if (!far)
      for (const t of [0.89, 0.94, 0.99]) {
        const a = Math.PI * t;
        mark(
          pen,
          [
            [base[0] + Math.cos(a) * 0.025, base[1] + Math.sin(a) * 0.025],
            [base[0] + Math.cos(a) * 0.11, base[1] + Math.sin(a) * 0.11],
          ],
          FIN_DEEP,
          0.006,
        );
      }
  };
  // The far-side fins, behind everything.
  limb(0.27, mix(BODY, DEEP, 0.45), mix(FIN, FIN_DEEP, 0.5), true);
  limb(-0.1, mix(BODY, DEEP, 0.45), mix(FIN, FIN_DEEP, 0.5), true);
  // A short fat tail, curling up behind, a pink fin along it.
  pen.solid(strand([-0.24, -0.44], [-0.46, -0.54], [-0.5, -0.36], 0.15, 0.06), FIN);
  pen.solid(strand([-0.22, -0.38], [-0.42, -0.47], [-0.47, -0.33], 0.17, 0.05), BODY);
  // One chubby round body, the head bulging out of the front of it.
  const body = blob([
    [-0.3, -0.34],
    [-0.22, -0.18],
    [-0.05, -0.09],
    [0.15, -0.09],
    [0.32, -0.15],
    [0.45, -0.24],
    [0.5, -0.34],
    [0.45, -0.43],
    [0.3, -0.48],
    [0.05, -0.5],
    [-0.2, -0.48],
    [-0.31, -0.43],
  ]);
  shaded(pen, body, BODY);
  // The cream belly and chin.
  pen.solid(
    blob([
      [0.46, -0.4],
      [0.3, -0.43],
      [0.05, -0.445],
      [-0.2, -0.43],
      [-0.22, -0.47],
      [0.05, -0.495],
      [0.3, -0.475],
    ]),
    BELLY,
    false,
  );
  // Gill marks on his neck, and freckles on his back.
  for (const gx of [0.1, 0.16, 0.22])
    mark(
      pen,
      [
        [gx - 0.012, -0.2],
        [gx + 0.012, -0.28],
        [gx - 0.004, -0.36],
      ],
      DEEP,
      0.013,
    );
  freckles(pen, -0.12, -0.22, mix(BODY, DEEP, 0.55));
  // The near fins.
  limb(0.31, BODY, FIN, false);
  limb(-0.06, BODY, FIN, false);
  // Eyes up on top of his head, and a wide grin along the front.
  face(pen, 0.33, -0.16, { blush: '#f4a08a', apart: 0.05, mouth: 'none' });
  const grin = MOOD === 'sad' ? -0.012 : MOOD === 'happy' || MOOD === 'smug' ? 0.02 : 0.008;
  if (MOOD === 'surprised') pen.solid(ellipse(0.44, -0.34, 0.028, 0.022), '#4a2c44', false);
  else pen.line(curve([0.495, -0.33], [0.42, -0.355 - grin], [0.32, -0.32 + grin]), 2.6);
};

/**
 * The Founder, the CEO: a cyanobacterium, three and a half billion years old. Small and
 * teal, the stacked thylakoids (its solar panels) showing through, white bushy brows and
 * a white moustache, round spectacles, a gold tie, and a walking stick.
 */
const blobFounder: Drawing = (pen) => {
  const [w, h] = [0.98, 0.86];
  shadow(pen, 0.36);
  const BODY = '#6cc8b4';
  const DEEP = '#2c8a7e';
  const WHITE = '#f6f3ea';
  shaded(pen, gumdrop(w, h), BODY);
  // The thylakoids: layered membranes curving round inside, where light is made into food.
  for (let k = 0; k < 3; k++)
    mark(
      pen,
      arcPoints(
        -0.02,
        up(-0.44, h) + k * 0.05,
        0.24 - k * 0.03,
        0.08,
        Math.PI * 1.1,
        Math.PI * 1.9,
        20,
      ),
      mix(BODY, DEEP, 0.8),
      0.014,
    );
  const fy = up(-0.1, h);
  // Bushy white brows, and a big white moustache (under the face, so the mouth shows).
  for (const side of [-1, 1]) {
    pen.solid(ellipse(side * 0.1, fy + 0.07, 0.055, 0.022, side * -0.25), WHITE);
    pen.solid(
      blob([
        [0, fy - 0.034],
        [side * 0.06, fy - 0.03],
        [side * 0.13, fy - 0.06],
        [side * 0.12, fy - 0.09],
        [side * 0.06, fy - 0.08],
        [0, fy - 0.066],
      ]),
      WHITE,
    );
  }
  face(pen, 0, fy, { blush: '#4aa898', apart: 0.08, mouth: 'smile' });
  // Round spectacles.
  for (const side of [-1, 1])
    pen.line(
      closed(ring(side * 0.092, fy - 0.002, oval(0.05, 0.045), 18)).reduce(
        (path, [x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y), path),
        new Path2D(),
      ),
      2,
    );
  pen.line(curve([-0.042, fy + 0.006], [0, fy + 0.018], [0.042, fy + 0.006]), 2);
  necktie(pen, 0, up(-0.28, h), '#e0b040', 1.1);
  // A walking stick, a crook at the top.
  const sx = 0.36;
  mark(
    pen,
    [
      [sx, GROUND],
      [sx - 0.006, up(-0.36, h)],
      ...arcPoints(sx - 0.04, up(-0.36, h), 0.034, 0.04, 0, Math.PI, 8),
    ],
    '#8a5a34',
    0.022,
  );
};

/** The blob cast (everyone but him, Gary and Mito). */
export const BLOB_DRAWINGS = {
  hr: blobHr,
  recruiter: blobRecruiter,
  pam: blobPam,
  dennis: blobDennis,
  printer: blobPrinter,
  printerHalf: blobPrinterHalf,
  steve: blobSteve,
  lyso: blobLyso,
  lumi: blobLumi,
  barb: blobBarb,
  velella: blobVelella,
  guard: blobGuard,
  guardNight: blobGuardNight,
  chlo: blobChlo,
  chloro: blobChloro,
  euglena: blobEuglena,
  mac: blobMac,
  ruby: blobRuby,
  platelet: blobPlatelet,
  bacterium: blobBacterium,
  virus: blobVirus,
  sales: blobSales,
  neutrophil: blobNeutrophil,
  nerve: blobNerve,
  tik: blobTik,
  founder: blobFounder,
} as const;

// ---- Into the game ----

/** A drawn character: its drawing, and how it's used in the game. */
export interface Drawn {
  draw: Drawing;
  /** Model units (as the 3D characters use) per drawing unit: how big it stands. */
  scale: number;
  /** Mirror it to face the way it's going (false if it has writing on it). */
  flip?: boolean;
  /** Framing for its dialogue portrait: zoom, the height to centre on, and (for a long
   * side-on character) the x to centre on. */
  portrait?: readonly [zoom: number, centreY: number, centreX?: number];
}

/** The frame every character is drawn in (drawing units), and where the ground is in it. */
export const DRAWN_FRAME: readonly [number, number] = [1.2, 1.06];
export const DRAWN_LIFT = 0.15;
/** How far the ground is above the bottom edge of the frame. */
export const DRAWN_GROUND = GROUND + DRAWN_LIFT + DRAWN_FRAME[1] / 2;

// ---- The D1s (the overnight maintenance whack-a-mole) ----

/** The D1s' drawing units: their body is this wide and tall (see `gumdrop`). */
const D1_SIZE: Vec = [0.85, 0.95];

/** A D1's body: scorched orange after a day in the sun, mint when it's new. */
const d1Color = (fresh: boolean): string => (fresh ? '#8fdcc0' : '#eda27e');

/**
 * A D1 (the protein at the heart of photosystem II), as a coworker in the house style:
 * one soft gumdrop, standing in its hole (its bottom stays down there). Worn ones have had a day in the
 * sun: scorched orange, sleepy eyes and grumpy brows. Fresh ones are mint and
 * grinning. Whacked, either one sees stars (squeezed-shut eyes, an "o").
 */
export function d1Drawing(fresh: boolean, whacked: boolean): Drawing {
  return withFace(
    (pen) => {
      const [w, h] = D1_SIZE;
      const BODY = d1Color(fresh);
      shaded(pen, gumdrop(w, h), BODY);
      const blush = fresh ? '#f0a8a0' : '#e07a62';
      face(
        pen,
        0,
        up(-0.17, h),
        whacked
          ? { eyes: 'squeeze', mouth: 'o', blush }
          : fresh
            ? { eyes: 'dot', mouth: 'grin', blush }
            : { eyes: 'sleepy', brows: 'grumpy', mouth: 'wobble', blush },
      );
      // A name badge clipped on the front (crooked, on a worn one).
      pen.at(
        -0.12,
        up(-0.36, h),
        () => {
          const card = new Path2D();
          card.roundRect(-0.08, -0.048, 0.16, 0.096, 0.016);
          pen.solid(card, fresh ? '#f6dc7a' : '#f6f1e6');
          pen.text(fresh ? 'NEW' : 'D1', 0, -0.002, fresh ? 0.058 : 0.072, 'center', 0.14);
        },
        fresh ? 0.05 : -0.22,
      );
    },
    'neutral',
    false,
    false,
  );
}

/** Where a D1 drawing stands (its ground line), in drawing units. */
export const D1_GROUND = GROUND;
/** How wide and tall a D1's body is, in drawing units. */
export const D1_BODY: Vec = [0.69 * D1_SIZE[0] * WIDE, 0.66 * D1_SIZE[1] * SQUAT];

/** The drawing, with a mood on its face (and its eyes shut, mid-blink). */
export function withFace(draw: Drawing, mood: Mood, blink = false, withShadow = true): Drawing {
  return (pen) => {
    MOOD = mood;
    BLINK = blink;
    SHADOW = withShadow;
    try {
      draw(pen);
    } finally {
      MOOD = 'neutral';
      BLINK = false;
      SHADOW = true;
    }
  };
}

/** A character standing in its frame, pencilled, at `pxPerUnit` canvas pixels per drawing unit. */
export function drawnFrame(
  draw: Drawing,
  pxPerUnit: number,
  mood: Mood = 'neutral',
  blink = false,
): HTMLCanvasElement {
  const posed = withFace(draw, mood, blink);
  return decalCanvas(
    DRAWN_FRAME,
    (pen) => pen.at(0, DRAWN_LIFT, () => posed(pen)),
    'shapes',
    pxPerUnit,
  );
}

/** A square head-and-shoulders portrait for the dialogue box (no ground shadow). */
export function drawnPortrait(drawn: Drawn, size: number, pxPerUnit: number): HTMLCanvasElement {
  const [zoom, centreY, centreX = 0] = drawn.portrait ?? [1, -0.13];
  const posed = withFace(drawn.draw, 'neutral', false, false);
  return decalCanvas(
    size,
    (pen) => pen.at(-centreX * zoom, -centreY * zoom, () => posed(pen), 0, zoom),
    'shapes',
    pxPerUnit,
  );
}

export const DRAWN = {
  hr: { draw: blobHr, scale: 1.45, portrait: [1.06, -0.135] },
  gary: { draw: drawGary, scale: 1.35, portrait: [1.35, -0.22] },
  garyDry: { draw: drawGaryDry, scale: 1.35, portrait: [1.9, -0.37] },
  garyShades: { draw: drawGaryShades, scale: 1.35, portrait: [1.35, -0.22] },
  garyHat: { draw: drawGaryHat, scale: 1.35, portrait: [1.25, -0.16] },
  mito: { draw: drawMito, scale: 1.0, portrait: [1.45, -0.33] },
  recruiter: { draw: blobRecruiter, scale: 1.9, flip: false, portrait: [1.16, -0.157] },
  recruiterEmpty: { draw: blobRecruiterEmpty, scale: 1.9, flip: false, portrait: [1.16, -0.157] },
  pam: { draw: blobPam, scale: 1.14, portrait: [1.37, -0.218] },
  dennis: { draw: blobDennis, scale: 1.12, portrait: [1.23, -0.18] },
  printer: { draw: blobPrinterHalf, scale: 1.03, portrait: [1.37, -0.218] },
  steve: { draw: blobSteve, scale: 0.87, portrait: [1.2, -0.2] },
  lyso: { draw: blobLyso, scale: 1.16, portrait: [1.26, -0.222] },
  lumi: { draw: blobLumi, scale: 0.96, portrait: [1.15, -0.182] },
  barb: { draw: blobBarb, scale: 1.15, portrait: [1.3, -0.24] },
  velella: { draw: blobVelella, scale: 1.9, portrait: [1.15, -0.04] },
  guard: { draw: blobGuard, scale: 1.05, portrait: [1.15, -0.13] },
  guardNight: { draw: blobGuardNight, scale: 1.05, portrait: [1.2, -0.2] },
  chlo: { draw: blobChlo, scale: 1.0, portrait: [1.3, -0.2] },
  chloro: { draw: blobChloro, scale: 0.8, portrait: [1.3, -0.2] },
  euglena: { draw: blobEuglena, scale: 0.95, portrait: [1.15, -0.13] },
  mac: { draw: blobMac, scale: 1.6, portrait: [1.05, -0.15] },
  ruby: { draw: blobRuby, scale: 1.2, portrait: [1.2, -0.25] },
  platelet: { draw: blobPlatelet, scale: 0.7, portrait: [1.3, -0.25] },
  bacterium: { draw: blobBacterium, flip: false, scale: 1.0, portrait: [1.1, -0.1] },
  virus: { draw: blobVirus, scale: 0.9, portrait: [1.1, -0.16] },
  sales: { draw: blobSales, scale: 1.3, portrait: [1.15, -0.22] },
  tik: { draw: blobTik, scale: 1.6, portrait: [1.5, -0.27, 0.18] },
  founder: { draw: blobFounder, scale: 1.0, flip: false, portrait: [1.25, -0.2] },
} as const satisfies Record<string, Drawn>;

/** The drawings by themselves, for the design sheet. */
export const CAST_DRAWINGS = {
  you: drawYou,
  gary: drawGary,
  mito: drawMito,
  ...BLOB_DRAWINGS,
} as const;
