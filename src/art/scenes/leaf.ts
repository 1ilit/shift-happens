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
 * Scene 5, "Inside the Leaf" (Act 2, Tuesday): Facilities' head office, which is a leaf.
 * Everything is flooded with green-gold light. Along the back wall stand the palisade
 * cells, tall and neat as a row of cubicles (the Green Energy team works in there); the
 * floor is the spongy layer, loose round cells like beanbags with air pockets between.
 * You come in at the left, through a stoma (its two guard cells are security), and at
 * the right, the xylem runs up the wall: the elevator, which only goes up.
 */

export const LEAF_SIZE = { width: 4800, height: 1080 } as const;

/**
 * Where the inside of the leaf begins: everything left of here is the lobby, out on the
 * leaf's underside (in the water); the stoma is the door between.
 */
const IN = 1200;

const MAIN_LANE = lane(
  [
    [0, 840],
    [450, 815],
    [900, 850],
    [IN, 830],
    [IN + 500, 820],
    [IN + 1000, 860],
    [IN + 1600, 820],
    [IN + 2200, 860],
    [IN + 2800, 820],
    [IN + 3400, 840],
  ],
  110,
);

/** Green Energy: a nook in the palisade wall, up a short branch. */
export const GREEN_ENERGY: Vec = [IN + 1500, 560];
const GREEN_LANE = lane(
  [
    [IN + 1520, 820],
    [IN + 1500, 700],
    [GREEN_ENERGY[0], GREEN_ENERGY[1] + 20],
  ],
  80,
);

/** An air space in the spongy layer, down a branch to the front: where the CO₂ is. */
export const AIR_POCKET: Vec = [IN + 2160, 1010];
const AIR_LANE = lane(
  [
    [IN + 2140, 850],
    [IN + 2160, 940],
    [AIR_POCKET[0], AIR_POCKET[1] - 10],
  ],
  80,
);

/** The xylem (the elevator, up only) and the phloem chute beside it, up a branch at the right. */
export const XYLEM: Vec = [IN + 3000, 560];
const XYLEM_LANE = lane(
  [
    [IN + 2960, 825],
    [IN + 2990, 700],
    [XYLEM[0], XYLEM[1] + 30],
  ],
  80,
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

/** The lobby: a giant dewdrop, and where Euglena waits for her interview. */
export const DEWDROP: Vec = [760, 640];
export const WAITING: Vec = [980, 700];

export const LEAF_LANES: readonly Lane[] = [
  MAIN_LANE,
  GREEN_LANE,
  AIR_LANE,
  XYLEM_LANE,
  LOOKOUT_LANE,
];

/** Arriving off the shuttle, on the leaf's underside, at the far left of the lobby. */
export const LEAF_ENTRY: { from: Vec; to: Vec } = { from: [-40, 840], to: [220, 830] };
/** The stoma: the doorway in, where the guard cells stand. */
export const STOMA: Vec = [IN + 470, 825];
/** The time clock, just inside the door (base, behind the path). */
export const LEAF_CLOCK: Vec = [IN + 760, 700];
/** Where Lumi (night security) stands her rounds, on the main path. */
export const LEAF_LUMI: Vec = [IN + 1080, 845];
/** The starch basket in the Green Energy nook: the day's sugar, packed for later. */
export const STARCH: Vec = [GREEN_ENERGY[0] - 40, GREEN_ENERGY[1] + 5];

const offPath = (x: number, y: number): number => distanceOutsideLanes(LEAF_LANES, x, y);

function isOpen(x: number, y: number, clearance: number): boolean {
  if (offPath(x, y) < clearance) return false;
  for (const [kx, ky, r] of [
    [...STOMA, 200],
    [...GREEN_ENERGY, 200],
    [...AIR_POCKET, 170],
    [...XYLEM, 220],
    [...DEWDROP, 200],
    [...WAITING, 150],
    [...LOOKOUT, 170],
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
  drawLobbyBackdrop(art);
  drawLanes(art, LEAF_LANES, {
    bands: ['#cfe0a0', '#dceab0', '#e6f0c0', '#eef6d0'],
    border: '#6f8f4e',
    ripple: 'rgba(110, 140, 80, 0.3)',
    ripples: 110,
  });

  const things: { y: number; draw: () => void }[] = [
    { y: STOMA[1] - 60, draw: () => drawStoma(art) },
    { y: DEWDROP[1] + 40, draw: () => drawDewdrop(art) },
    { y: 620, draw: () => drawDropOffSign(art) },
    { y: LOOKOUT[1] + 40, draw: () => drawLookout(art) },
    { y: XYLEM[1] + 20, draw: () => drawXylem(art) },
    { y: GREEN_ENERGY[1] - 10, draw: () => drawGreenEnergySign(art) },
    { y: AIR_POCKET[1] - 40, draw: () => drawAirPocket(art) },
  ];
  // Leaf hairs (trichomes) out in the lobby: tall, white and fuzzy.
  for (const [x, y, hgt] of [
    [90, 600, 420],
    [340, 580, 360],
    [640, 1040, 300],
    [1080, 590, 400],
    [880, 1050, 260],
  ] as const) {
    things.push({ y, draw: () => drawTrichome(art, x, y, hgt) });
  }
  // Spongy cells: big soft round lumps (the lounge's beanbags), with air between.
  for (let i = 0; i < 26; i++) {
    const x = IN + 200 + rand() * (w - IN - 200);
    const y = 560 + rand() * (h - 560);
    const r = 40 + rand() * 60;
    if (!isOpen(x, y, 60 + r * 0.5)) continue;
    things.push({ y: y + r * 0.3, draw: () => drawSpongyCell(art, x, y, r) });
  }
  things.push(
    ...clutter(art, {
      seed: 505,
      count: 30,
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
      [IN + 120, 1130, 190],
      [IN + 1250, 1170, 140],
      [IN + 3480, 1120, 210],
    ],
    '#5d8a46',
  );
  drawVignette(art, 0.5, 0.3, 0.18);
  return art.layout;
}

/**
 * The palisade layer along the back: tall rounded cells packed side by side like a row of
 * cubicles, each lit from above, with little green chloroplasts lined up inside at work.
 */
function drawPalisade(art: Art): void {
  const { fill: ctx, rand } = art;
  const top = 40;
  const foot = 540;
  for (let x = IN + 180; x < art.width + 40; x += 118) {
    const wd = 104 + rand() * 10;
    const hgt = foot - top - rand() * 40;
    const cell = new Path2D();
    cell.roundRect(x, foot - hgt, wd, hgt, 46);
    const g = ctx.createLinearGradient(0, foot - hgt, 0, foot);
    g.addColorStop(0, '#f2f8c8');
    g.addColorStop(0.5, '#bfe08e');
    g.addColorStop(1, '#8fbf66');
    art.solid(cell, g, 2.6);
    // Chloroplasts, working: green lozenges stacked along the walls.
    for (let k = 0; k < 6; k++) {
      const cy = foot - hgt + 70 + k * ((hgt - 110) / 5);
      for (const side of [-1, 1]) {
        const cx = x + wd / 2 + side * (wd * 0.26);
        art.solid(ellipsePath(cx, cy, 13, 22, side * 0.2), '#4f9a3e', 1.4);
      }
    }
  }
  // The skylight above it all: the waxy cuticle, glowing.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const glow = ctx.createLinearGradient(0, 0, 0, 160);
  glow.addColorStop(0, 'rgba(255, 252, 220, 0.9)');
  glow.addColorStop(1, 'rgba(255, 252, 220, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, art.width, 160);
  ctx.restore();
}

/** The spongy floor: pale, loose, with lighter air gaps showing between (fill only). */
function drawSpongyFloor(art: Art): void {
  const { fill: ctx, rand } = art;
  const floor = new Path2D();
  floor.rect(-20, 540, art.width + 40, art.height - 520);
  art.solid(floor, '#c4dc94', 0);
  for (let i = 0; i < 70; i++) {
    const x = rand() * art.width;
    const y = 580 + rand() * (art.height - 580);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(240, 250, 210, 0.5)' : 'rgba(150, 190, 110, 0.35)';
    ctx.fill(lumpyPath(x, y, 30 + rand() * 50, 14 + rand() * 18, rand, 10));
  }
}

/** One spongy cell: a soft, round, beanbag-ish lump. */
function drawSpongyCell(art: Art, x: number, y: number, r: number): void {
  const { fill: ctx, rand } = art;
  art.solid(
    ellipsePath(x + r * 0.2, y + r * 0.35, r * 1.05, r * 0.32),
    'rgba(60, 90, 40, 0.25)',
    0,
  );
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r * 1.2);
  g.addColorStop(0, '#e8f4c0');
  g.addColorStop(1, '#94c06a');
  art.solid(lumpyPath(x, y, r, r * 0.7, rand, 12), g, 2.4);
  // A couple of chloroplasts inside.
  for (let k = 0; k < 2; k++) {
    art.solid(
      ellipsePath(x + (rand() - 0.5) * r, y + (rand() - 0.5) * r * 0.4, 9, 6, rand()),
      '#5aa346',
      1.2,
    );
  }
}

/** The stoma: an oval doorway in the leaf's skin, where the guard cells stand. */
function drawStoma(art: Art): void {
  const [x, y] = STOMA;
  const frame = new Path2D();
  frame.ellipse(x, y - 190, 120, 200, 0, 0, Math.PI * 2);
  art.solid(frame, '#8fb86a', 3);
  const inner = new Path2D();
  inner.ellipse(x, y - 190, 76, 160, 0, 0, Math.PI * 2);
  const g = art.fill.createLinearGradient(0, y - 350, 0, y - 30);
  g.addColorStop(0, '#a8dcd8');
  g.addColorStop(1, '#5fa0a8');
  art.solid(inner, g, 2.4);
  sign(art, x, y - 400, 'STOMA · SECURITY', 26);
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

/**
 * The lobby, out on the leaf's underside: open water behind (sunlit, rays slanting down),
 * the leaf's pale skin underfoot, and the stoma wall where the inside begins.
 */
function drawLobbyBackdrop(art: Art): void {
  const { fill: ctx } = art;
  const wall = IN + 200;
  const water = ctx.createLinearGradient(0, 0, 0, 560);
  water.addColorStop(0, '#e8f8e8');
  water.addColorStop(1, '#8fd0c4');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, wall, 560);
  // Sun rays through the water.
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let k = 0; k < 6; k++) {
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
  // The edge of the inside: where the palisade wall starts.
  const edge = new Path2D();
  edge.roundRect(wall - 40, 20, 80, 540, 30);
  art.solid(edge, '#9cc878', 2.6);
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
