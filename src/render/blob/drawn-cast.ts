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

/** The outline of overlapping circles, as one shape: sampled round their middle. */
function merged(
  circles: readonly [number, number, number][],
  cx: number,
  cy: number,
  n = 26,
): Vec[] {
  const out: Vec[] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const [ux, uy] = [Math.cos(a), Math.sin(a)];
    let best = 0;
    for (const [x, y, r] of circles) {
      // How far along the ray from (cx, cy) this circle reaches.
      const ox = cx - x;
      const oy = cy - y;
      const b = ox * ux + oy * uy;
      const c = ox * ox + oy * oy - r * r;
      const disc = b * b - c;
      if (disc >= 0) best = Math.max(best, -b + Math.sqrt(disc));
    }
    out.push([cx + ux * best, cy + uy * best]);
  }
  return out;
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
    [-0.32, -0.51],
    [-0.235, -0.545],
    [-0.12, -0.47],
    [0, -0.545],
    [0.12, -0.47],
    [0.235, -0.545],
    [0.32, -0.51],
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

/** HR: a Paramecium. A tall pink slipper with a soft fringe of cilia, and her glasses. */
const drawHr: Drawing = (pen) => {
  shadow(pen, 0.27);
  const BODY = '#f4a9c4';
  const DEEP = '#d8739a';
  const PALE = '#fbd6e3';
  // A chunky slipper, like a real Paramecium: a rounded top, fullest low down, a soft
  // blunt point at the bottom, and the dip of her oral groove in one side.
  const cy = -0.2;
  const near = (a: number, a0: number, w: number): number => {
    const d = Math.atan2(Math.sin(a - a0), Math.cos(a - a0));
    return Math.exp(-((d / w) ** 2));
  };
  const r = (a: number): number =>
    oval(0.25, 0.33)(a) * (1 - 0.13 * Math.sin(a)) -
    0.05 * near(a, -0.05, 0.3) +
    0.02 * near(a, -Math.PI / 2, 0.25);
  // Her cilia: a fringe of short soft hairs all the way round, behind her body.
  const hairs = 46;
  for (let k = 0; k < hairs; k++) {
    const a = ((k + 0.5) / hairs) * Math.PI * 2;
    const sway = Math.sin(k * 1.9) * 0.2 - 0.25;
    const at = (d: number, turn: number): Vec => [
      Math.cos(a + turn) * (r(a) + d),
      cy + Math.sin(a + turn) * (r(a) + d),
    ];
    pen.solid(
      strand(at(-0.02, 0), at(0.016, sway * 0.04), at(0.034, sway * 0.1), 0.02, 0.011),
      '#e58fb0',
      false,
    );
  }
  shaded(pen, blob(ring(0, cy, r, 40)), BODY);
  // The oral groove: a soft fold curling in from the dip, down to her little cell mouth.
  mark(pen, arcPoints(0.25, -0.33, 0.13, 0.13, Math.PI * 0.55, Math.PI * 1.02, 20), DEEP, 0.011);
  pen.solid(ellipse(0.125, -0.345, 0.016, 0.012), DEEP, false);
  // Her two contractile vacuoles: faint little stars, one on her brow, one low down.
  for (const [vx, vy] of [
    [0.11, 0.05],
    [-0.02, -0.5],
  ] as const) {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      mark(
        pen,
        [
          [vx, vy],
          [vx + Math.cos(a) * 0.038, vy + Math.sin(a) * 0.038],
        ],
        PALE,
        0.007,
      );
    }
    pen.solid(circle(vx, vy, 0.016), PALE, false);
  }
  // Freckles (her trichocysts), a few clusters.
  for (const [fx, fy] of [
    [-0.12, 0.07],
    [-0.17, -0.42],
    [0.15, -0.46],
  ] as const)
    for (const [dx, dy] of [
      [0, 0],
      [0.02, 0.012],
      [-0.016, 0.016],
      [0.006, -0.02],
    ] as const)
      pen.solid(circle(fx + dx, fy + dy, 0.006), DEEP, false);
  // Her face, with her round glasses.
  const fy = -0.12;
  face(pen, -0.02, fy, { blush: '#e8799c', apart: 0.068 });
  for (const side of [-1, 1])
    pen.line(
      ring(side * 0.078 - 0.02, fy, () => 0.052, 20).reduce(
        (path, [x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y), path),
        new Path2D(),
      ),
      2.2,
    );
  pen.line(curve([-0.046, fy + 0.006], [-0.02, fy + 0.016], [0.006, fy + 0.006]), 2.2);
  // A little red tie: a soft knot and a rounded blade.
  pen.solid(
    blob([
      [-0.02, -0.25],
      [-0.045, -0.27],
      [-0.058, -0.36],
      [-0.02, -0.405],
      [0.018, -0.36],
      [0.005, -0.27],
    ]),
    '#e0606c',
  );
  pen.solid(blob(ring(-0.02, -0.25, oval(0.032, 0.022), 10)), '#c84c5a');
  // Her clipboard, tucked against her side in a tuft of cilia.
  pen.at(
    -0.29,
    -0.33,
    () => {
      const board = new Path2D();
      board.roundRect(-0.08, -0.105, 0.16, 0.21, 0.03);
      pen.solid(board, '#d8a878');
      const paper = new Path2D();
      paper.roundRect(-0.06, -0.085, 0.12, 0.16, 0.018);
      pen.solid(paper, '#fbf6ea', false);
      for (const [y, w] of [
        [0.03, 0.075],
        [-0.003, 0.075],
        [-0.036, 0.05],
      ] as const)
        mark(
          pen,
          [
            [-0.037, y],
            [-0.037 + w, y],
          ],
          '#b8a9c4',
          0.011,
        );
      const clip = new Path2D();
      clip.roundRect(-0.033, 0.08, 0.066, 0.038, 0.013);
      pen.solid(clip, '#9a8e98');
    },
    0.2,
  );
  // A few cilia curling over its edge, holding it.
  for (const dy of [-0.02, 0.015, 0.05])
    pen.solid(
      strand([-0.2, -0.3 + dy], [-0.225, -0.29 + dy], [-0.245, -0.3 + dy], 0.02, 0.012),
      DEEP,
      false,
    );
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

/** The Recruiter: Amoeba proteus. A big lavender splat of pseudopods, very eager to acquire. */
const drawRecruiter: Drawing = (pen) => {
  shadow(pen, 0.5);
  const BODY = '#b8b4f4';
  const DEEP = '#8780dc';
  const PALE = '#dedcfc';
  const cy = -0.16;
  shaded(
    pen,
    blob(
      ring(
        0,
        cy,
        (a) => {
          const lobes = 0.075 * Math.cos(5 * a + 0.4) + 0.045 * Math.cos(3 * a - 1);
          const flat = Math.sin(a) < -0.5 ? -0.08 * (-Math.sin(a) - 0.5) : 0;
          return 0.37 + lobes + flat;
        },
        34,
      ),
    ),
    BODY,
  );
  // Droplets it's let go of.
  pen.solid(circle(0.47, 0.03, 0.03), BODY);
  pen.solid(circle(-0.49, -0.05, 0.022), BODY);
  pen.solid(circle(0.38, 0.19, 0.016), BODY);
  // Inside: its nucleus, a contractile vacuole...
  pen.solid(blob(ring(0.21, -0.33, oval(0.07, 0.055), 12)), DEEP, false);
  pen.solid(circle(0.225, -0.32, 0.02), PALE, false);
  pen.solid(circle(-0.25, 0.0, 0.04), PALE, false);
  mark(pen, closed(arcPoints(-0.25, 0.0, 0.04, 0.04, 0, Math.PI * 2, 24)), DEEP, 0.007);
  // ...and a food vacuole, with a previous hire still in onboarding.
  pen.solid(circle(-0.2, -0.34, 0.07), PALE, false);
  mark(pen, closed(arcPoints(-0.2, -0.34, 0.07, 0.07, 0, Math.PI * 2, 30)), DEEP, 0.007);
  pen.solid(ellipse(-0.2, -0.345, 0.038, 0.034), '#9cc8ee', false);
  pen.solid(circle(-0.2, -0.34, 0.013), INK, false);
  freckles(pen, 0.05, -0.4, DEEP);
  freckles(pen, -0.06, 0.12, DEEP);
  freckles(pen, 0.3, -0.16, DEEP);
  face(pen, 0, cy + 0.08, { mouth: 'grin', blush: '#9a8ee6', apart: 0.085 });
  // Its name badge.
  pen.at(
    0.24,
    0.04,
    () => {
      const badge = new Path2D();
      badge.roundRect(-0.075, -0.042, 0.15, 0.084, 0.02);
      pen.solid(badge, '#fbf6ea');
      const band = new Path2D();
      band.roundRect(-0.065, 0.012, 0.13, 0.022, 0.008);
      pen.solid(band, '#e58fa6', false);
      pen.text('HIRING', 0, -0.014, 0.032);
    },
    -0.15,
  );
};

/** Pam: a diatom. She lives in a glass house: a patterned mint pillbox. */
const drawPam: Drawing = (pen) => {
  shadow(pen, 0.34);
  const BODY = '#a8e2c2';
  const DEEP = '#5fb088';
  const cy = -0.24;
  const R = 0.3;
  // The side of her box showing behind (the girdle band), then the round face of it.
  pen.solid(blob(ring(0.04, cy - 0.03, () => R + 0.005, 24)), mix(BODY, '#4a3a6a', 0.3));
  shaded(pen, blob(ring(0, cy, () => R, 28)), BODY);
  // Golden chloroplasts glowing through the glass.
  for (const a of [0.7, 2.3, 3.9, 5.5])
    pen.solid(
      ellipse(Math.cos(a) * 0.21, cy + Math.sin(a) * 0.21, 0.05, 0.036, a),
      '#ecd486',
      false,
    );
  // Her pattern: rays out to the edge, and a ring of tiny pores.
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2;
    mark(
      pen,
      [
        [Math.cos(a) * 0.17, cy + Math.sin(a) * 0.17],
        [Math.cos(a) * 0.252, cy + Math.sin(a) * 0.252],
      ],
      DEEP,
      0.008,
    );
  }
  for (let k = 0; k < 34; k++) {
    const a = (k / 34) * Math.PI * 2 + 0.1;
    pen.solid(circle(Math.cos(a) * 0.272, cy + Math.sin(a) * 0.272, 0.006), DEEP, false);
  }
  // The clear middle, where her face is.
  pen.solid(circle(0, cy, 0.155), mix(BODY, '#ffffff', 0.4), false);
  mark(pen, closed(arcPoints(0, cy, 0.155, 0.155, 0, Math.PI * 2, 40)), DEEP, 0.008);
  pen.solid(ellipse(-0.17, cy + 0.19, 0.05, 0.022, 0.7), 'rgba(255, 255, 255, 0.6)', false);
  face(pen, 0, cy + 0.03, { mouth: 'o', blush: '#e8a0a8', apart: 0.055 });
};

/** Dennis: Cyanothece, a cyanobacterium that only fixes nitrogen at night. Very tired. */
const drawDennis: Drawing = (pen) => {
  shadow(pen, 0.32);
  const BODY = '#86c2bc';
  const DEEP = '#4c968f';
  const cy = -0.25;
  shaded(pen, blob(ring(0, cy, (a) => oval(0.3, 0.31)(a) * (1 - 0.05 * Math.sin(a)), 24)), BODY);
  // Thylakoids: membranes in rings, just inside his wall.
  mark(pen, arcPoints(0, cy, 0.245, 0.255, Math.PI * 0.93, Math.PI * 2.07, 40), DEEP, 0.008);
  mark(pen, arcPoints(0, cy, 0.2, 0.21, Math.PI * 1.08, Math.PI * 1.92, 30), DEEP, 0.007);
  mark(pen, arcPoints(0, cy, 0.155, 0.165, Math.PI * 1.2, Math.PI * 1.8, 24), DEEP, 0.007);
  freckles(pen, -0.1, cy - 0.11, DEEP);
  freckles(pen, 0.12, cy - 0.09, DEEP);
  // A soft, droopy night cap, with a little moon on it.
  pen.solid(
    blob([
      [-0.27, -0.1],
      [-0.21, 0.05],
      [0.0, 0.12],
      [0.2, 0.1],
      [0.34, 0.02],
      [0.39, -0.1],
      [0.31, -0.04],
      [0.2, -0.05],
      [0.0, -0.035],
    ]),
    '#6f78b8',
  );
  pen.solid(circle(0.39, -0.13, 0.032), '#f3eee2');
  pen.solid(circle(-0.02, 0.04, 0.03), '#f6e27a', false);
  pen.solid(circle(-0.005, 0.05, 0.026), '#6f78b8', false);
  // Sleepy eyes, bags under them, a flat little mouth.
  face(pen, 0, cy + 0.02, { eyes: 'sleepy', mouth: 'flat', blush: '#6aa49e', apart: 0.08 });
  for (const side of [-1, 1])
    mark(
      pen,
      arcPoints(side * 0.092, cy - 0.008, 0.028, 0.014, Math.PI * 1.1, Math.PI * 1.9, 10),
      DEEP,
      0.007,
    );
};

/** The printer: budding yeast. It prints copies of itself, and this one is stuck. */
const drawPrinter: Drawing = (pen) => {
  shadow(pen, 0.36);
  const BODY = '#f6dd94';
  const DEEP = '#d6a448';
  const PALE = '#fdf2cc';
  shaded(
    pen,
    blob(
      merged(
        [
          [-0.03, -0.3, 0.26],
          [0.09, -0.15, 0.13],
          [0.18, -0.03, 0.15],
        ],
        0.05,
        -0.2,
        44,
      ),
    ),
    BODY,
  );
  // Her vacuole, faintly; and bud scars, one ring for every copy she's printed.
  pen.solid(circle(0.07, -0.43, 0.065), PALE, false);
  for (const [x, y] of [
    [-0.21, -0.14],
    [-0.25, -0.3],
    [-0.2, -0.45],
  ] as const) {
    mark(pen, closed(arcPoints(x, y, 0.024, 0.024, 0, Math.PI * 2, 16)), DEEP, 0.008);
    pen.solid(circle(x, y, 0.007), DEEP, false);
  }
  // Straining: little effort lines at the neck, a drop of sweat.
  mark(
    pen,
    [
      [0.0, -0.07],
      [-0.03, -0.035],
    ],
    DEEP,
    0.009,
  );
  mark(
    pen,
    [
      [-0.05, -0.09],
      [-0.09, -0.065],
    ],
    DEEP,
    0.009,
  );
  pen.solid(ellipse(0.14, -0.2, 0.014, 0.022), '#aee1f0');
  face(pen, -0.05, -0.27, { eyes: 'squeeze', mouth: 'wobble', blush: '#eeae7a', apart: 0.075 });
  // The bud: a tiny curious face of its own.
  pen.solid(ellipse(0.155, -0.0, 0.015, 0.018), INK, false);
  pen.solid(ellipse(0.215, -0.0, 0.015, 0.018), INK, false);
  pen.solid(ellipse(0.185, -0.045, 0.01, 0.012), INK, false);
  // The sticky note on her.
  pen.at(
    -0.1,
    -0.47,
    () => {
      const note = new Path2D();
      note.roundRect(-0.075, -0.05, 0.15, 0.1, 0.012);
      pen.solid(note, '#f6b8c6');
      pen.text('PAPER', 0, 0.018, 0.03);
      pen.text('JAM', 0, -0.02, 0.03);
    },
    0.12,
  );
};

/** Steve: a little Chlamydomonas. Two flagella, until the Recruiter. */
const drawSteve: Drawing = (pen) => {
  shadow(pen, 0.27);
  const BODY = '#c6e8a2';
  const DEEP = '#74b450';
  const PALE = '#e8f6d6';
  // His one remaining flagellum, a bit limp; and where the other was, a plaster.
  pen.solid(strand([-0.07, -0.03], [-0.3, 0.16], [-0.38, -0.08], 0.045, 0.026), BODY);
  shaded(
    pen,
    blob([
      [0, 0.0],
      [-0.16, -0.06],
      [-0.26, -0.22],
      [-0.265, -0.4],
      [-0.15, -0.54],
      [0.0, -0.56],
      [0.15, -0.54],
      [0.265, -0.4],
      [0.26, -0.22],
      [0.16, -0.06],
    ]),
    BODY,
  );
  pen.at(
    0.075,
    -0.025,
    () => {
      const p = new Path2D();
      p.roundRect(-0.045, -0.017, 0.09, 0.034, 0.014);
      pen.solid(p, '#f2cfa6');
    },
    0.5,
  );
  // His cup-shaped chloroplast, with the pyrenoid in the bottom of it.
  pen.solid(
    blob([
      [-0.205, -0.24],
      [-0.215, -0.39],
      [-0.12, -0.5],
      [0, -0.525],
      [0.12, -0.5],
      [0.215, -0.39],
      [0.205, -0.24],
      [0.15, -0.36],
      [0.08, -0.425],
      [0, -0.44],
      [-0.08, -0.425],
      [-0.15, -0.36],
    ]),
    '#a2d67c',
    false,
  );
  pen.solid(circle(0, -0.485, 0.026), PALE, false);
  mark(pen, closed(arcPoints(0, -0.485, 0.026, 0.026, 0, Math.PI * 2, 16)), DEEP, 0.006);
  // His red eyespot (a freckle), two tiny vacuoles, a crease where he got crumpled.
  pen.solid(circle(-0.18, -0.13, 0.02), '#e0605a', false);
  pen.solid(circle(-0.035, -0.07, 0.013), PALE, false);
  pen.solid(circle(0.02, -0.075, 0.013), PALE, false);
  mark(
    pen,
    [
      [0.16, -0.14],
      [0.2, -0.19],
      [0.17, -0.23],
    ],
    DEEP,
    0.007,
  );
  face(pen, 0, -0.2, { eyes: 'wink', mouth: 'wobble', blush: '#a0cc78', apart: 0.065 });
};

/** Lyso: a lysosome. A calm bubble of digestive enzymes; the cell's janitor. */
const drawLyso: Drawing = (pen) => {
  shadow(pen, 0.32);
  const BODY = '#c8a6ec';
  const PALE = '#e8d8f8';
  const cy = -0.27;
  // His mop, leaning behind him.
  pen.solid(strand([0.33, 0.14], [0.31, -0.2], [0.27, -0.46], 0.028, 0.028), '#c49a6c');
  const head: Vec[] = [
    [0.19, -0.44],
    [0.35, -0.44],
    [0.38, -0.55],
  ];
  for (let k = 6; k >= 0; k--) head.push([0.16 + k * 0.035, k % 2 ? -0.535 : -0.56]);
  pen.solid(blob(head), '#f3eee2');
  shaded(pen, blob(ring(0, cy, (a) => 0.285 * (1 + 0.02 * Math.sin(5 * a + 1)), 28)), BODY);
  // His membrane, and the enzymes inside: little chompers.
  mark(pen, closed(arcPoints(0, cy, 0.238, 0.238, 0, Math.PI * 2, 60)), PALE, 0.01);
  for (const [x, y, a] of [
    [-0.16, cy - 0.13, 0.4],
    [0.15, cy - 0.15, 2.6],
    [0.19, cy + 0.1, 3.4],
    [-0.19, cy + 0.11, 5.6],
    [0.0, cy - 0.2, 1.4],
  ] as const) {
    const p = new Path2D();
    p.moveTo(x, y);
    p.arc(x, y, 0.028, a + 0.55, a + Math.PI * 2 - 0.55);
    p.closePath();
    pen.solid(p, '#e58fc4', false);
  }
  pen.solid(ellipse(-0.14, cy + 0.17, 0.055, 0.024, 0.6), 'rgba(255, 255, 255, 0.5)', false);
  face(pen, 0, cy + 0.03, { eyes: 'sleepy', blush: '#b688dc', apart: 0.07 });
};

/** Lumi: a dinoflagellate. Armoured in plates, a whip round her waist, and she glows. */
const drawLumi: Drawing = (pen) => {
  shadow(pen, 0.28);
  const BODY = '#9fe6dc';
  const DEEP = '#4fb0a4';
  const cy = -0.2;
  for (const [r, alpha] of [
    [0.46, 0.07],
    [0.38, 0.09],
    [0.31, 0.11],
  ] as const)
    pen.solid(circle(0, cy, r), `rgba(246, 230, 140, ${alpha})`, false);
  // Her trailing flagellum, curling out from between her two little horns.
  pen.solid(strand([0.01, -0.5], [0.22, -0.52], [0.33, -0.42], 0.022, 0.01), DEEP, false);
  shaded(
    pen,
    blob([
      [0, 0.18],
      [-0.08, 0.08],
      [-0.22, -0.02],
      [-0.28, -0.2],
      [-0.23, -0.4],
      [-0.13, -0.5],
      [-0.075, -0.56],
      [-0.02, -0.5],
      [0.04, -0.5],
      [0.095, -0.56],
      [0.14, -0.5],
      [0.23, -0.4],
      [0.28, -0.2],
      [0.22, -0.02],
      [0.08, 0.08],
    ]),
    BODY,
  );
  // The groove round her waist, with her other flagellum rippling along in it.
  mark(
    pen,
    arcPoints(0, cy - 0.02, 0.268, 0.04, Math.PI * 1.03, Math.PI * 1.97, 30),
    mix(BODY, DEEP, 0.45),
    0.05,
  );
  const whip: Vec[] = [];
  for (let k = 0; k <= 40; k++) {
    const a = Math.PI * (1.05 + (0.9 * k) / 40);
    whip.push([Math.cos(a) * 0.262, cy - 0.02 + Math.sin(a) * 0.04 + Math.sin(k * 1.2) * 0.01]);
  }
  mark(pen, whip, DEEP, 0.007);
  // The plates of her armour.
  for (const plate of [
    [
      [0, 0.11],
      [-0.11, 0.03],
      [-0.2, -0.1],
    ],
    [
      [0, 0.11],
      [0.11, 0.03],
      [0.2, -0.1],
    ],
    [
      [-0.11, -0.29],
      [-0.09, -0.46],
    ],
    [
      [0.11, -0.29],
      [0.1, -0.46],
    ],
    [
      [-0.1, -0.4],
      [0.1, -0.4],
    ],
  ] as Vec[][])
    mark(pen, plate, DEEP, 0.007);
  // The tip of her horn is her lantern; and her security star.
  pen.solid(circle(0, 0.2, 0.03), '#f6e27a');
  const star = new Path2D();
  for (let k = 0; k < 10; k++) {
    const a = Math.PI / 2 + (k / 10) * Math.PI * 2;
    const rr = k % 2 ? 0.017 : 0.038;
    const x = 0.17 + Math.cos(a) * rr;
    const y = -0.33 + Math.sin(a) * rr;
    if (k === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  star.closePath();
  pen.solid(star, '#f0cf60');
  face(pen, 0, -0.07, { blush: '#7cc8bc', apart: 0.07 });
};

/** One half of the printer in the game: a round yeast cell, straining to finish dividing. */
const drawPrinterHalf: Drawing = (pen) => {
  shadow(pen, 0.26);
  const BODY = '#f6dd94';
  const DEEP = '#d6a448';
  shaded(pen, blob(ring(0, -0.3, (a) => 0.26 * (1 + 0.02 * Math.sin(3 * a + 1)), 24)), BODY);
  pen.solid(circle(0.07, -0.42, 0.06), '#fdf2cc', false);
  for (const [x, y] of [
    [-0.17, -0.16],
    [-0.2, -0.36],
  ] as const) {
    mark(pen, closed(arcPoints(x, y, 0.024, 0.024, 0, Math.PI * 2, 16)), DEEP, 0.008);
    pen.solid(circle(x, y, 0.007), DEEP, false);
  }
  pen.solid(ellipse(0.17, -0.17, 0.014, 0.022), '#aee1f0');
  face(pen, 0, -0.27, { eyes: 'squeeze', mouth: 'wobble', blush: '#eeae7a', apart: 0.075 });
};

// ---- Into the game ----

/** A drawn character: its drawing, and how it's used in the game. */
export interface Drawn {
  draw: Drawing;
  /** Model units (as the 3D characters use) per drawing unit: how big it stands. */
  scale: number;
  /** Mirror it to face the way it's going (false if it has writing on it). */
  flip?: boolean;
  /** Framing for its dialogue portrait: zoom, and the height to centre on. */
  portrait?: readonly [zoom: number, centreY: number];
}

/** The frame every character is drawn in (drawing units), and where the ground is in it. */
export const DRAWN_FRAME: readonly [number, number] = [1.2, 1.06];
export const DRAWN_LIFT = 0.15;
/** How far the ground is above the bottom edge of the frame. */
export const DRAWN_GROUND = GROUND + DRAWN_LIFT + DRAWN_FRAME[1] / 2;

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
  const [zoom, centreY] = drawn.portrait ?? [1, -0.13];
  const posed = withFace(drawn.draw, 'neutral', false, false);
  return decalCanvas(
    size,
    (pen) => pen.at(0, -centreY * zoom, () => posed(pen), 0, zoom),
    'shapes',
    pxPerUnit,
  );
}

export const DRAWN = {
  hr: { draw: drawHr, scale: 1.6, portrait: [1.2, -0.17] },
  gary: { draw: drawGary, scale: 1.35, portrait: [1.35, -0.22] },
  garyDry: { draw: drawGaryDry, scale: 1.35, portrait: [1.9, -0.37] },
  garyShades: { draw: drawGaryShades, scale: 1.35, portrait: [1.35, -0.22] },
  garyHat: { draw: drawGaryHat, scale: 1.35, portrait: [1.25, -0.16] },
  mito: { draw: drawMito, scale: 1.0, portrait: [1.45, -0.33] },
  recruiter: { draw: drawRecruiter, scale: 2.1, flip: false, portrait: [1.0, -0.14] },
  pam: { draw: drawPam, scale: 1.1, portrait: [1.4, -0.24] },
  dennis: { draw: drawDennis, scale: 1.1, portrait: [1.25, -0.2] },
  printer: { draw: drawPrinterHalf, scale: 1.2, portrait: [1.6, -0.3] },
  steve: { draw: drawSteve, scale: 1.05, portrait: [1.25, -0.24] },
  lyso: { draw: drawLyso, scale: 1.1, portrait: [1.35, -0.25] },
  lumi: { draw: drawLumi, scale: 1.0, portrait: [1.15, -0.18] },
} as const satisfies Record<string, Drawn>;

/** The drawings by themselves, for the design sheet. */
export const CAST_DRAWINGS = {
  you: drawYou,
  hr: drawHr,
  gary: drawGary,
  mito: drawMito,
  recruiter: drawRecruiter,
  pam: drawPam,
  dennis: drawDennis,
  printer: drawPrinter,
  steve: drawSteve,
  lyso: drawLyso,
  lumi: drawLumi,
} as const;
