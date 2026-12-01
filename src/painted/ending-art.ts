import { decalCanvas, type DecalPen, type Drawing } from '../render/blob/blob-decals';

/**
 * Little pencil pictures for the ending screen: one snapshot per ending (the painted
 * window, the real sunrise, waking on the sand), and a tiny badge for each ending in the
 * "found" row.
 */

export type EndingId = 'endgary' | 'enddayoff' | 'endoffice';

/** In the order they're shown in the row. */
export const ENDING_IDS: readonly EndingId[] = ['endoffice', 'enddayoff', 'endgary'];

const W = 4;
const H = 2.6;
const INK = '#3a2c30';

function rect(x: number, y: number, w: number, h: number, r = 0): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
}

function circle(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  p.arc(x, y, r, 0, Math.PI * 2);
  return p;
}

/** Sun rays: little wedges round (x, y). */
function rays(pen: DecalPen, x: number, y: number, r: number, color: string, n = 12): void {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const p = new Path2D();
    p.moveTo(x + Math.cos(a - 0.09) * (r + 0.06), y + Math.sin(a - 0.09) * (r + 0.06));
    p.lineTo(x + Math.cos(a) * (r + 0.3), y + Math.sin(a) * (r + 0.3));
    p.lineTo(x + Math.cos(a + 0.09) * (r + 0.06), y + Math.sin(a + 0.09) * (r + 0.06));
    p.closePath();
    pen.solid(p, color);
  }
}

/** A sleepy-happy face: closed arcs for eyes, a smile. */
function smile(pen: DecalPen, x: number, y: number, s: number, eyesOpen = false): void {
  for (const dx of [-0.32, 0.32]) {
    const e = new Path2D();
    if (eyesOpen) e.arc(x + dx * s, y + 0.1 * s, 0.07 * s, 0, Math.PI * 2);
    else e.arc(x + dx * s, y + 0.12 * s, 0.12 * s, Math.PI * 1.1, Math.PI * 1.9);
    if (eyesOpen) pen.solid(e, INK, false);
    else pen.line(e);
  }
  const m = new Path2D();
  m.arc(x, y - 0.08 * s, 0.24 * s, Math.PI * 1.15, Math.PI * 1.85);
  pen.line(m);
}

/** The Corner Office: a striped wall, and the window. Painted on. Smiling. */
const office: Drawing = (pen) => {
  const stripes = ['#f1d9a8', '#e8c48c', '#f4e0b6', '#e2b984'];
  for (let k = 0; k < 9; k++) {
    pen.solid(
      rect(-W / 2, H / 2 - (k + 1) * (H / 9) - 0.01, W, H / 9 + 0.02),
      stripes[k % 4] ?? '#f1d9a8',
      false,
    );
  }
  // The window frame, and the "sky".
  pen.solid(rect(-1.05, -0.55, 2.1, 1.6, 0.08), '#fff6e6');
  pen.solid(rect(-0.92, -0.42, 1.84, 1.34), '#7cc4f0');
  const cloud = new Path2D();
  for (const [cx, cy, r] of [
    [-0.5, 0.62, 0.14],
    [-0.34, 0.68, 0.17],
    [-0.18, 0.62, 0.13],
  ] as const)
    cloud.arc(cx, cy, r, 0, Math.PI * 2);
  pen.solid(cloud, '#ffffff', false);
  rays(pen, 0.38, 0.32, 0.3, '#ffd34a', 10);
  pen.solid(circle(0.38, 0.32, 0.3), '#ffe066');
  smile(pen, 0.38, 0.3, 0.55, true);
  // The cross bars, so you know it's a window. (Painted too.)
  pen.line(rect(-0.01, -0.42, 0.02, 1.34));
  pen.line(rect(-0.92, 0.24, 1.84, 0.02));
  // Curtains, perfect.
  for (const side of [-1, 1]) {
    const c = new Path2D();
    c.moveTo(side * 1.2, 1.12);
    c.lineTo(side * 0.82, 1.12);
    c.quadraticCurveTo(side * 0.98, 0.2, side * 0.86, -0.62);
    c.lineTo(side * 1.2, -0.62);
    c.closePath();
    pen.solid(c, '#d85a6a');
  }
  pen.solid(rect(-1.35, 1.06, 2.7, 0.1, 0.05), '#a8743e');
  // A desk corner and a pot plant.
  pen.solid(rect(-W / 2 - 0.1, -H / 2 - 0.1, 1.5, 0.5, 0.06), '#b98252');
  pen.solid(rect(1.25, -H / 2 + 0.05, 0.4, 0.38, 0.06), '#e88a5a');
  for (const a of [-0.5, 0, 0.5]) {
    const leaf = new Path2D();
    leaf.ellipse(1.45 + a * 0.3, -0.62 + Math.cos(a) * 0.14, 0.09, 0.24, a, 0, Math.PI * 2);
    pen.solid(leaf, '#7fb85a');
  }
};

/** The Day Off: the real sun, half up out of the sea, and a towel on the sand. */
const dayoff: Drawing = (pen) => {
  const sky = ['#ffd9a0', '#ffc890', '#ffb98a', '#f7a98e'];
  sky.forEach((c, k) => pen.solid(rect(-W / 2, H / 2 - (k + 1) * 0.38 - 0.01, W, 0.4), c, false));
  pen.solid(rect(-W / 2, -0.25, W, 0.53), '#f59a8a', false);
  rays(pen, 0, -0.05, 0.62, '#ffcf55', 16);
  pen.solid(circle(0, -0.05, 0.62), '#ffdf6a');
  smile(pen, 0, 0.05, 0.9);
  // The sea, over the bottom of the sun.
  pen.solid(rect(-W / 2 - 0.1, -0.75, W + 0.2, 0.7), '#4fb3c8');
  for (const [x, y] of [
    [-1.4, -0.3],
    [-0.6, -0.5],
    [0.5, -0.32],
    [1.3, -0.55],
  ] as const) {
    const g = new Path2D();
    g.moveTo(x - 0.18, y);
    g.quadraticCurveTo(x, y + 0.07, x + 0.18, y);
    pen.line(g);
  }
  // A path of light on the water.
  for (let k = 0; k < 4; k++)
    pen.solid(rect(-0.3 + k * 0.05, -0.18 - k * 0.14, 0.6 - k * 0.1, 0.05, 0.02), '#fff0b0', false);
  const sand = new Path2D();
  sand.moveTo(-W / 2 - 0.1, -0.72);
  sand.quadraticCurveTo(0, -0.62, W / 2 + 0.1, -0.78);
  sand.lineTo(W / 2 + 0.1, -H / 2 - 0.1);
  sand.lineTo(-W / 2 - 0.1, -H / 2 - 0.1);
  sand.closePath();
  pen.solid(sand, '#f3d58e');
  // The towel, striped.
  pen.at(
    -0.9,
    -1.0,
    () => {
      pen.solid(rect(-0.5, -0.17, 1.0, 0.34, 0.04), '#fff6e6');
      for (const x of [-0.32, 0, 0.32])
        pen.solid(rect(x - 0.07, -0.17, 0.14, 0.34), '#6fb6e8', false);
      pen.line(rect(-0.5, -0.17, 1.0, 0.34, 0.04));
    },
    0.08,
  );
  for (const [x, y, c] of [
    [1.1, -1.05, '#f7a6b8'],
    [1.5, -0.92, '#ffffff'],
  ] as const) {
    const sh = new Path2D();
    sh.ellipse(x, y, 0.09, 0.06, 0, 0, Math.PI * 2);
    pen.solid(sh, c);
  }
};

/** Wait It Out: dry warm sand, and the sun, enormous, right there. */
const gary: Drawing = (pen) => {
  pen.solid(rect(-W / 2, -H / 2, W, H), '#9ad4f2', false);
  pen.solid(rect(-W / 2, 0.4, W, 0.9), '#b8e2f6', false);
  rays(pen, 0.9, 0.35, 0.85, '#ffcf55', 18);
  pen.solid(circle(0.9, 0.35, 0.85), '#ffe066');
  smile(pen, 0.9, 0.4, 1.2);
  const dune = new Path2D();
  dune.moveTo(-W / 2 - 0.1, -0.35);
  dune.quadraticCurveTo(-0.8, -0.05, 0.2, -0.45);
  dune.quadraticCurveTo(1.2, -0.75, W / 2 + 0.1, -0.5);
  dune.lineTo(W / 2 + 0.1, -H / 2 - 0.1);
  dune.lineTo(-W / 2 - 0.1, -H / 2 - 0.1);
  dune.closePath();
  pen.solid(dune, '#f0cf86');
  // Cracked, dried-out mud where the water was.
  for (const [x, y] of [
    [-1.3, -0.9],
    [-0.4, -1.05],
    [0.6, -0.95],
  ] as const) {
    const c = new Path2D();
    c.moveTo(x - 0.25, y);
    c.lineTo(x - 0.05, y + 0.06);
    c.lineTo(x + 0.08, y - 0.04);
    c.lineTo(x + 0.28, y + 0.03);
    pen.line(c);
  }
  // Zzz, drifting up off the sand.
  pen.text('z', -1.2, -0.35, 0.22);
  pen.text('z', -1.0, -0.12, 0.3);
  pen.text('Z', -0.72, 0.18, 0.4);
};

const PICTURES: Record<EndingId, Drawing> = { endoffice: office, enddayoff: dayoff, endgary: gary };

/** The snapshot for an ending, as an image URL. */
export function endingPicture(id: EndingId): string {
  return decalCanvas([W, H], PICTURES[id], 'shapes', 120).toDataURL();
}

/** A round badge for the found row: the ending's picture in a coin, or a "?" if not found. */
export function endingBadge(id: EndingId, found: boolean): string {
  const draw: Drawing = (pen) => {
    const coin = circle(0, 0, 0.46);
    if (!found) {
      pen.solid(coin, '#efe4cc');
      pen.text('?', 0, -0.02, 0.5);
      return;
    }
    pen.solid(coin, { endoffice: '#7cc4f0', enddayoff: '#f7a98e', endgary: '#f0cf86' }[id]);
    const r = id === 'endoffice' ? 0.17 : 0.22;
    pen.solid(circle(0, 0.02, r), '#ffe066');
    if (id === 'endoffice') {
      pen.line(rect(-0.3, -0.3, 0.6, 0.62, 0.04));
    } else {
      // The bottom of the coin: sea, or sand.
      const cut = Math.asin(0.1 / 0.46);
      const low = new Path2D();
      low.arc(0, 0, 0.46, -cut, -(Math.PI - cut), true);
      low.closePath();
      pen.solid(low, id === 'enddayoff' ? '#4fb3c8' : '#e8c27a', false);
    }
    pen.line(coin);
  };
  return decalCanvas(1.1, draw, 'shapes', 90).toDataURL();
}

/** A pencilled paper pill, for the button. */
export function pencilPill(color: string): string {
  return decalCanvas(
    [2.6, 0.9],
    (pen) => pen.solid(rect(-1.2, -0.36, 2.4, 0.72, 0.36), color),
    'shapes',
    100,
  ).toDataURL();
}
