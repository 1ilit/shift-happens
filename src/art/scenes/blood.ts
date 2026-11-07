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
 * Scene 6, "The Bloodstream" (Act 3, Wednesday, Security): the leaf fell, a worm ate it,
 * and now he works inside the worm. A warm pink tunnel: the vessel wall is the back wall,
 * tiled like office partitions, and red couriers stream past behind it. Left: the heart's
 * big valve doors and a branch up to the gills (oxygen pickup). Middle: the time clock and
 * Security's checkpoint. Right: a branch down to Sales (a muscle), the weak bit of wall
 * that tears at night, and the platelets' bunks.
 */

export const BLOOD_SIZE = { width: 4400, height: 1080 } as const;

const MAIN_LANE = lane(
  [
    [0, 840],
    [600, 820],
    [1200, 850],
    [1800, 815],
    [2400, 845],
    [3000, 820],
    [3600, 845],
    [4400, 825],
  ],
  110,
);

/** The gills, up a branch at the back left: where the couriers pick up oxygen. */
export const GILLS: Vec = [620, 520];
const GILLS_LANE = lane(
  [
    [760, 820],
    [720, 700],
    [660, 600],
    [GILLS[0], GILLS[1] + 20],
  ],
  72,
);

/** Sales (a muscle), down a branch at the front right. */
export const SALES: Vec = [2950, 1010];
const SALES_LANE = lane(
  [
    [2850, 830],
    [2880, 920],
    [SALES[0] - 40, SALES[1]],
    [SALES[0] + 60, SALES[1] + 5],
  ],
  72,
);

/** The platelets' bunks, up a branch at the back right. */
export const BUNKS: Vec = [3900, 560];
const BUNKS_LANE = lane(
  [
    [3760, 840],
    [3800, 720],
    [3860, 620],
    [BUNKS[0], BUNKS[1] + 30],
  ],
  72,
);

export const BLOOD_LANES: readonly Lane[] = [MAIN_LANE, GILLS_LANE, SALES_LANE, BUNKS_LANE];

/** He squeezes in through a capillary in the wall, and drops to the floor. */
export const CAPILLARY: Vec = [1300, 330];
export const BLOOD_ENTRY: { from: Vec; to: Vec } = { from: CAPILLARY, to: [1300, 840] };

/** The heart's valve doors, at the back far left. */
export const HEART: Vec = [260, 640];
export const BLOOD_CLOCK: Vec = [1640, 690];
/** Security's checkpoint desk. */
export const CHECKPOINT: Vec = [2200, 690];
/** The weak patch of vessel wall that tears at night. */
export const WOUND: Vec = [3380, 560];

const offPath = (x: number, y: number): number => distanceOutsideLanes(BLOOD_LANES, x, y);

function isOpen(x: number, y: number, clearance: number): boolean {
  if (offPath(x, y) < clearance) return false;
  for (const [kx, ky, r] of [
    [...HEART, 260],
    [...GILLS, 200],
    [...BLOOD_CLOCK, 130],
    [...CHECKPOINT, 240],
    [...SALES, 180],
    [...WOUND, 200],
    [...BUNKS, 200],
  ] as const) {
    if (Math.hypot(x - kx, y - ky) < r) return false;
  }
  return true;
}

export function drawBloodLayout(): Layout {
  const art = createArt(BLOOD_SIZE, 83);
  const { fill: ctx } = art;
  const { width: w, height: h } = BLOOD_SIZE;

  // Warm plasma: deep rose up top, peachy gold on the floor.
  const plasma = ctx.createLinearGradient(0, 0, 0, h);
  plasma.addColorStop(0, '#b84a5e');
  plasma.addColorStop(0.3, '#e88a8a');
  plasma.addColorStop(0.5, '#f0b49a');
  plasma.addColorStop(1, '#f4c8a4');
  ctx.fillStyle = plasma;
  ctx.fillRect(0, 0, w, h);

  drawStream(art);
  drawVesselWall(art);
  drawLanes(art, BLOOD_LANES, {
    bands: ['#e8a890', '#f0b8a0', '#f6c8b0', '#fad8c4'],
    border: '#a85a5a',
    ripple: 'rgba(170, 80, 80, 0.3)',
    ripples: 120,
  });

  const things: { y: number; draw: () => void }[] = [
    { y: HEART[1] + 20, draw: () => drawHeart(art) },
    { y: GILLS[1] - 10, draw: () => drawGills(art) },
    { y: CHECKPOINT[1] + 12, draw: () => drawCheckpoint(art) },
    { y: SALES[1] + 30, draw: () => drawSales(art) },
    { y: BUNKS[1] - 10, draw: () => drawBunks(art) },
  ];
  things.push(
    ...clutter(art, {
      seed: 606,
      count: 50,
      area: { x0: 0, x1: w, y0: 600, y1: h - 30 },
      avoid: (x, y) => !isOpen(x, y, 25),
      warmth: 1,
    }),
  );
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawLaneEdgeStones(art, BLOOD_LANES, '#b87a74');
  drawForeground(
    art,
    [
      [80, 1130, 200],
      [2000, 1170, 140],
      [4300, 1120, 220],
    ],
    '#8a3a4a',
  );
  drawVignette(art, 0.5, 0.4, 0.28);
  return art.layout;
}

/** Red couriers streaming past in the channel behind the wall: soft discs, all one way. */
function drawStream(art: Art): void {
  const { fill: ctx, rand } = art;
  ctx.save();
  for (let i = 0; i < 90; i++) {
    const x = rand() * art.width;
    const y = 40 + rand() * 300;
    const r = 26 + rand() * 18;
    ctx.globalAlpha = 0.35 + rand() * 0.3;
    ctx.fillStyle = '#d0404e';
    ctx.fill(ellipsePath(x, y, r, r * 0.55, -0.1));
    ctx.fillStyle = '#e8707a';
    ctx.fill(ellipsePath(x, y, r * 0.45, r * 0.22, -0.1));
    // A little speed streak behind each.
    ctx.strokeStyle = 'rgba(255, 220, 220, 0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - r - 10, y);
    ctx.lineTo(x - r - 60 - rand() * 60, y);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * The vessel wall: endothelial cells, flat and tiled, like the partitions of an
 * open-plan office. A capillary opening where he squeezes in; a thin, worn patch on the
 * right (it tears at night).
 */
function drawVesselWall(art: Art): void {
  const { rand } = art;
  const w = art.width;
  const wall = new Path2D();
  wall.moveTo(-20, 360);
  for (let x = -20; x <= w + 20; x += 100) wall.lineTo(x, 370 + Math.sin(x / 300) * 14);
  wall.lineTo(w + 20, 640);
  wall.lineTo(-20, 640);
  wall.closePath();
  art.solid(wall, '#f2a6a2', 3);
  // The tiles: long flat cells, each with its nucleus bump.
  for (let row = 0; row < 3; row++) {
    const y = 410 + row * 76;
    let x = -40 + (row % 2) * 90;
    while (x < w) {
      const len = 150 + rand() * 80;
      const [cx, cy] = [x + len / 2, y + 30];
      if (
        Math.hypot(cx - CAPILLARY[0], cy - CAPILLARY[1] - 80) > 150 &&
        Math.hypot(cx - WOUND[0], cy - WOUND[1]) > 110
      ) {
        art.solid(
          lumpyPath(cx, cy, len / 2 - 8, 28, rand, 10),
          row % 2 ? '#f8bcb6' : '#f4b0ac',
          1.6,
        );
        art.solid(ellipsePath(cx + (rand() - 0.5) * 40, cy, 18, 10), '#d88a96', 1.2);
      }
      x += len;
    }
  }
  // The capillary he squeezes in through.
  art.solid(ellipsePath(CAPILLARY[0], CAPILLARY[1] + 90, 70, 50), '#7a2a3a', 3);
  // The worn patch: thin, pale, with a pencilled sign.
  art.solid(lumpyPath(WOUND[0], WOUND[1], 90, 60, rand, 12), '#fbe0d8', 2);
  const cracks = new Path2D();
  cracks.moveTo(WOUND[0] - 40, WOUND[1] - 20);
  cracks.lineTo(WOUND[0] - 5, WOUND[1] + 6);
  cracks.lineTo(WOUND[0] + 30, WOUND[1] - 12);
  art.outline(cracks, 1.6);
  sign(art, WOUND[0], WOUND[1] - 90, 'WET PAINT (thin wall)', 22);
}

/** The heart: two great valve doors at the back, with a stern sign. */
function drawHeart(art: Art): void {
  const [x, y] = HEART;
  art.solid(ellipsePath(x, y + 10, 220, 40), 'rgba(90, 30, 40, 0.3)', 0);
  for (const side of [-1, 1]) {
    const door = new Path2D();
    door.moveTo(x, y);
    door.quadraticCurveTo(x + side * 190, y - 40, x + side * 170, y - 290);
    door.quadraticCurveTo(x + side * 60, y - 320, x, y - 260);
    door.closePath();
    art.solid(door, side < 0 ? '#c8505e' : '#b84452', 3);
  }
  sign(art, x, y - 350, 'THE HEART', 34);
  sign(art, x, y - 318, 'authorized pumping only', 20);
}

/** The gills: feathery red fronds at the back, with a pickup sign. */
function drawGills(art: Art): void {
  const { rand } = art;
  const [x, y] = GILLS;
  for (let k = 0; k < 6; k++) {
    const bx = x - 140 + k * 56;
    const frond = new Path2D();
    frond.moveTo(bx, y);
    frond.quadraticCurveTo(bx - 30 + rand() * 20, y - 120, bx + 10, y - 200 - rand() * 40);
    art.outline(frond, 10, '#d0505e');
    for (let j = 1; j < 6; j++) {
      const fy = y - j * 34;
      const twig = new Path2D();
      twig.moveTo(bx + 2, fy);
      twig.lineTo(bx + 28, fy - 14);
      twig.moveTo(bx + 2, fy);
      twig.lineTo(bx - 24, fy - 14);
      art.outline(twig, 3, '#e07a84');
    }
  }
  sign(art, x, y - 290, 'GILLS · O₂ pickup', 28);
}

/** Security's checkpoint: a desk with a velvet rope, and a sign. */
function drawCheckpoint(art: Art): void {
  const { rand } = art;
  const [x, y] = CHECKPOINT;
  art.solid(ellipsePath(x + 20, y + 22, 180, 36), 'rgba(90, 30, 40, 0.3)', 0);
  const desk = new Path2D();
  desk.roundRect(x - 150, y - 80, 300, 90, 18);
  art.solid(desk, '#b8a4c8', 3);
  art.solid(lumpyPath(x, y - 84, 146, 14, rand, 10), '#d4c4e0', 2);
  sign(art, x, y - 40, 'SECURITY', 30);
  sign(art, x, y - 140, 'IMMUNE SYSTEM · all visitors must be engulfed', 20);
  // The rope.
  for (const px of [x + 200, x + 360]) {
    const post = new Path2D();
    post.rect(px - 6, y - 70, 12, 80);
    art.solid(post, '#e6c27e', 2);
    art.solid(ellipsePath(px, y - 74, 12, 12), '#e6c27e', 2);
  }
  const rope = new Path2D();
  rope.moveTo(x + 200, y - 62);
  rope.quadraticCurveTo(x + 280, y - 20, x + 360, y - 62);
  art.outline(rope, 6, '#a03040');
}

/** Sales: a long striped muscle fibre in the foreground, with a little sign. */
function drawSales(art: Art): void {
  const [x, y] = SALES;
  const fibre = new Path2D();
  fibre.roundRect(x - 40, y - 30, 360, 60, 30);
  art.solid(fibre, '#d86a72', 3);
  const stripes = new Path2D();
  for (let k = 0; k < 14; k++) {
    stripes.moveTo(x - 10 + k * 24, y - 26);
    stripes.lineTo(x - 10 + k * 24, y + 26);
  }
  art.outline(stripes, 2, '#a84a54');
  sign(art, x + 140, y - 60, 'SALES (muscle)', 24);
}

/** The platelets' bunks: little stacked shelves in the wall, like a capsule hotel. */
function drawBunks(art: Art): void {
  const [x, y] = BUNKS;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const bunk = new Path2D();
      bunk.roundRect(x - 170 + col * 116, y - 200 + row * 86, 104, 70, 16);
      art.solid(bunk, '#f6d8c4', 2.4);
    }
  }
  sign(art, x, y - 230, 'PLATELETS (day crew) · do not disturb', 22);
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
