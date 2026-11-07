import { ellipsePath, lumpyPath, type Art } from './kit';

/**
 * Painters for a rich, crowded tide pool (after real ones): jade giant anemones, sea stars
 * in orange, purple and maroon, blue-black mussel beds, magenta coralline crusts and pink
 * branching sprigs, white barnacles, and rounded slate cobbles. Everything is drawn in
 * painting pixels; `y` is where a thing meets the ground.
 */

export type AnemoneKind = 'jade' | 'violet' | 'teal';

const ANEMONE: Record<
  AnemoneKind,
  { tentacle: string[]; tip: string; disc: string; ring: string; column: string }
> = {
  jade: {
    tentacle: ['#4fc08a', '#3aa878', '#62d29a'],
    tip: '#c8f0b0',
    disc: '#a8e6c8',
    ring: '#2f8a68',
    column: '#3f7a5a',
  },
  violet: {
    tentacle: ['#6a6ae0', '#7a5ad8', '#5a7ae8'],
    tip: '#c890f4',
    disc: '#c4e07a',
    ring: '#5a8a3a',
    column: '#4a4a8a',
  },
  teal: {
    tentacle: ['#3ab0b0', '#2f9aa8', '#4ac4bc'],
    tip: '#b8f4ec',
    disc: '#9fd8e0',
    ring: '#2a7a88',
    column: '#2f6a78',
  },
};

/** A giant anemone seen from a little above: a crown of fat tentacles round a pale disc. */
export function giantAnemone(art: Art, x: number, y: number, r: number, kind: AnemoneKind): void {
  const { rand } = art;
  const c = ANEMONE[kind];
  const cy = y - r * 0.38;
  // The column under it, and its shadow.
  art.solid(
    ellipsePath(x + r * 0.15, y + r * 0.05, r * 1.15, r * 0.3),
    'rgba(10, 14, 30, 0.35)',
    0,
  );
  art.solid(ellipsePath(x, y - r * 0.12, r * 0.7, r * 0.3), c.column, 2);
  // Tentacles all round the rim: the back ones first, the front ones flopping forward last.
  const n = Math.round(18 + r / 4);
  const order = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => Math.sin((a / n) * Math.PI * 2) - Math.sin((b / n) * Math.PI * 2),
  );
  for (const i of order) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.15;
    const ox = Math.cos(a);
    const oy = Math.sin(a) * 0.45;
    const len = r * (0.32 + rand() * 0.14);
    const tx = x + ox * r * 0.86;
    const ty = cy + oy * r * 0.86;
    const angle = Math.atan2(oy, ox);
    const color = c.tentacle[i % c.tentacle.length] ?? c.tip;
    art.solid(ellipsePath(tx, ty, len * 0.55, r * 0.075, angle), color, 1.2);
    art.solid(
      ellipsePath(tx + ox * len * 0.38, ty + oy * len * 0.38, r * 0.05, r * 0.045),
      c.tip,
      0,
    );
  }
  // The oral disc: pale, striped, with a mouth.
  art.solid(ellipsePath(x, cy, r * 0.68, r * 0.29), c.disc, 2);
  const stripes = new Path2D();
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    stripes.moveTo(x + Math.cos(a) * r * 0.18, cy + Math.sin(a) * r * 0.08);
    stripes.lineTo(x + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.26);
  }
  art.outline(stripes, 1.2, c.ring);
  art.solid(ellipsePath(x, cy, r * 0.14, r * 0.06), c.ring, 1.4);
}

/** Sea star colours: orange, purple, coral red, pink, sunny yellow (body, bumps). */
const STAR_COLORS = [
  ['#f08a3a', '#ffc070'],
  ['#9a6ae0', '#d4b4f8'],
  ['#e85a50', '#ffb0a0'],
  ['#f080b0', '#ffd0e4'],
  ['#f0c040', '#fff0a0'],
] as const;
export const STAR_TONES = STAR_COLORS.length;

/**
 * An ochre sea star, lying the way real ones do: arms of different lengths, each bent
 * and curled a little its own way, the ones over an edge drooping down. Seen from above
 * on the floor (`squash` < 1) or face-on on a wall (`squash` 1). A soft shadow under it,
 * a lighter ridge down each arm, and rows of bumps.
 */
export function seaStar(
  art: Art,
  x: number,
  y: number,
  r: number,
  rot: number,
  tone?: number,
  options: { squash?: number; droop?: number; flat?: boolean } = {},
): void {
  const { rand } = art;
  const [color, dots] =
    STAR_COLORS[tone ?? Math.floor(rand() * STAR_COLORS.length)] ?? STAR_COLORS[0];
  const squash = options.squash ?? 0.62;
  const flat = options.flat ?? false;
  const droop = flat ? 0 : (options.droop ?? 0);
  // Each arm: a gently bent spine from the middle out to its tip.
  const arms = Array.from({ length: 5 }, (_, k) => {
    const a = rot + (k / 5) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const len = r * (0.8 + rand() * 0.35);
    const bend = (rand() - 0.5) * 0.9;
    // Arms pointing down hang further over the edge.
    const hang = Math.max(0, Math.sin(a)) * droop;
    const spine: [number, number][] = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6;
      const aa = a + bend * t * t;
      const d = len * t;
      spine.push([x + Math.cos(aa) * d, y + Math.sin(aa) * d * squash + hang * r * t * t]);
    }
    return { spine, width: r * (0.24 + rand() * 0.05) };
  });
  // Shadow under it.
  art.solid(
    ellipsePath(x + r * 0.08, y + r * 0.12, r * 1.05, r * 0.95 * squash),
    'rgba(10, 14, 30, 0.3)',
    0,
  );
  // The body: every arm as a tapering outline, joined round the middle.
  const body = new Path2D();
  const side = (spine: [number, number][], w: number, sign: number): [number, number][] =>
    spine.map(([px, py], i) => {
      const [nx0, ny0] = spine[Math.min(spine.length - 1, i + 1)] ?? [px, py];
      const [px0, py0] = spine[Math.max(0, i - 1)] ?? [px, py];
      const dx = nx0 - px0;
      const dy = ny0 - py0;
      const len = Math.hypot(dx, dy) || 1;
      const taper = w * (1 - (i / (spine.length - 1)) * 0.82);
      return [px - (dy / len) * taper * sign, py + (dx / len) * taper * sign * squash];
    });
  arms.forEach(({ spine, width }, k) => {
    const left = side(spine, width, 1);
    const right = side(spine, width, -1).reverse();
    const pts = [...left, ...right];
    pts.forEach(([px, py], i) => {
      if (k === 0 && i === 0) body.moveTo(px, py);
      else body.lineTo(px, py);
    });
  });
  body.closePath();
  // Its shadow, the same shape, just behind and below: pressed flat against the rock.
  {
    const ctx = art.fill;
    ctx.save();
    ctx.translate(flat ? 4 : 3, flat ? 7 : 5);
    ctx.fillStyle = flat ? 'rgba(14, 12, 40, 0.45)' : 'rgba(14, 12, 40, 0.35)';
    ctx.fill(body);
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.36, r * 0.36 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  art.solid(ellipsePath(x, y, r * 0.36, r * 0.36 * squash), color, 0);
  art.solid(body, color, 2);
  art.solid(ellipsePath(x, y, r * 0.34, r * 0.34 * squash), color, 0);
  // A lighter ridge down each arm, and bumps along it.
  for (const { spine, width } of arms) {
    const ridge = new Path2D();
    spine.forEach(([px, py], i) => (i === 0 ? ridge.moveTo(px, py - 2) : ridge.lineTo(px, py - 2)));
    art.outline(ridge, Math.max(2, width * 0.35), 'rgba(255, 220, 170, 0.35)');
    spine.forEach(([px, py], i) => {
      if (i === 0 || i === spine.length - 1) return;
      const s = Math.max(1.5, width * 0.18 * (1 - i / spine.length));
      art.solid(ellipsePath(px + (rand() - 0.5) * 3, py - 1, s, s * 0.8), dots, 0);
    });
  }
  art.solid(ellipsePath(x, y - 1, r * 0.08, r * 0.08 * squash), dots, 0);
}

/** A clump of blue-black mussels, packed in, all pointing roughly the same way. */
export function mussels(art: Art, x: number, y: number, w: number, h: number, count: number): void {
  const { rand } = art;
  for (let i = 0; i < count; i++) {
    const mx = x + (rand() - 0.5) * w;
    const my = y + (rand() - 0.5) * h;
    const len = 14 + rand() * 12;
    const rot = -1.2 + (rand() - 0.5) * 0.9;
    art.solid(ellipsePath(mx, my, len, len * 0.42, rot), rand() > 0.3 ? '#24264a' : '#33355e', 1.4);
    art.solid(
      ellipsePath(mx - 2, my - 3, len * 0.5, len * 0.12, rot),
      'rgba(140, 160, 220, 0.6)',
      0,
    );
  }
}

/** Magenta coralline algae crusted over a patch of rock, flecked with pale pink. */
export function corallineCrust(art: Art, x: number, y: number, rx: number, ry: number): void {
  const { rand } = art;
  art.solid(lumpyPath(x, y, rx, ry, rand, 10), rand() > 0.5 ? '#d860a0' : '#c84a90', 0);
  for (let k = 0; k < (rx * ry) / 90; k++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand());
    art.solid(
      ellipsePath(
        x + Math.cos(a) * rx * d * 0.85,
        y + Math.sin(a) * ry * d * 0.85,
        2 + rand() * 3,
        2 + rand() * 2,
      ),
      rand() > 0.5 ? '#f6a8cc' : '#ffd0e4',
      0,
    );
  }
}

/** A sprig of branching coralline: stiff pink twigs, beaded at the joints. */
export function corallineSprig(art: Art, x: number, y: number, h: number): void {
  const { fill: ctx, rand } = art;
  const branch = (bx: number, by: number, len: number, angle: number, depth: number): void => {
    const ex = bx + Math.cos(angle) * len;
    const ey = by + Math.sin(angle) * len;
    ctx.strokeStyle = depth % 2 ? '#f080b8' : '#e0609a';
    ctx.lineWidth = Math.max(2, 5 - depth);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.fillStyle = '#ffc0dc';
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(1.5, 3.5 - depth * 0.6), 0, Math.PI * 2);
    ctx.fill();
    if (depth >= 4) return;
    for (const turn of [-0.45, 0.45]) {
      if (rand() < 0.15) continue;
      branch(ex, ey, len * (0.7 + rand() * 0.15), angle + turn + (rand() - 0.5) * 0.3, depth + 1);
    }
  };
  branch(x, y, h * 0.32, -Math.PI / 2 + (rand() - 0.5) * 0.4, 0);
}

/**
 * A cluster of acorn barnacles: little volcano cones packed together, shell-coloured
 * (muted, so they sit into the rock), each with its dark slit of a door on top.
 */
export function barnacles(art: Art, x: number, y: number, spread: number, count: number): void {
  const { rand } = art;
  const cones: [number, number, number][] = [];
  for (let i = 0; i < count * 3 && cones.length < count; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * spread * 0.5;
    const bx = x + Math.cos(a) * d;
    const by = y + Math.sin(a) * d * 0.4;
    const r = 5 + rand() * 5;
    if (cones.some(([cx, cy, cr]) => Math.hypot(cx - bx, (cy - by) * 2) < (cr + r) * 0.7)) continue;
    cones.push([bx, by, r]);
  }
  cones.sort((a, b) => a[1] - b[1]);
  for (const [bx, by, r] of cones) {
    const cone = new Path2D();
    cone.moveTo(bx - r, by);
    cone.lineTo(bx - r * 0.45, by - r * 1.1);
    cone.lineTo(bx + r * 0.45, by - r * 1.1);
    cone.lineTo(bx + r, by);
    cone.closePath();
    art.solid(cone, '#bdb4c4', 1.2);
    art.solid(
      ellipsePath(bx - r * 0.35, by - r * 0.5, r * 0.25, r * 0.4),
      'rgba(235, 228, 240, 0.7)',
      0,
    );
    art.solid(ellipsePath(bx, by - r * 1.1, r * 0.42, r * 0.16), '#4a4458', 0);
  }
}

/** Cobbles in the same slate-violets as the back wall, so it all reads as one rock. */
const COBBLES = [
  ['#4f4c80', '#6a68a0', '#2e2c4c'],
  ['#555286', '#7270a8', '#2e2c4c'],
  ['#48467a', '#64629a', '#2a2848'],
  ['#5a5688', '#76729e', '#302c4e'],
] as const;

/** A rounded cobble, lit from above, sometimes crusted pink or spotted with barnacles. */
export function cobble(art: Art, x: number, y: number, r: number): void {
  const { rand } = art;
  const [mid, light] = COBBLES[Math.floor(rand() * COBBLES.length)] ?? COBBLES[0];
  art.solid(
    ellipsePath(x + r * 0.15, y + r * 0.05, r * 1.05, r * 0.32),
    'rgba(10, 14, 30, 0.3)',
    0,
  );
  art.solid(lumpyPath(x, y - r * 0.4, r, r * 0.62, rand, Math.max(6, r / 4)), mid, 2);
  art.solid(ellipsePath(x - r * 0.25, y - r * 0.68, r * 0.45, r * 0.18, -0.15), light, 0);
  const extra = rand();
  if (extra < 0.3) cutePlant(art, x + r * 0.5, y - r * 0.1, r / 50);
  else if (extra < 0.45) barnacles(art, x, y - r * 0.6, r, Math.round(r / 6));
}

/** A tuft of bright surfgrass, swept to one side. */
export function surfgrass(art: Art, x: number, y: number, h: number): void {
  const { fill: ctx, rand } = art;
  for (let k = 0; k < 7; k++) {
    ctx.strokeStyle = k % 2 ? '#5ac85a' : '#7ae070';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const bx = x + (k - 3) * 4;
    ctx.moveTo(bx, y);
    const sway = 18 + rand() * 20;
    ctx.quadraticCurveTo(bx + sway * 0.4, y - h * 0.6, bx + sway, y - h * (0.8 + rand() * 0.3));
    ctx.stroke();
  }
}

/**
 * A really pretty sea shell, cartoon-style (a conch, after a reference): lying on its
 * side, a rounded ringed spire on the left, a big angular body whorl, the opening a long
 * dark cavity along the top right, and the lip tapering out to a point. Shapes are laid
 * out on the reference's own grid (about 960 × 480, resting at y = 440), then scaled.
 */
export function prettyShell(art: Art, x: number, y: number, s: number): void {
  const { fill: ctx } = art;
  const k = 0.58 * s;
  // Tilted a little (spire up), pivoting where it sits; sunk into the sand.
  const tilt = 0.16;
  const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
  const T = (ix: number, iy: number): [number, number] => {
    const dx = (ix - 480) * k;
    const dy = (iy - 400) * k;
    return [x + dx * ct - dy * st, y + dx * st + dy * ct];
  };
  /** A smooth closed shape through points (curving through their midpoints). */
  const smooth = (pts: readonly [number, number][], closed = true): Path2D => {
    const p = new Path2D();
    const q = pts.map(([a, b]) => T(a, b));
    const n = q.length;
    const mid = (i: number): [number, number] => {
      const a = q[i % n] ?? [0, 0];
      const b = q[(i + 1) % n] ?? [0, 0];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
    if (closed) {
      p.moveTo(...mid(n - 1));
      for (let i = 0; i < n; i++) p.quadraticCurveTo(...(q[i] ?? [0, 0]), ...mid(i));
      p.closePath();
    } else {
      p.moveTo(...(q[0] ?? [0, 0]));
      for (let i = 1; i < n - 1; i++) p.quadraticCurveTo(...(q[i] ?? [0, 0]), ...mid(i));
      p.lineTo(...(q[n - 1] ?? [0, 0]));
    }
    return p;
  };
  const line = (pts: readonly [number, number][], width: number, color: string): void => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width * k * 2.4;
    ctx.lineCap = 'round';
    ctx.stroke(smooth(pts, false));
    ctx.restore();
  };

  // The whole silhouette, in the shell's middle tone, with the one outline.
  const shell = smooth([
    [38, 215],
    [80, 168],
    [140, 128],
    [200, 98],
    [262, 82],
    [328, 30],
    [420, 62],
    [540, 44],
    [660, 38],
    [735, 80],
    [800, 175],
    [880, 280],
    [940, 352],
    [880, 372],
    [720, 352],
    [560, 372],
    [530, 448],
    [400, 462],
    [320, 410],
    [270, 345],
    [180, 318],
    [100, 292],
    [50, 262],
  ]);
  art.solid(shell, '#e9975a', 3);

  ctx.save();
  ctx.clip(shell);
  // The front face of the body: the light, lit part.
  ctx.fillStyle = '#f4bd88';
  ctx.fill(
    smooth([
      [322, 40],
      [400, 100],
      [470, 190],
      [560, 250],
      [700, 285],
      [900, 330],
      [700, 330],
      [540, 335],
      [420, 345],
      [320, 345],
      [300, 230],
      [300, 120],
    ]),
  );
  // The opening: a long dark cavity under the top rim.
  const cavity = smooth([
    [420, 64],
    [540, 48],
    [660, 44],
    [728, 84],
    [790, 178],
    [860, 270],
    [905, 318],
    [800, 292],
    [660, 262],
    [560, 228],
    [490, 168],
    [445, 104],
  ]);
  ctx.fillStyle = '#b8582a';
  ctx.fill(cavity);
  // Deeper inside, darker.
  ctx.fillStyle = '#8e3e1e';
  ctx.fill(
    smooth([
      [470, 90],
      [600, 70],
      [690, 110],
      [740, 190],
      [700, 220],
      [600, 200],
      [520, 150],
    ]),
  );
  // The spire's rings, each with a light stripe.
  for (const [rx, top, bottom] of [
    [100, 160, 290],
    [150, 128, 305],
    [205, 100, 318],
    [258, 82, 335],
  ] as const) {
    ctx.fillStyle = 'rgba(255, 232, 200, 0.95)';
    ctx.beginPath();
    ctx.ellipse(
      ...T(rx - 22, (top + bottom) / 2 - 10),
      9 * k,
      ((bottom - top) / 2 - 22) * k,
      0.05,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    line(
      [
        [rx - 6, top + 4],
        [rx + 6, (top + bottom) / 2],
        [rx - 4, bottom - 4],
      ],
      6,
      '#c0663a',
    );
  }
  // A highlight along the tip.
  ctx.fillStyle = 'rgba(255, 236, 210, 0.9)';
  ctx.beginPath();
  ctx.ellipse(...T(70, 212), 14 * k, 20 * k, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // The rim of the opening: a pale edge along the top, and the lower edge of the cavity.
  line(
    [
      [418, 62],
      [540, 44],
      [662, 40],
      [732, 80],
      [796, 176],
      [870, 276],
      [935, 350],
    ],
    7,
    '#fbd2a4',
  );
  line(
    [
      [445, 104],
      [490, 168],
      [560, 228],
      [660, 262],
      [800, 292],
      [905, 318],
    ],
    5,
    '#b2552a',
  );
  // Ridges: short grooves inside the opening, fanning down from the rim.
  for (let r = 0; r < 7; r++) {
    const f = r / 6;
    const ax = 520 + f * 300;
    const ay = 50 + f * f * 190;
    line(
      [
        [ax, ay + 6],
        [ax - 12, ay + 50 - f * 10],
      ],
      4,
      '#9a4422',
    );
  }
  // Growth lines across the face, wavy.
  for (const [y0, y1] of [
    [120, 150],
    [180, 220],
    [250, 290],
  ] as const) {
    line(
      [
        [330, y0],
        [370, y0 + 10],
        [410, y0 - 6],
        [470, (y0 + y1) / 2 + 20],
        [560, y1 + 20],
      ],
      4,
      '#c0663a',
    );
  }
  // A long glossy streak on the lip, and one on the shoulder.
  line(
    [
      [520, 312],
      [640, 300],
      [760, 312],
    ],
    5,
    'rgba(255, 244, 228, 0.85)',
  );
  line(
    [
      [318, 60],
      [330, 180],
      [334, 330],
    ],
    5,
    'rgba(255, 244, 228, 0.7)',
  );
  // Lodged in sand: a soft mound heaped up over its lower edge, with a few grains.
  const { rand } = art;
  const mound = new Path2D();
  const top = (mx: number): number => {
    const t = (mx + 320) / 680;
    // Heaped up against the shell, highest in front of its belly, tapering at both ends.
    return -(Math.sin(t * Math.PI) ** 0.8 * 95 + Math.sin(t * 17) * 6);
  };
  mound.moveTo(x - 320 * k, y + 45 * k);
  for (let mx = -320; mx <= 360; mx += 20) mound.lineTo(x + mx * k, y + (top(mx) + 40) * k);
  mound.lineTo(x + 360 * k, y + 45 * k);
  mound.quadraticCurveTo(x + 20 * k, y + 70 * k, x - 320 * k, y + 45 * k);
  mound.closePath();
  art.solid(mound, '#b6aaa0', 0);
  // Ripples on the drift, and its shaded front.
  ctx.save();
  ctx.clip(mound);
  ctx.strokeStyle = 'rgba(120, 100, 90, 0.45)';
  ctx.lineWidth = 3 * k;
  for (let r = 0; r < 4; r++) {
    ctx.beginPath();
    ctx.moveTo(x - 200 * k + r * 40 * k, y + (r * 14 - 10) * k);
    ctx.quadraticCurveTo(
      x + r * 20 * k,
      y + (r * 14 - 30) * k,
      x + 220 * k - r * 30 * k,
      y + (r * 14 - 8) * k,
    );
    ctx.stroke();
  }
  ctx.restore();
  for (let g = 0; g < 40; g++) {
    const gx = x + (rand() - 0.5) * 560 * k;
    const gy = y + (top(gx / k - x / k) + 40 + rand() * 50) * k;
    ctx.fillStyle = rand() > 0.5 ? '#948aa2' : '#d6cab8';
    ctx.beginPath();
    ctx.ellipse(gx, gy, (2 + rand() * 3) * k, (1.5 + rand() * 2) * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export type PlantKind = 'grapes' | 'feather' | 'bubbles' | 'sprout';

/**
 * A cute little sea plant, standing at (x, y), `s` times normal size:
 * - grapes: a stalk with clusters of round green beads (sea grapes);
 * - feather: frilly red fronds;
 * - bubbles: a huddle of shiny green spheres (bubble algae);
 * - sprout: two or three golden kelp blades.
 */
export function cutePlant(art: Art, x: number, y: number, s = 1, kind?: PlantKind): void {
  const { fill: ctx, rand } = art;
  const kinds: PlantKind[] = ['grapes', 'feather', 'bubbles', 'sprout'];
  const k = kind ?? kinds[Math.floor(rand() * kinds.length)] ?? 'grapes';
  if (k === 'grapes') {
    for (let stalk = 0; stalk < 3; stalk++) {
      const sx = x + (stalk - 1) * 12 * s;
      const h = (40 + rand() * 20) * s;
      ctx.strokeStyle = '#3f8a4a';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.quadraticCurveTo(sx + (stalk - 1) * 8 * s, y - h * 0.6, sx + (stalk - 1) * 6 * s, y - h);
      ctx.stroke();
      for (let b = 0; b < 6; b++) {
        const t = 0.35 + (b / 6) * 0.65;
        const bx = sx + (stalk - 1) * 6 * s * t + (b % 2 ? 6 : -6) * s;
        const by = y - h * t;
        art.solid(ellipsePath(bx, by, 5 * s, 5 * s), b % 3 ? '#7ad870' : '#9ae88a', 1.2);
      }
    }
  } else if (k === 'feather') {
    for (let f = 0; f < 4; f++) {
      const a = -Math.PI / 2 + (f - 1.5) * 0.35;
      const len = (38 + rand() * 18) * s;
      const ex = x + Math.cos(a) * len;
      const ey = y + Math.sin(a) * len;
      ctx.strokeStyle = '#d04a5a';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + Math.cos(a) * len * 0.5 + 6 * s,
        y + Math.sin(a) * len * 0.5,
        ex,
        ey,
      );
      ctx.stroke();
      // Frills along each frond.
      ctx.lineWidth = 2 * s;
      ctx.strokeStyle = '#f07a8a';
      for (let i = 1; i < 6; i++) {
        const t = i / 6;
        const px = x + (ex - x) * t;
        const py = y + (ey - y) * t;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - 8 * s * (1 - t), py - 4 * s);
        ctx.moveTo(px, py);
        ctx.lineTo(px + 8 * s * (1 - t), py - 4 * s);
        ctx.stroke();
      }
    }
  } else if (k === 'bubbles') {
    const spots: [number, number, number][] = [
      [0, -12, 13],
      [-16, -7, 9],
      [15, -6, 10],
      [-6, -26, 8],
      [10, -22, 7],
    ];
    for (const [dx, dy, r] of spots) {
      art.solid(ellipsePath(x + dx * s, y + dy * s, r * s, r * s * 0.95), '#5ac87a', 1.4);
      art.solid(
        ellipsePath(x + (dx - r * 0.35) * s, y + (dy - r * 0.4) * s, r * 0.3 * s, r * 0.2 * s),
        'rgba(255, 255, 255, 0.85)',
        0,
      );
    }
  } else {
    for (let b = 0; b < 3; b++) {
      const bx = x + (b - 1) * 10 * s;
      const h = (50 + rand() * 25) * s;
      const lean = (b - 1) * 14 * s;
      const blade = new Path2D();
      blade.moveTo(bx - 4 * s, y);
      blade.quadraticCurveTo(bx - 12 * s + lean * 0.5, y - h * 0.5, bx + lean, y - h);
      blade.quadraticCurveTo(bx + 12 * s + lean * 0.5, y - h * 0.5, bx + 4 * s, y);
      blade.closePath();
      art.solid(blade, b % 2 ? '#c8a840' : '#d8b850', 1.6);
    }
  }
}

/** A little garden: two or three different plants side by side. */
export function plantTuft(art: Art, x: number, y: number, s = 1): void {
  const { rand } = art;
  const n = 2 + Math.floor(rand() * 2);
  for (let i = 0; i < n; i++)
    cutePlant(
      art,
      x + (i - (n - 1) / 2) * 34 * s,
      y + (rand() - 0.5) * 8 * s,
      s * (0.8 + rand() * 0.3),
    );
}
