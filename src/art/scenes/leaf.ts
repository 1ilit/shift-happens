import {
  clutter,
  createArt,
  drawForeground,
  drawLaneEdgeStones,
  drawLanes,
  drawVignette,
  ellipsePath,
  GRAPHITE,
  lumpyPath,
  type Art,
  type Layout,
} from './kit';
import { distanceOutsideLanes, lane, type Lane, type Vec } from './paths';

/**
 * Act 2, Tuesday: Facilities' head office, which is a leaf. Two scenes.
 *
 * The lobby, out on the leaf's underside in the water: the shuttle drop-off, leaf hairs,
 * a giant dewdrop, a lookout over the edge, and at the far end the stoma, the way in,
 * where the two guard cells (security, and also the door) stand across the path.
 *
 * Inside the leaf: everything flooded with green-gold light. Along the back wall stand
 * the palisade cells, tall and neat as a row of cubicles (the Green Energy team works in
 * there); the floor is the spongy layer, loose round cells like beanbags with air pockets
 * between. You come in at the left, past the guard cells, and at the right the xylem
 * runs up the wall: the elevator, which only goes up.
 */

export const LEAF_SIZE = { width: 3600, height: 1080 } as const;
export const LOBBY_SIZE = { width: 2600, height: 1080 } as const;

const MAIN_LANE = lane(
  [
    [0, 830],
    [500, 820],
    [1000, 860],
    [1600, 820],
    [2200, 860],
    [2800, 820],
    [3400, 840],
    [3600, 840],
  ],
  110,
);

/** Green Energy: a nook in the palisade wall, up a short branch. */
export const GREEN_ENERGY: Vec = [1500, 560];
const GREEN_LANE = lane(
  [
    [1520, 820],
    [1500, 700],
    [GREEN_ENERGY[0], GREEN_ENERGY[1] + 20],
  ],
  80,
);

/** An air space in the spongy layer, down a branch to the front: where the CO₂ is. */
export const AIR_POCKET: Vec = [2160, 1010];
const AIR_LANE = lane(
  [
    [2140, 850],
    [2160, 940],
    [AIR_POCKET[0], AIR_POCKET[1] - 10],
  ],
  80,
);

/** The xylem (the elevator, up only) and the phloem chute beside it, up a branch at the right. */
export const XYLEM: Vec = [3000, 560];
const XYLEM_LANE = lane(
  [
    [2960, 825],
    [2990, 700],
    [XYLEM[0], XYLEM[1] + 30],
  ],
  80,
);

export const LEAF_LANES: readonly Lane[] = [MAIN_LANE, GREEN_LANE, AIR_LANE, XYLEM_LANE];

/** In through the stoma, at the far left. */
export const LEAF_ENTRY: { from: Vec; to: Vec } = { from: [-40, 830], to: [330, 830] };
/** Just inside the stoma: where the guard cells stand, either side of the way in. */
export const STOMA: Vec = [130, 830];
/**
 * The veins under the palisade: where each runs from and to, and its height. They work
 * like conveyor belts: water in, sugar out (see the leaf script).
 */
export const VEINS: readonly (readonly [number, number])[] = [
  [260, 1270],
  [1790, 2900],
];
export const VEIN_Y = 586;
/** The time clock, just inside the door (base, behind the path). */
export const LEAF_CLOCK: Vec = [560, 700];
/** Where Lumi (night security) stands her rounds, on the main path. */
export const LEAF_LUMI: Vec = [880, 845];
/** The starch basket in the Green Energy nook: the day's sugar, packed for later. */
export const STARCH: Vec = [GREEN_ENERGY[0] - 40, GREEN_ENERGY[1] + 5];

// ---- The lobby ----

const LOBBY_LANE = lane(
  [
    [0, 840],
    [450, 815],
    [900, 850],
    [1350, 825],
    [1800, 850],
    [2250, 828],
    [2600, 825],
  ],
  110,
);

/** The lobby's lookout: down a little path to the leaf's edge, with the tide pool far below. */
export const LOOKOUT: Vec = [420, 1010];
const LOOKOUT_LANE = lane(
  [
    [560, 830],
    [480, 930],
    [LOOKOUT[0], LOOKOUT[1] - 10],
  ],
  80,
);

/** The lobby: a giant dewdrop hanging from the leaf. */
export const DEWDROP: Vec = [760, 640];
/** Where Euglena waits for an interview, out in the lobby. */
export const WAITING: Vec = [1180, 700];

export const LOBBY_LANES: readonly Lane[] = [LOBBY_LANE, LOOKOUT_LANE];

/** Arriving off the shuttle, on the leaf's underside, at the far left of the lobby. */
export const LOBBY_ENTRY: { from: Vec; to: Vec } = { from: [-40, 840], to: [220, 830] };
/** The stoma, at the far end of the lobby: where the guard cells stand across the path. */
export const LOBBY_STOMA: Vec = [2380, 828];

const offPath = (x: number, y: number): number => distanceOutsideLanes(LEAF_LANES, x, y);

function isOpen(x: number, y: number, clearance: number): boolean {
  if (offPath(x, y) < clearance) return false;
  for (const [kx, ky, r] of [
    [...STOMA, 200],
    [...GREEN_ENERGY, 200],
    [...AIR_POCKET, 170],
    [...XYLEM, 220],
    [...LEAF_CLOCK, 120],
  ] as const) {
    if (Math.hypot(x - kx, y - ky) < r) return false;
  }
  return true;
}

export function drawLeafLayout(): Layout {
  const art = createArt(LEAF_SIZE, 61);
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = LEAF_SIZE;

  // Green-gold light everywhere: brightest up the back, where the sun comes through.
  const air = ctx.createLinearGradient(0, 0, 0, h);
  air.addColorStop(0, '#f6f7c8');
  air.addColorStop(0.35, '#cfe79a');
  air.addColorStop(0.55, '#b9d98a');
  air.addColorStop(1, '#a6c97c');
  ctx.fillStyle = air;
  ctx.fillRect(0, 0, w, h);

  drawPalisade(art);
  drawSpongyFloor(art);
  for (const [x0, x1] of VEINS) drawVein(art, x0, x1);
  drawLowerEpidermis(art);
  drawLanes(art, LEAF_LANES, {
    bands: ['#cfe0a0', '#dceab0', '#e6f0c0', '#eef6d0'],
    border: '#6f8f4e',
    ripple: 'rgba(110, 140, 80, 0.3)',
    ripples: 110,
  });

  // The way in: a little sign by the guard cells.
  drawStomaLip(art);
  const things: { y: number; draw: () => void }[] = [
    { y: XYLEM[1] + 20, draw: () => drawXylem(art) },
    { y: GREEN_ENERGY[1] - 10, draw: () => drawGreenEnergySign(art) },
    { y: AIR_POCKET[1] - 40, draw: () => drawAirPocket(art) },
  ];
  // Spongy cells: round green cells, loosely packed with air between, bunched in clumps.
  for (let i = 0; i < 160; i++) {
    const x = 120 + rand() * (w - 120);
    const y = 630 + rand() * (h - 680);
    const r = 26 + rand() * 30;
    if (!isOpen(x, y, 30 + r * 0.6)) continue;
    things.push({ y: y + r * 0.3, draw: () => drawSpongyCell(art, x, y, r) });
  }
  things.push(
    ...clutter(art, {
      seed: 505,
      count: 8,
      area: { x0: 0, x1: w, y0: 600, y1: h - 30 },
      avoid: (x, y) => !isOpen(x, y, 25),
      warmth: 0.3,
    }),
  );
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawLaneEdgeStones(art, LEAF_LANES, '#86a860');
  drawForeground(
    art,
    [
      [120, 1130, 190],
      [1250, 1170, 140],
      [3480, 1120, 210],
    ],
    '#6f9a58',
  );
  drawVignette(art, 0.5, 0.3, 0.18);
  return art.layout;
}

/**
 * The top of the leaf, like a textbook cross-section: the waxy cuticle (a thin bright
 * green skin: the glass ceiling), a row of tan upper-epidermis cells under it, and the
 * palisade layer, tall capsule cells packed side by side like cubicles, speckled with
 * chloroplasts, each with its nucleus.
 */
function drawPalisade(art: Art): void {
  const { fill: ctx, rand } = art;
  // Behind the cells: a dark green, so the gaps between them read as depth.
  const back = new Path2D();
  back.rect(-20, -20, art.width + 40, 560);
  art.solid(back, '#5f8f50', 0);
  // The palisade cells: tall capsules, every one a little different (width, height,
  // a slight lean, a lumpy outline).
  let px = 4;
  while (px < art.width + 40) {
    const x = px;
    const wd = 80 + rand() * 40;
    const top = 84 + rand() * 20;
    // Ending above the floor (which starts at 520), so none get cut off by it.
    const foot = 508 - rand() * 60;
    const cell = organicCell(x + wd / 2, top, foot, wd / 2 - 3, (rand() - 0.5) * 14, rand);
    const g = ctx.createLinearGradient(x, 0, x + wd, 0);
    g.addColorStop(0, '#c4e6b0');
    g.addColorStop(0.45, '#a6d698');
    g.addColorStop(1, '#7fb880');
    art.solid(cell, g, 2.6);
    // Speckles: chloroplasts, everywhere.
    for (let k = 0; k < 26; k++) {
      const cx = x + 12 + rand() * (wd - 24);
      const cy = top + 20 + rand() * (foot - top - 50);
      ctx.fillStyle = rand() > 0.5 ? 'rgba(70, 130, 70, 0.55)' : 'rgba(210, 240, 190, 0.6)';
      ctx.fill(ellipsePath(cx, cy, 2.6, 2.6));
    }
    // The nucleus, low down.
    art.solid(
      ellipsePath(x + wd * (0.35 + rand() * 0.3), foot - 70 - rand() * 60, 9, 8),
      '#3f7a44',
      0,
    );
    px += wd + 2;
  }
  // The upper epidermis: a row of flat tan cells, each a little lumpy.
  for (let ex = -30; ex < art.width + 40;) {
    const wd = 110 + rand() * 90;
    const cell = lumpyBox(ex + wd / 2, 54 + (rand() - 0.5) * 6, wd / 2 - 3, 30 + rand() * 4, rand);
    art.solid(cell, '#cdbf7c', 2.4);
    for (let k = 0; k < 10; k++) {
      ctx.fillStyle = 'rgba(140, 120, 60, 0.45)';
      ctx.fill(ellipsePath(ex + 14 + rand() * (wd - 30), 34 + rand() * 40, 2.2, 2.2));
    }
    ex += wd;
  }
  // The cuticle: a thin, waxy, bright green skin right along the top.
  const cuticle = new Path2D();
  cuticle.rect(-20, -20, art.width + 40, 40);
  art.solid(cuticle, '#7cbc4a', 2.6);
  // Light coming in through it.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const glow = ctx.createLinearGradient(0, 0, 0, 220);
  glow.addColorStop(0, 'rgba(255, 252, 220, 0.55)');
  glow.addColorStop(1, 'rgba(255, 252, 220, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, art.width, 220);
  ctx.restore();
}

/**
 * The spongy layer, which is the floor: the air spaces between its cells, a warm khaki
 * with darker hollows (fill only; the cells are drawn as things on top).
 */
function drawSpongyFloor(art: Art): void {
  const { fill: ctx, rand } = art;
  const floor = new Path2D();
  floor.rect(-20, 520, art.width + 40, art.height - 500);
  const g = ctx.createLinearGradient(0, 520, 0, art.height);
  g.addColorStop(0, '#a8a062');
  g.addColorStop(0.4, '#c9c088');
  g.addColorStop(1, '#bdb27a');
  art.solid(floor, g, 0);
  for (let i = 0; i < 60; i++) {
    const x = rand() * art.width;
    const y = 600 + rand() * (art.height - 600);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(120, 110, 60, 0.3)' : 'rgba(230, 226, 180, 0.35)';
    ctx.fill(lumpyPath(x, y, 30 + rand() * 50, 12 + rand() * 16, rand, 10));
  }
}

/**
 * A vein (a vascular bundle) running along under the palisade: a lilac sheath round a
 * bundle of tan tubes, cut open at its ends to show the rings of xylem inside.
 */
function drawVein(art: Art, x0: number, x1: number): void {
  const y = VEIN_Y;
  const r = 34;
  const sheath = new Path2D();
  sheath.roundRect(x0, y - r, x1 - x0, r * 2, r);
  art.solid(sheath, '#b8aed4', 2.6);
  const core = new Path2D();
  core.roundRect(x0 + 14, y - r + 12, x1 - x0 - 28, r * 2 - 24, r - 12);
  art.solid(core, '#bfa884', 2);
  // Fibres running along it.
  const fibres = new Path2D();
  for (let k = -2; k <= 2; k++) {
    fibres.moveTo(x0 + 30, y + k * 7);
    fibres.lineTo(x1 - 30, y + k * 7 + (k % 2) * 2);
  }
  art.outline(fibres, 1.2, '#8a7458');
  // The cut ends: rings of little tubes.
  for (const ex of [x0 + r, x1 - r]) {
    art.solid(ellipsePath(ex, y, r - 4, r - 4), '#cfc4e2', 2.2);
    art.solid(ellipsePath(ex, y, r - 14, r - 14), '#d8c49a', 1.8);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      art.solid(ellipsePath(ex + Math.cos(a) * 11, y + Math.sin(a) * 11, 4, 4), '#a88c64', 1);
    }
  }
}

/** The lower epidermis: a row of tan cells along the very bottom. */
function drawLowerEpidermis(art: Art): void {
  const { rand } = art;
  const top = art.height - 36;
  for (let x = -30; x < art.width + 40;) {
    const wd = 110 + rand() * 80;
    art.solid(lumpyBox(x + wd / 2, top + 30, wd / 2 - 3, 30, rand), '#cdbf7c', 2.4);
    x += wd;
  }
}

/**
 * A palisade cell's outline: a tall capsule with a domed top and a rounder foot, its
 * sides gently wobbling, leaning `lean` pixels over its height.
 */
function organicCell(
  cx: number,
  top: number,
  foot: number,
  half: number,
  lean: number,
  rand: () => number,
): Path2D {
  const pts: [number, number][] = [];
  const steps = 7;
  const wob = (): number => (rand() - 0.5) * half * 0.12;
  const sideTop = top + half * 0.5;
  const sideFoot = foot - half * 0.9;
  // Down the right side, round the foot, up the left side, over the domed top.
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    pts.push([cx + half + wob() + lean * t, sideTop + t * (sideFoot - sideTop)]);
  }
  for (let k = 1; k < 6; k++) {
    const a = (k / 6) * Math.PI;
    pts.push([cx + lean + Math.cos(a) * half, sideFoot + Math.sin(a) * half * 0.9]);
  }
  for (let k = steps; k >= 0; k--) {
    const t = k / steps;
    pts.push([cx - half + wob() + lean * t, sideTop + t * (sideFoot - sideTop)]);
  }
  for (let k = 1; k < 6; k++) {
    const a = Math.PI + (k / 6) * Math.PI;
    pts.push([cx + Math.cos(a) * half * (0.95 + rand() * 0.1), sideTop + Math.sin(a) * half * 0.5]);
  }
  return smoothClosed(pts);
}

/** A flat, softly lumpy cell (the epidermis): a rounded box with uneven edges. */
function lumpyBox(cx: number, cy: number, hw: number, hh: number, rand: () => number): Path2D {
  const pts: [number, number][] = [];
  const n = 16;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    const r = 1 + (rand() - 0.5) * 0.08;
    pts.push([
      cx + Math.sign(c) * Math.abs(c) ** 0.45 * hw * r,
      cy + Math.sign(sn) * Math.abs(sn) ** 0.45 * hh * r,
    ]);
  }
  return smoothClosed(pts);
}

/** A smooth closed curve through points (midpoint quadratics). */
function smoothClosed(pts: readonly [number, number][]): Path2D {
  const p = new Path2D();
  const n = pts.length;
  const mid = (i: number): [number, number] => {
    const [ax, ay] = pts[i % n] ?? [0, 0];
    const [bx, by] = pts[(i + 1) % n] ?? [0, 0];
    return [(ax + bx) / 2, (ay + by) / 2];
  };
  const [sx, sy] = mid(0);
  p.moveTo(sx, sy);
  for (let i = 1; i <= n; i++) {
    const [qx, qy] = pts[i % n] ?? [0, 0];
    const [mx, my] = mid(i);
    p.quadraticCurveTo(qx, qy, mx, my);
  }
  p.closePath();
  return p;
}

/** One spongy cell: round and green, speckled with chloroplasts, its nucleus showing. */
function drawSpongyCell(art: Art, x: number, y: number, r: number): void {
  const { fill: ctx, rand } = art;
  art.solid(ellipsePath(x + r * 0.15, y + r * 0.5, r, r * 0.3), 'rgba(80, 70, 30, 0.25)', 0);
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r * 1.2);
  g.addColorStop(0, '#cdeab8');
  g.addColorStop(1, '#86bf80');
  art.solid(lumpyPath(x, y, r, r * 0.85, rand, 10), g, 2.4);
  for (let k = 0; k < 8; k++) {
    ctx.fillStyle = 'rgba(70, 130, 70, 0.55)';
    ctx.fill(ellipsePath(x + (rand() - 0.5) * r * 1.3, y + (rand() - 0.5) * r, 2.4, 2.4));
  }
  art.solid(
    ellipsePath(x + (rand() - 0.5) * r * 0.6, y + (rand() - 0.5) * r * 0.4, r * 0.16, r * 0.14),
    '#3f7a44',
    0,
  );
}

/** A sign by the way in (the guard cells stand either side of it): STOMA · SECURITY. */
function drawStomaLip(art: Art): void {
  const x = 330;
  const post = new Path2D();
  post.rect(x - 6, 470, 12, 170);
  art.solid(post, '#a77d55', 2.2);
  const board = new Path2D();
  board.roundRect(x - 120, 400, 240, 80, 12);
  art.solid(board, '#f4ead2', 2.6);
  sign(art, x, 428, 'STOMA · SECURITY', 24);
  sign(art, x, 458, '(staff entrance)', 18);
}

/** The xylem (a water-filled tube up the wall: the elevator) and the phloem beside it. */
function drawXylem(art: Art): void {
  const { fill: ctx } = art;
  const [x, y] = XYLEM;
  for (const [dx, wd, color, label] of [
    [-60, 90, '#7cc4d8', 'XYLEM ↑'],
    [70, 70, '#e8c27a', 'PHLOEM ↓'],
  ] as const) {
    const tube = new Path2D();
    tube.roundRect(x + dx - wd / 2, -20, wd, y + 20, 30);
    const g = ctx.createLinearGradient(x + dx - wd / 2, 0, x + dx + wd / 2, 0);
    g.addColorStop(0, color);
    g.addColorStop(0.5, '#ffffff');
    g.addColorStop(1, color);
    art.solid(tube, g, 3);
    // Rings up the tube.
    const rings = new Path2D();
    for (let ry = 60; ry < y - 20; ry += 70) {
      rings.moveTo(x + dx - wd / 2 + 6, ry);
      rings.quadraticCurveTo(x + dx, ry + 10, x + dx + wd / 2 - 6, ry);
    }
    art.outline(rings, 1.6, '#4a6a70');
    sign(art, x + dx, y - 30, label, 22);
  }
  // The elevator doors at the foot of the xylem.
  const door = new Path2D();
  door.roundRect(x - 100, y - 110, 80, 110, 12);
  art.solid(door, '#d8eef0', 2.6);
}

/** A little hanging sign for Green Energy. */
function drawGreenEnergySign(art: Art): void {
  const [x, y] = GREEN_ENERGY;
  const board = new Path2D();
  board.roundRect(x - 120, y - 250, 240, 60, 12);
  art.solid(board, '#f4f8dc', 2.6);
  sign(art, x, y - 220, 'GREEN ENERGY', 28);
}

/** An air space: a pale bubble-filled gap between spongy cells. */
function drawAirPocket(art: Art): void {
  const { rand } = art;
  const [x, y] = AIR_POCKET;
  art.solid(lumpyPath(x, y, 120, 46, rand, 14), 'rgba(236, 248, 248, 0.85)', 2.4);
  for (let k = 0; k < 6; k++) {
    const r = 8 + rand() * 12;
    art.solid(
      ellipsePath(x + (rand() - 0.5) * 160, y - 10 + (rand() - 0.5) * 40, r, r),
      'rgba(255, 255, 255, 0.8)',
      1.4,
    );
  }
}

function sign(art: Art, x: number, y: number, text: string, size: number): void {
  const ctx = art.line;
  ctx.save();
  ctx.fillStyle = GRAPHITE;
  ctx.font = `700 ${size}px 'Gaegu', 'Comic Sans MS', cursive`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

const offLobbyPath = (x: number, y: number): number => distanceOutsideLanes(LOBBY_LANES, x, y);

/** The lobby: the leaf's underside, out in the water, with the stoma at the far end. */
export function drawLobbyLayout(): Layout {
  const art = createArt(LOBBY_SIZE, 67);
  const { fill: ctx } = art;
  const { width: w, height: h } = LOBBY_SIZE;
  ctx.fillStyle = '#a6c97c';
  ctx.fillRect(0, 0, w, h);
  drawLobbyBackdrop(art);
  drawLanes(art, LOBBY_LANES, {
    bands: ['#cfe0a0', '#dceab0', '#e6f0c0', '#eef6d0'],
    border: '#6f8f4e',
    ripple: 'rgba(110, 140, 80, 0.3)',
    ripples: 50,
  });
  const things: { y: number; draw: () => void }[] = [
    { y: DEWDROP[1] + 40, draw: () => drawDewdrop(art) },
    { y: 620, draw: () => drawDropOffSign(art) },
    { y: LOOKOUT[1] + 40, draw: () => drawLookout(art) },
    { y: 640, draw: () => drawStomaSign(art) },
  ];
  // Leaf hairs (trichomes): tall, white and fuzzy.
  for (const [x, y, hgt] of [
    [90, 600, 420],
    [340, 580, 360],
    [640, 1040, 300],
    [1080, 590, 400],
    [880, 1050, 260],
    [1320, 610, 340],
    [1560, 1050, 300],
    [1700, 590, 430],
    [1980, 600, 380],
    [2150, 1040, 280],
  ] as const) {
    things.push({ y, draw: () => drawTrichome(art, x, y, hgt) });
  }
  const free = (x: number, y: number): boolean =>
    offLobbyPath(x, y) > 25 &&
    Math.hypot(x - DEWDROP[0], y - DEWDROP[1]) > 200 &&
    Math.hypot(x - LOOKOUT[0], y - LOOKOUT[1]) > 170 &&
    Math.hypot(x - WAITING[0], y - WAITING[1]) > 150 &&
    Math.hypot(x - LOBBY_STOMA[0], y - LOBBY_STOMA[1]) > 200;
  things.push(
    ...clutter(art, {
      seed: 507,
      count: 20,
      area: { x0: 0, x1: w, y0: 600, y1: h - 30 },
      avoid: (x, y) => !free(x, y),
      warmth: 0.3,
    }),
  );
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);
  drawLaneEdgeStones(art, LOBBY_LANES, '#86a860');
  drawVignette(art, 0.5, 0.3, 0.18);
  return art.layout;
}

/** A sign by the way in: STOMA · SECURITY, pointing on into the leaf. */
function drawStomaSign(art: Art): void {
  const [x] = LOBBY_STOMA;
  const post = new Path2D();
  post.rect(x - 6, 470, 12, 170);
  art.solid(post, '#a77d55', 2.2);
  const board = new Path2D();
  board.roundRect(x - 120, 400, 240, 80, 12);
  art.solid(board, '#f4ead2', 2.6);
  sign(art, x, 428, 'STOMA · SECURITY', 24);
  sign(art, x, 458, 'way in →', 20);
}

/**
 * The lobby, out on the leaf's underside: open water behind (sunlit, rays slanting down),
 * and the leaf's pale skin underfoot.
 */
function drawLobbyBackdrop(art: Art): void {
  const { fill: ctx } = art;
  const wall = art.width + 40;
  const water = ctx.createLinearGradient(0, 0, 0, 560);
  water.addColorStop(0, '#e8f8e8');
  water.addColorStop(1, '#8fd0c4');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, wall, 560);
  // Sun rays through the water.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let k = 0; k < Math.ceil(art.width / 200); k++) {
    const x = 120 + k * 200;
    const ray = new Path2D();
    ray.moveTo(x, 0);
    ray.lineTo(x + 60, 0);
    ray.lineTo(x + 180, 560);
    ray.lineTo(x + 100, 560);
    ray.closePath();
    ctx.fillStyle = 'rgba(255, 250, 220, 0.25)';
    ctx.fill(ray);
  }
  ctx.restore();
  // The leaf's underside: a pale, slightly veined skin to stand on.
  const skin = new Path2D();
  skin.rect(-20, 560, wall + 20, art.height - 540);
  const g = ctx.createLinearGradient(0, 560, 0, art.height);
  g.addColorStop(0, '#d6eab8');
  g.addColorStop(1, '#b8d898');
  art.solid(skin, g, 0);
  const veins = new Path2D();
  for (let k = 0; k < 5; k++) {
    veins.moveTo(-20, 600 + k * 100);
    veins.quadraticCurveTo(wall * 0.5, 580 + k * 110, wall, 640 + k * 90);
  }
  art.outline(veins, 1.4, '#8aac6a');
}

/** A leaf hair (trichome): a tall white shaft, fuzzy with little side hairs. */
function drawTrichome(art: Art, x: number, y: number, hgt: number): void {
  const shaft = new Path2D();
  shaft.moveTo(x - 14, y);
  shaft.quadraticCurveTo(x - 10, y - hgt * 0.6, x + 6, y - hgt);
  shaft.quadraticCurveTo(x + 14, y - hgt * 0.6, x + 14, y);
  shaft.closePath();
  art.solid(shaft, '#f4f8ec', 2.4);
  const fuzz = new Path2D();
  for (let k = 1; k < 7; k++) {
    const t = k / 7;
    const fx = x + t * 6;
    const fy = y - t * hgt;
    fuzz.moveTo(fx - 10, fy);
    fuzz.lineTo(fx - 22, fy - 10);
    fuzz.moveTo(fx + 10, fy);
    fuzz.lineTo(fx + 22, fy - 12);
  }
  art.outline(fuzz, 1.4, '#9aa890');
}

/** A giant drop of dew, clinging to the underside: you can see the whole lobby in it. */
function drawDewdrop(art: Art): void {
  const { fill: ctx } = art;
  const [x, y] = DEWDROP;
  const drop = new Path2D();
  drop.ellipse(x, y - 40, 110, 120, 0, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(x - 40, y - 90, 10, x, y - 40, 130);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, '#c8eef0');
  g.addColorStop(1, '#78bccc');
  art.solid(drop, g, 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.fill(ellipsePath(x - 44, y - 100, 26, 14, -0.5));
}

/** The shuttle's drop-off sign. */
function drawDropOffSign(art: Art): void {
  const x = 260;
  const y = 620;
  const post = new Path2D();
  post.rect(x - 6, y - 150, 12, 150);
  art.solid(post, '#a77d55', 2.2);
  const board = new Path2D();
  board.roundRect(x - 90, y - 200, 180, 70, 12);
  art.solid(board, '#f4ead2', 2.6);
  sign(art, x, y - 178, 'DROP-OFF', 26);
  sign(art, x, y - 150, 'leaf (underside)', 18);
}

/** The leaf's edge: a frayed drop, and far below through the water, the tide pool. */
function drawLookout(art: Art): void {
  const { fill: ctx } = art;
  const [x, y] = LOOKOUT;
  const view = new Path2D();
  view.ellipse(x, y + 60, 190, 70, 0, 0, Math.PI * 2);
  const g = ctx.createLinearGradient(0, y, 0, y + 130);
  g.addColorStop(0, '#9ad8d0');
  g.addColorStop(1, '#e8d4a4');
  art.solid(view, g, 3);
  // Specks far below: pink rocks, a beige blob on a rock.
  for (const [dx, dy, r, c] of [
    [-60, 80, 9, '#e0a8ae'],
    [20, 90, 7, '#e6d8c2'],
    [70, 76, 8, '#e0a8ae'],
  ] as const) {
    ctx.fillStyle = c;
    ctx.fill(ellipsePath(x + dx, y + dy, r, r * 0.6));
  }
}
