import {
  clutter,
  createArt,
  drawForeground,
  drawLaneEdgeStones,
  drawLanes,
  drawVignette,
  ellipsePath,
  lumpyPath,
  type Art,
  type Layout,
  signText,
} from './kit';
import { distanceOutsideLanes, lane, type Lane, type Vec } from './paths';

/**
 * Scene 6, "The Bloodstream" (Act 3, Wednesday, Security): the leaf fell into the sea, a
 * fish ate it, and now he works inside the fish. A warm pink tunnel: the vessel wall is the back wall,
 * tiled like office partitions, and red couriers stream past behind it. Left: the heart's
 * big valve doors and a branch up to the gills (oxygen pickup). Middle: the time clock and
 * Security's checkpoint. Right: a branch down to Sales (a muscle), the weak bit of wall
 * that tears at night, and the platelets' bunks.
 */

export const BLOOD_SIZE = { width: 4400, height: 1080 } as const;

/** The vein itself: the main way along, winding a little. */
const MAIN_LANE = lane(
  [
    [0, 855],
    [600, 805],
    [1200, 865],
    [1800, 805],
    [2400, 870],
    [3000, 810],
    [3600, 870],
    [4400, 820],
  ],
  110,
);

/**
 * The heart's way in: veins drain down into a heart, so it's down a branch at the front
 * left, a round valved opening in the floor (the gills are up the other way).
 */
export const HEART: Vec = [440, 975];
const HEART_LANE = lane(
  [
    [600, 850],
    [550, 905],
    [HEART[0] + 30, HEART[1] - 55],
  ],
  72,
);

/** A side vein: a loop off the main way, dipping down to the front and back up. */
const LOOP_LANE = lane(
  [
    [1480, 855],
    [1680, 950],
    [1950, 1000],
    [2220, 985],
    [2460, 925],
    [2620, 860],
  ],
  78,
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
export const SALES: Vec = [2950, 940];
const SALES_LANE = lane(
  [
    [2850, 830],
    [2890, 900],
    [SALES[0] + 120, SALES[1] + 20],
    [SALES[0] + 300, SALES[1] + 30],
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

export const BLOOD_LANES: readonly Lane[] = [
  MAIN_LANE,
  HEART_LANE,
  LOOP_LANE,
  GILLS_LANE,
  SALES_LANE,
  BUNKS_LANE,
];

/** He squeezes in through a capillary in the wall, and drops to the floor. */
export const CAPILLARY: Vec = [1300, 330];
export const BLOOD_ENTRY: { from: Vec; to: Vec } = { from: CAPILLARY, to: [1300, 840] };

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

  // Behind everything: the wall's outer layers up top, warm peach plasma on the floor.
  const plasma = ctx.createLinearGradient(0, 0, 0, h);
  plasma.addColorStop(0, '#5e1428');
  plasma.addColorStop(0.18, '#8e2438');
  plasma.addColorStop(0.34, '#c8485a');
  plasma.addColorStop(0.55, '#f0a88a');
  plasma.addColorStop(1, '#f6c49c');
  ctx.fillStyle = plasma;
  ctx.fillRect(0, 0, w, h);

  drawWallLayers(art);
  drawVesselWall(art);
  drawLanes(art, BLOOD_LANES, {
    bands: ['#eea488', '#f4b896', '#f8c8a4', '#fcd8b8'],
    border: '#9a3e48',
    ripple: 'rgba(160, 60, 70, 0.3)',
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

  drawLaneEdgeStones(art, BLOOD_LANES, '#b0606a');
  drawForeground(
    art,
    [
      [-60, 1160, 170],
      [2000, 1170, 140],
      [4300, 1120, 220],
    ],
    '#6a2236',
  );
  drawVignette(art, 0.62, 0.42, 0.34);
  return art.layout;
}

/** A wavy line across the whole width (a layer's edge), as points. */
function waveLine(art: Art, y: number, amp: number, period: number, phase = 0): [number, number][] {
  const pts: [number, number][] = [];
  for (let x = -40; x <= art.width + 40; x += 24) {
    pts.push([x, y + Math.sin(x / period + phase) * amp + Math.sin(x / (period * 0.37) + phase * 2) * amp * 0.3]);
  }
  return pts;
}

/** The band between two wavy edges, as a closed path. */
function band(top: [number, number][], bottom: [number, number][]): Path2D {
  const p = new Path2D();
  top.forEach(([x, y], k) => (k === 0 ? p.moveTo(x, y) : p.lineTo(x, y)));
  for (let k = bottom.length - 1; k >= 0; k--) {
    const [x, y] = bottom[k] ?? [0, 0];
    p.lineTo(x, y);
  }
  p.closePath();
  return p;
}

/** A spindle (a long cell tapered at both ends), centred on (x, y). */
function spindle(x: number, y: number, len: number, thick: number, tilt: number): Path2D {
  const p = new Path2D();
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const pt = (u: number, v: number): [number, number] => [x + u * c - v * s, y + u * s + v * c];
  const [ax, ay] = pt(-len / 2, 0);
  const [bx, by] = pt(len / 2, 0);
  const [t1x, t1y] = pt(0, -thick);
  const [t2x, t2y] = pt(0, thick);
  p.moveTo(ax, ay);
  p.quadraticCurveTo(t1x, t1y, bx, by);
  p.quadraticCurveTo(t2x, t2y, ax, ay);
  p.closePath();
  return p;
}

/**
 * The vessel wall's own layers, cut away above the lining, the way a vein really is,
 * outside in: the tunica externa (loose wavy collagen, the odd fibroblast, a tiny vessel
 * of its own feeding the wall and a nerve bundle running along it); the tunica media
 * (smooth muscle, spindle cells in staggered rows with long nuclei, fine elastic fibres
 * between); and the internal elastic lamina, a bright wavy band, just above the lining.
 */
function drawWallLayers(art: Art): void {
  const { rand, fill: ctx } = art;
  const w = art.width;
  const externaFoot = waveLine(art, 112, 5, 260);
  const mediaFoot = waveLine(art, 190, 4, 200, 1.3);
  const laminaFoot = waveLine(art, 214, 5, 60, 0.4);
  const top: [number, number][] = [
    [-40, -40],
    [w + 40, -40],
  ];

  // Tunica externa: loose connective tissue, warm and pale.
  art.solid(band(top, externaFoot), '#d9a48c', 0);
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const x = rand() * w;
    const y = 8 + rand() * 90;
    const len = 80 + rand() * 120;
    ctx.strokeStyle = rand() < 0.7 ? 'rgba(250, 224, 204, 0.45)' : 'rgba(140, 70, 66, 0.18)';
    ctx.lineWidth = 2 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + len * 0.33, y - 12, x + len * 0.66, y + 12, x + len, y + (rand() - 0.5) * 10);
    ctx.stroke();
  }
  ctx.restore();
  // Fibroblasts: small dark elongated nuclei, scattered.
  for (let i = 0; i < 10; i++) {
    const x = rand() * w;
    const y = 14 + rand() * 80;
    art.solid(spindle(x, y, 26 + rand() * 12, 5, (rand() - 0.5) * 0.4), '#8a3a46', 1);
  }
  // A tiny vessel feeding the wall itself, winding along, with a branch.
  const vasa = new Path2D();
  vasa.moveTo(-20, 44);
  for (let x = 0; x <= w + 20; x += 140) vasa.lineTo(x, 44 + Math.sin(x / 380) * 14);
  art.outline(vasa, 20, '#6a1e2e');
  art.outline(vasa, 13, '#c8404e');
  art.outline(vasa, 3, 'rgba(250, 180, 180, 0.6)');
  for (const bx of [900, 2300, 3600]) {
    const by = 44 + Math.sin(bx / 380) * 14;
    const branch = new Path2D();
    branch.moveTo(bx, by);
    branch.quadraticCurveTo(bx + 50, by + 16, bx + 90, by + 26);
    art.outline(branch, 12, '#6a1e2e');
    art.outline(branch, 7, '#c8404e');
  }
  // A nerve bundle running along the outside: a cream cable, its fascicles inside.
  const nerve = new Path2D();
  nerve.moveTo(-20, 88);
  for (let x = 0; x <= w + 20; x += 160) nerve.lineTo(x, 88 + Math.sin(x / 520 + 1) * 6);
  art.outline(nerve, 26, '#7a5a3a');
  art.outline(nerve, 20, '#f0dca8');
  for (const dy of [-5, 0, 5]) {
    const strand = new Path2D();
    strand.moveTo(-20, 88 + dy);
    for (let x = 0; x <= w + 20; x += 160) strand.lineTo(x, 88 + dy + Math.sin(x / 520 + 1) * 6);
    art.outline(strand, 1.4, 'rgba(160, 120, 70, 0.6)');
  }
  // The external elastic lamina: a thin pale wavy line at its foot.
  art.outline(polyline(externaFoot), 4, '#f4d8cc');

  // Tunica media: smooth muscle, spindle cells in staggered rows.
  art.solid(band(externaFoot, mediaFoot), '#b8485a', 0);
  for (let row = 0; row < 3; row++) {
    const y = 132 + row * 22;
    let x = -60 + (row % 2) * 55 + rand() * 30;
    while (x < w + 60) {
      const len = 90 + rand() * 50;
      const cx = x + len / 2;
      const cy = y + (rand() - 0.5) * 4;
      const tilt = (rand() - 0.5) * 0.04;
      art.solid(spindle(cx, cy, len, 10, tilt), row % 2 ? '#cc5a68' : '#c45262', 1.2);
      art.solid(spindle(cx + (rand() - 0.5) * 10, cy, len * 0.32, 3.2, tilt), '#7e2238', 0);
      x += len - 14;
    }
  }

  // The internal elastic lamina: a bright wavy band, with little gaps in it.
  art.solid(band(mediaFoot, laminaFoot), '#f6d2cc', 2);
  for (let i = 0; i < 30; i++) {
    const x = rand() * w;
    art.solid(ellipsePath(x, 202 + Math.sin(x / 60 + 0.4) * 4, 5, 3), '#d88a8e', 0);
  }
}

/** A path through points. */
function polyline(points: readonly [number, number][]): Path2D {
  const p = new Path2D();
  points.forEach(([x, y], k) => (k === 0 ? p.moveTo(x, y) : p.lineTo(x, y)));
  return p;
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
  // Its top tucks right under the elastic lamina (the same wave), so there's no seam.
  wall.moveTo(-40, 212);
  for (let x = -40; x <= w + 40; x += 24) {
    wall.lineTo(x, 211 + Math.sin(x / 60 + 0.4) * 5 + Math.sin(x / (60 * 0.37) + 0.8) * 1.5);
  }
  wall.lineTo(w + 20, 640);
  wall.lineTo(-20, 640);
  wall.closePath();
  art.solid(wall, '#e88684', 3);
  // The lining (endothelium): flat cells laid like cobbles, stretched along the flow,
  // each with its nucleus bulging in the middle (lit on top, a shadow under).
  // Packed tight, nine rows deep, each cell nudged up against the ones round it.
  for (let row = 0; row < 9; row++) {
    const cyRow = 240 + row * 45;
    let x = -60 + (row % 2) * 50 + rand() * 30;
    while (x < w + 60) {
      const len = 96 + rand() * 54;
      const [cx, cy] = [x + len / 2, cyRow + (rand() - 0.5) * 6];
      if (
        Math.hypot((cx - CAPILLARY[0]) * 0.8, cy - CAPILLARY[1] - 90) > 70 &&
        Math.hypot(cx - WOUND[0], cy - WOUND[1]) > 100
      ) {
        const tone = ['#f2a29c', '#ee9a94', '#f4aaa2', '#ec948e'][Math.floor(rand() * 4)] ?? '#f2a29c';
        art.solid(lumpyPath(cx, cy, len / 2 + 2, 27 + rand() * 5, rand, 8), tone, 1.4);
        const nx = cx + (rand() - 0.5) * len * 0.3;
        art.solid(ellipsePath(nx + 2, cy + 5, 18, 9), 'rgba(120, 30, 50, 0.25)', 0);
        art.solid(ellipsePath(nx, cy, 17, 11), '#b4506a', 1.2);
        art.solid(ellipsePath(nx - 5, cy - 4, 6.5, 3.5), 'rgba(255, 220, 225, 0.55)', 0);
      }
      x += len - 10;
    }
  }
  // The capillary he squeezes in through.
  art.solid(ellipsePath(CAPILLARY[0], CAPILLARY[1] + 90, 70, 50), '#5a1a2c', 3);
  // The worn patch: thin and pale, with a real crack through it (where something got
  // in): a dark jagged split, its edges pulled apart, and a scrap of olive cell wall
  // snagged on one side.
  const [wx, wy] = WOUND;
  art.solid(lumpyPath(wx, wy, 100, 66, rand, 12), '#fad0c4', 2);
  const zig: [number, number][] = [
    [-70, -26],
    [-42, -6],
    [-30, -30],
    [-6, 4],
    [8, -22],
    [32, 10],
    [48, -10],
    [72, 14],
  ];
  const split = new Path2D();
  zig.forEach(([dx, dy], k) => (k === 0 ? split.moveTo(wx + dx, wy + dy) : split.lineTo(wx + dx, wy + dy)));
  for (let k = zig.length - 1; k >= 0; k--) {
    const [dx, dy] = zig[k] ?? [0, 0];
    const open = 7 * Math.sin((k / (zig.length - 1)) * Math.PI);
    split.lineTo(wx + dx + 2, wy + dy + 4 + open);
  }
  split.closePath();
  art.solid(split, '#3a0814', 2.4);
  // Hairline cracks running off it.
  const hair = new Path2D();
  hair.moveTo(wx - 42, wy - 6);
  hair.lineTo(wx - 58, wy + 24);
  hair.moveTo(wx + 32, wy + 10);
  hair.lineTo(wx + 40, wy + 38);
  hair.moveTo(wx + 8, wy - 22);
  hair.lineTo(wx + 18, wy - 48);
  art.outline(hair, 1.8);
  // The snagged scrap of cell wall.
  const scrap = new Path2D();
  scrap.moveTo(wx + 44, wy - 2);
  scrap.lineTo(wx + 66, wy - 14);
  scrap.lineTo(wx + 72, wy + 4);
  scrap.lineTo(wx + 54, wy + 10);
  scrap.closePath();
  art.solid(scrap, '#9aa050', 2);
}

/**
 * The way into the heart: a round opening in the floor at the front left, rimmed in
 * thick muscle, its two valve flaps hanging open down into the dark (the heartbeat comes
 * up out of it).
 */
function drawHeart(art: Art): void {
  const { rand } = art;
  const [x, y] = HEART;
  // The muscle round it, fibres following the rim.
  art.solid(lumpyPath(x, y, 160, 64, rand, 14), '#b8344a', 3);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const fibre = new Path2D();
    fibre.ellipse(x, y, 132 + (k % 3) * 8, 52 + (k % 3) * 3, 0, a, a + 0.7);
    art.outline(fibre, 2.4, 'rgba(70, 10, 24, 0.4)');
  }
  // The opening: dark, deep.
  art.solid(ellipsePath(x, y + 4, 116, 42), '#3a0814', 3);
  art.solid(ellipsePath(x + 8, y + 14, 74, 24), '#24040c', 0);
  // The valve flaps, hinged at the back of the rim, hanging open into it.
  for (const side of [-1, 1]) {
    const flap = new Path2D();
    flap.moveTo(x + side * 90, y - 22);
    flap.quadraticCurveTo(x + side * 50, y - 10, x + side * 22, y + 26);
    flap.quadraticCurveTo(x + side * 70, y + 16, x + side * 104, y - 6);
    flap.closePath();
    art.solid(flap, '#f2bcb4', 2.4);
  }
}

/**
 * The way into the gills: a doorway at the top of its path, about the path's width,
 * rimmed in muscle like the heart's, with the sea showing through it (cool green-blue,
 * light coming down) and a few gill filaments standing in it.
 */
function drawGills(art: Art): void {
  const { rand, fill: ctx } = art;
  const [x, y] = GILLS;
  const foot = y + 18;
  const half = 96;
  const top = foot - 250;
  const arch = (inset: number): Path2D => {
    const p = new Path2D();
    p.moveTo(x - half + inset, foot);
    p.lineTo(x - half + inset, top + 90);
    p.quadraticCurveTo(x - half + inset, top + inset, x, top + inset);
    p.quadraticCurveTo(x + half - inset, top + inset, x + half - inset, top + 90);
    p.lineTo(x + half - inset, foot);
    p.closePath();
    return p;
  };
  // The rim: muscle round the doorway, its fibres following the arch.
  art.solid(arch(-26), '#b8344a', 3);
  for (let k = 0; k < 7; k++) {
    const fibre = new Path2D();
    fibre.moveTo(x - half - 14, foot - 20 - k * 30);
    fibre.quadraticCurveTo(x - half - 22, top - 8, x - 20 + k * 6, top - 16);
    art.outline(fibre, 2.4, 'rgba(70, 10, 24, 0.35)');
  }
  // The sea, through it.
  const sea = ctx.createLinearGradient(0, top, 0, foot);
  sea.addColorStop(0, '#a8e0da');
  sea.addColorStop(1, '#3e8a96');
  art.solid(arch(0), sea, 3);
  ctx.save();
  ctx.clip(arch(0));
  ctx.fillStyle = 'rgba(255, 255, 240, 0.18)';
  for (const [rx, rw] of [
    [-70, 26],
    [10, 36],
  ] as const) {
    const ray = new Path2D();
    ray.moveTo(x + rx, top);
    ray.lineTo(x + rx + rw, top);
    ray.lineTo(x + rx + rw - 40, foot);
    ray.lineTo(x + rx - 40, foot);
    ray.closePath();
    ctx.fill(ray);
  }
  ctx.restore();
  // A few filaments standing in the doorway, fringed with plates.
  for (let k = 0; k < 3; k++) {
    const bx = x - 50 + k * 50;
    const fTop = top + 50 + rand() * 30;
    const lean = -10 + rand() * 20;
    for (let j = 1; j < 9; j++) {
      const f = j / 9;
      const sx = bx + lean * f;
      const sy = foot + (fTop - foot) * f;
      const reach = 20 * (1 - f * 0.5);
      const plates = new Path2D();
      plates.moveTo(sx, sy);
      plates.lineTo(sx + reach, sy - 9);
      plates.moveTo(sx, sy);
      plates.lineTo(sx - reach, sy - 9);
      art.outline(plates, 4, '#ec8a92');
    }
    const stalk = new Path2D();
    stalk.moveTo(bx, foot);
    stalk.lineTo(bx + lean, fTop);
    art.outline(stalk, 12, '#6a1a2c');
    art.outline(stalk, 8, '#d0485a');
  }
}

/** Security's checkpoint: a desk (SECURITY lettered on its front) with a velvet rope. */
function drawCheckpoint(art: Art): void {
  const { rand } = art;
  const [x, y] = CHECKPOINT;
  art.solid(ellipsePath(x + 20, y + 22, 180, 36), 'rgba(90, 30, 40, 0.3)', 0);
  const desk = new Path2D();
  desk.roundRect(x - 150, y - 80, 300, 90, 18);
  art.solid(desk, '#b8a4c8', 3);
  art.solid(lumpyPath(x, y - 84, 146, 14, rand, 10), '#d4c4e0', 2);
  sign(art, x, y - 40, 'SECURITY', 30, 280);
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

/** Sales: a long striped muscle fibre in the foreground. */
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
}

function sign(art: Art, x: number, y: number, text: string, size: number, fit?: number): void {
  signText(art, x, y, text, size, fit);
}
