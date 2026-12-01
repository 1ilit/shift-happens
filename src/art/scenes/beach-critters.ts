import { circle, ellipse, type DecalPen, type Drawing } from '../../render/blob/blob-decals';

/**
 * The beach's residents and oddities, drawn for puppets (units of 100 painting pixels,
 * y up, the canvas centred on the drawing; each box is its size in painting pixels).
 */

const INK = '#1c1b22';

/** The little house face: two dot eyes, blush, and a mouth. */
function face(
  pen: DecalPen,
  x: number,
  y: number,
  s: number,
  mouth: 'smile' | 'o' | 'flat',
  blush = '#f0a090',
): void {
  for (const side of [-1, 1]) {
    pen.solid(ellipse(x + side * 0.06 * s, y, 0.022 * s, 0.026 * s), INK, false);
    pen.solid(circle(x + side * 0.06 * s + 0.007 * s, y + 0.01 * s, 0.007 * s), '#ffffff', false);
    pen.solid(ellipse(x + side * 0.1 * s, y - 0.035 * s, 0.03 * s, 0.016 * s), blush, false);
  }
  const m = new Path2D();
  const my = y - 0.04 * s;
  if (mouth === 'o') {
    pen.solid(ellipse(x, my, 0.012 * s, 0.015 * s), INK, false);
    return;
  }
  m.moveTo(x - 0.02 * s, my + 0.004 * s);
  m.quadraticCurveTo(x, my - (mouth === 'smile' ? 0.018 : 0) * s, x + 0.02 * s, my + 0.004 * s);
  pen.line(m, 2.2);
}

function stroke(pen: DecalPen, points: readonly [number, number][], width: number): void {
  const p = new Path2D();
  points.forEach(([x, y], k) => (k ? p.lineTo(x, y) : p.moveTo(x, y)));
  pen.line(p, width);
}

/** A thick coloured stalk from a to b (outlined), rounded at both ends. */
function stem(
  pen: DecalPen,
  a: [number, number],
  b: [number, number],
  w: number,
  color: string,
): void {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy) || 1;
  const nx = (-dy / d) * (w / 2);
  const ny = (dx / d) * (w / 2);
  const ang = Math.atan2(ny, nx);
  const p = new Path2D();
  p.moveTo(a[0] + nx, a[1] + ny);
  p.lineTo(b[0] + nx, b[1] + ny);
  p.arc(b[0], b[1], w / 2, ang, ang + Math.PI, true);
  p.lineTo(a[0] - nx, a[1] - ny);
  p.arc(a[0], a[1], w / 2, ang + Math.PI, ang, true);
  p.closePath();
  pen.solid(p, color);
}

// ---- Trilo, the trilobite (in the tide pool) ----

export const TRILO_BOX = [120, 80] as const;

/**
 * A trilobite, seen from above: a head shield, a ribbed body in three lobes, a little
 * tail plate. Curled up, it rolls into a ball (they really did, to protect their soft
 * underneath).
 */
export function triloDrawing(curled: boolean): Drawing {
  const base = -TRILO_BOX[1] / 200;
  const SHELL = '#c98a5e';
  const DEEP = '#8a5436';
  return (pen) => {
    pen.solid(ellipse(0, base + 0.06, 0.4, 0.06), 'rgba(20, 60, 70, 0.25)', false);
    if (curled) {
      const cy = base + 0.24;
      pen.solid(circle(0, cy, 0.2), SHELL);
      for (const r of [0.08, 0.13, 0.17]) {
        const arc = new Path2D();
        arc.arc(0, cy, r, Math.PI * 0.15, Math.PI * 0.85);
        pen.line(arc, 1.6);
      }
      // Just the eyes, peeking out of the gap.
      face(pen, 0, cy - 0.06, 0.9, 'o');
      return;
    }
    const cy = base + 0.2;
    // The body: an oval, ribbed across, with two grooves along it (the three lobes).
    pen.solid(ellipse(0.06, cy, 0.38, 0.17), SHELL);
    for (let k = 0; k < 7; k++) {
      const x = -0.12 + k * 0.07;
      const half = 0.16 * Math.sqrt(Math.max(0, 1 - ((x - 0.06) / 0.38) ** 2));
      stroke(
        pen,
        [
          [x, cy - half],
          [x + 0.012, cy],
          [x, cy + half],
        ],
        1.4,
      );
    }
    for (const side of [-1, 1])
      stroke(
        pen,
        [
          [-0.16, cy + side * 0.05],
          [0.3, cy + side * 0.035],
        ],
        1.4,
      );
    // The tail plate, and the head shield (a wide crescent) with its face.
    pen.solid(ellipse(0.42, cy, 0.06, 0.07), DEEP);
    const head = new Path2D();
    head.ellipse(-0.2, cy, 0.17, 0.2, 0, 0, Math.PI * 2);
    pen.solid(head, '#dca07a');
    face(pen, -0.22, cy + 0.03, 1, 'smile');
  };
}

// ---- The first plants on land (and Millie) ----

export const PLANTS_BOX = [280, 230] as const;

/**
 * A clump of the very first land plants: leafless green stalks, forking in two again and
 * again, little brown spore cases on the tips. With `millie`, a millipede peeks out of
 * the clump: one of the first animals to live on land.
 */
export function plantsDrawing(millie: boolean): Drawing {
  const base = -PLANTS_BOX[1] / 200;
  return (pen) => {
    pen.solid(ellipse(0, base + 0.08, 1.1, 0.12), 'rgba(150, 100, 50, 0.3)', false);
    pen.solid(ellipse(0, base + 0.1, 0.8, 0.1), '#c8a878', false);
    // Each stalk: up, then forking twice, a knob on every tip.
    const stalks: [number, number, number][] = [
      [-0.62, 0.9, -0.15],
      [-0.4, 1.3, -0.05],
      [-0.18, 1.6, 0.04],
      [0.04, 1.75, -0.02],
      [0.26, 1.5, 0.08],
      [0.46, 1.2, 0.12],
      [0.66, 0.85, 0.2],
    ];
    for (const [x, tall, lean] of stalks) {
      const y0 = base + 0.1;
      const fork: [number, number] = [x + lean * 0.5, y0 + tall * 0.55];
      const tips: [number, number][] = [];
      stem(pen, [x, y0], fork, 0.075, '#7ac860');
      for (const side of [-1, 1]) {
        const mid: [number, number] = [fork[0] + side * 0.1 + lean * 0.3, y0 + tall * 0.8];
        stem(pen, fork, mid, 0.062, '#8ad470');
        for (const side2 of [-1, 1]) {
          const tip: [number, number] = [mid[0] + side2 * 0.06 + lean * 0.2, y0 + tall];
          stem(pen, mid, tip, 0.05, '#9ade7a');
          tips.push(tip);
        }
      }
      for (const [tx, ty] of tips) pen.solid(ellipse(tx, ty + 0.04, 0.045, 0.06), '#e8a84a');
    }
    if (millie) millieBody(pen, 0.2, base + 0.36);
  };
}

/** Millie by herself, for her portrait. */
export const millieDrawing: Drawing = (pen) =>
  pen.at(0.1, 0.02, () => millieBody(pen, 0, 0), 0, 1.5);

/** A little brown millipede, curled round (cx, cy), her face at the front end. */
function millieBody(pen: DecalPen, cx: number, cy: number): void {
  const segs = 9;
  for (let k = segs - 1; k >= 0; k--) {
    const a = Math.PI * (1.1 - k * 0.09);
    const x = cx + Math.cos(a) * 0.42;
    const y = cy + Math.sin(a) * 0.2;
    for (const side of [-1, 1])
      stroke(
        pen,
        [
          [x, y],
          [x + side * 0.02, y - 0.09],
        ],
        1.4,
      );
    pen.solid(circle(x, y, k === 0 ? 0.075 : 0.06), k % 2 ? '#b0603a' : '#c8784a');
  }
  const hx = cx + Math.cos(Math.PI * 1.1) * 0.42;
  const hy = cy + Math.sin(Math.PI * 1.1) * 0.2;
  face(pen, hx, hy + 0.01, 0.9, 'smile', '#e08a6a');
  for (const [dx, tx, ty] of [
    [-0.03, -0.08, 0.14],
    [0.03, 0.06, 0.15],
  ] as const)
    stroke(
      pen,
      [
        [hx + dx, hy + 0.06],
        [hx + tx, hy + ty],
      ],
      1.4,
    );
}

// ---- Sea lilies (crinoids) in the shallows ----

export const LILIES_BOX = [280, 300] as const;

/** Three sea lilies: tall jointed stalks, each topped with a cup of feathery arms. */
export const liliesDrawing: Drawing = (pen) => {
  const base = -LILIES_BOX[1] / 200;
  for (const [x, tall, color, lean] of [
    [-0.6, 1.5, '#f08aa0', -0.12],
    [0.05, 2.0, '#b48ae0', 0.05],
    [0.65, 1.2, '#f6c87a', 0.15],
  ] as const) {
    const y0 = base + 0.05;
    const tx = x + lean;
    const ty = y0 + tall;
    const mid: [number, number] = [x + lean * 0.4, y0 + tall * 0.5];
    stem(pen, [x, y0], mid, 0.045, '#e8dcc8');
    stem(pen, mid, [tx, ty], 0.04, '#e8dcc8');
    for (let k = 1; k < 8; k++) {
      const f = k / 8;
      const p = new Path2D();
      const sx = x + lean * f;
      p.moveTo(sx - 0.02, y0 + tall * f);
      p.lineTo(sx + 0.02, y0 + tall * f);
      pen.line(p, 1.2);
    }
    // The arms: feathery fronds fanning up and out from a little cup.
    for (let k = 0; k < 5; k++) {
      const a = Math.PI * (0.15 + k * 0.175);
      const end: [number, number] = [tx + Math.cos(a) * 0.42, ty + Math.sin(a) * 0.46];
      stem(pen, [tx, ty], end, 0.075, color);
      pen.solid(circle(end[0], end[1], 0.05), color);
    }
    pen.solid(ellipse(tx, ty, 0.12, 0.09), color);
  }
};

// ---- The sea scorpion's moult ----

export const MOULT_BOX = [230, 120] as const;

/**
 * The empty shell a sea scorpion (a eurypterid) moulted out of: a rounded head shield,
 * a segmented body tapering to a spike, two paddles. Pale and papery, nobody home.
 */
export const moultDrawing: Drawing = (pen) => {
  const base = -MOULT_BOX[1] / 200;
  const cy = base + 0.24;
  const SHELL = '#f2e2c4';
  pen.solid(ellipse(0, base + 0.06, 1.0, 0.08), 'rgba(150, 100, 50, 0.3)', false);
  // The tail spike.
  const spike = new Path2D();
  spike.moveTo(0.62, cy + 0.03);
  spike.lineTo(1.02, cy);
  spike.lineTo(0.62, cy - 0.03);
  spike.closePath();
  pen.solid(spike, SHELL);
  // Body segments, getting narrower towards the tail.
  for (let k = 7; k >= 0; k--) {
    const x = -0.15 + k * 0.1;
    const h = 0.2 - k * 0.018;
    pen.solid(ellipse(x, cy, 0.07, h), k % 2 ? SHELL : '#e8d2b0');
  }
  // The paddles, and the head shield with its two empty eye holes.
  for (const side of [-1, 1]) {
    const p = new Path2D();
    p.ellipse(-0.2, cy + side * 0.2, 0.18, 0.05, side * 0.5, 0, Math.PI * 2);
    pen.solid(p, '#e8d2b0');
  }
  pen.solid(ellipse(-0.36, cy, 0.17, 0.19), SHELL);
  for (const side of [-1, 1]) pen.solid(ellipse(-0.38, cy + side * 0.08, 0.035, 0.022), '#a88a6a');
};

// ---- Dunkleosteus, out at sea ----

export const DUNK_BOX = [240, 150] as const;
/** How much bigger than its box it's shown (it's the biggest thing alive). */
export const DUNK_SCALE = 1.5;
/** Where its blowhole is, in painting pixels from its base (facing right, before scaling). */
export const DUNK_BLOWHOLE: readonly [number, number] = [20, 68];

/**
 * Dunkleosteus, the biggest thing alive, cruising along: a big round blue back, its
 * armour-plated head, and a tail flicked up out of the water. `open`: the snap, its
 * self-sharpening blades of bone showing.
 */
export function dunkDrawing(open: boolean): Drawing {
  const base = -DUNK_BOX[1] / 200;
  const BLUE = '#3f94e0';
  const LIGHT = '#a8d8f8';
  const DEEP = '#2a68b0';
  return (pen) => {
    // Its bottom edge is the waterline: it sinks by sliding down behind it.
    const wl = base + 0.02;
    // The tail, flicked up behind: a short stalk and two round flukes.
    const tail = new Path2D();
    tail.moveTo(-0.5, wl);
    tail.quadraticCurveTo(-0.7, wl + 0.1, -0.74, wl + 0.3);
    tail.bezierCurveTo(-0.98, wl + 0.3, -1.02, wl + 0.5, -0.94, wl + 0.56);
    tail.quadraticCurveTo(-0.84, wl + 0.44, -0.74, wl + 0.42);
    tail.bezierCurveTo(-0.72, wl + 0.56, -0.6, wl + 0.66, -0.52, wl + 0.6);
    tail.quadraticCurveTo(-0.62, wl + 0.42, -0.6, wl + 0.3);
    tail.quadraticCurveTo(-0.52, wl + 0.12, -0.36, wl);
    tail.closePath();
    pen.solid(tail, BLUE);
    // The body: one big round chubby dome, head to the right.
    const body = new Path2D();
    body.moveTo(-0.56, wl);
    body.bezierCurveTo(-0.56, wl + 0.5, -0.2, wl + 0.68, 0.14, wl + 0.68);
    body.bezierCurveTo(0.56, wl + 0.68, 0.84, wl + 0.46, 0.84, wl + 0.18);
    body.quadraticCurveTo(0.84, wl + 0.06, 0.8, wl);
    body.closePath();
    pen.solid(body, BLUE);
    // A pale belly along the water, a shine on top, a few freckles.
    pen.solid(ellipse(0.24, wl + 0.07, 0.52, 0.08), LIGHT, false);
    pen.solid(ellipse(-0.08, wl + 0.54, 0.16, 0.05, 0.25), '#c8e8fc', false);
    pen.solid(circle(-0.04, wl + 0.54, 0.02), '#ffffff', false);
    for (const [fx, fy] of [
      [-0.3, wl + 0.36],
      [-0.24, wl + 0.42],
      [-0.2, wl + 0.33],
    ] as const)
      pen.solid(circle(fx, fy, 0.016), DEEP, false);
    // The face: a big shiny eye, rosy cheek, a tiny smile (or, snapping, a little
    // open mouth with two tiny bone blades, and the eye squeezed shut).
    const [ex, ey] = [0.56, wl + 0.36];
    if (open) {
      const shut = new Path2D();
      shut.moveTo(ex - 0.05, ey + 0.02);
      shut.quadraticCurveTo(ex, ey - 0.04, ex + 0.05, ey + 0.02);
      pen.line(shut, 3.4);
      const mouth = new Path2D();
      mouth.ellipse(0.7, wl + 0.16, 0.07, 0.075, 0, 0, Math.PI * 2);
      pen.solid(mouth, '#3a1e30');
      pen.solid(ellipse(0.7, wl + 0.12, 0.04, 0.025), '#f08aa0', false);
      for (const bx of [0.67, 0.73]) {
        const fang = new Path2D();
        fang.moveTo(bx - 0.018, wl + 0.225);
        fang.lineTo(bx, wl + 0.18);
        fang.lineTo(bx + 0.018, wl + 0.225);
        fang.closePath();
        pen.solid(fang, '#ffffff', false);
      }
    } else {
      pen.solid(ellipse(ex, ey, 0.072, 0.086), INK, false);
      pen.solid(circle(ex + 0.024, ey + 0.034, 0.027), '#ffffff', false);
      pen.solid(circle(ex - 0.022, ey - 0.036, 0.011), '#ffffff', false);
      const smile = new Path2D();
      smile.moveTo(0.64, wl + 0.2);
      smile.quadraticCurveTo(0.675, wl + 0.16, 0.71, wl + 0.2);
      smile.quadraticCurveTo(0.745, wl + 0.16, 0.78, wl + 0.2);
      pen.line(smile, 2.4);
    }
    pen.solid(ellipse(0.66, wl + 0.27, 0.055, 0.03), '#ff9ab4', false);
  };
}

export const FOAM_BOX = [250, 24] as const;

/** A ruffle of foam where it breaks the surface (stays on the water as it sinks and rises). */
export const dunkFoamDrawing: Drawing = (pen) => {
  const y = -FOAM_BOX[1] / 200 + 0.06;
  pen.solid(ellipse(0, y - 0.02, 1.15, 0.035), 'rgba(30, 90, 150, 0.45)', false);
  const foam = new Path2D();
  foam.moveTo(-1.15, y);
  for (let x = -1.15; x <= 1.0; x += 0.15) foam.quadraticCurveTo(x + 0.075, y + 0.05, x + 0.15, y);
  pen.line(foam, 3);
};

export const SPOUT_BOX = [120, 150] as const;

/** Its spout: a fountain of water shooting up from the blowhole and falling in a spray. */
export const spoutDrawing: Drawing = (pen) => {
  const base = -SPOUT_BOX[1] / 200;
  const WATER = '#bfe6ff';
  const column = new Path2D();
  column.moveTo(-0.05, base);
  column.quadraticCurveTo(-0.07, base + 0.6, -0.12, base + 1.0);
  column.quadraticCurveTo(0, base + 1.12, 0.12, base + 1.0);
  column.quadraticCurveTo(0.07, base + 0.6, 0.05, base);
  column.closePath();
  pen.solid(column, WATER);
  // The spray, arcing out both ways at the top, and droplets falling.
  for (const side of [-1, 1]) {
    const arc = new Path2D();
    arc.moveTo(side * 0.06, base + 1.0);
    arc.quadraticCurveTo(side * 0.32, base + 1.18, side * 0.46, base + 0.78);
    arc.quadraticCurveTo(side * 0.36, base + 1.0, side * 0.08, base + 0.92);
    arc.closePath();
    pen.solid(arc, WATER);
    for (const [dx, dy, r] of [
      [0.5, 0.6, 0.04],
      [0.38, 0.5, 0.03],
      [0.52, 0.4, 0.025],
    ] as const)
      pen.solid(circle(side * dx, base + dy, r), WATER);
  }
  pen.solid(ellipse(-0.02, base + 0.7, 0.02, 0.12), '#ffffff', false);
};

// ---- HR's PENDING pile ----

export const PILE_BOX = [130, 210] as const;

/**
 * HR's PENDING pile: a tall, teetering stack of paperwork on the desk, each sheet a bit
 * askew, a paperclip, and a tag on top that says PENDING.
 */
export const pileDrawing: Drawing = (pen) => {
  const base = -PILE_BOX[1] / 200;
  const sheets = 14;
  const lean = (k: number): number => Math.sin(k * 1.3) * 0.04 + k * 0.006;
  for (let k = 0; k < sheets; k++) {
    const y = base + 0.06 + k * 0.105;
    const x = lean(k);
    const sheet = new Path2D();
    sheet.moveTo(x - 0.4, y);
    sheet.lineTo(x + 0.4, y + 0.01 * Math.sin(k));
    sheet.lineTo(x + 0.38, y + 0.1);
    sheet.lineTo(x - 0.42, y + 0.09);
    sheet.closePath();
    pen.solid(sheet, k % 4 === 1 ? '#ffe4ea' : k % 3 === 0 ? '#fff8e4' : '#f6f0e0');
  }
  // A paperclip on one of them, and the tag on top.
  const clip = new Path2D();
  const cy = base + 0.06 + 5 * 0.105 + 0.05;
  clip.roundRect(lean(5) + 0.28, cy - 0.06, 0.06, 0.14, 0.03);
  pen.line(clip, 1.6);
  const top = base + 0.06 + sheets * 0.105;
  const tx = lean(sheets);
  const tag = new Path2D();
  tag.roundRect(tx - 0.3, top - 0.02, 0.6, 0.16, 0.03);
  pen.solid(tag, '#ffd24a');
  pen.text('PENDING', tx, top + 0.06, 0.11, 'center', 0.54);
};
