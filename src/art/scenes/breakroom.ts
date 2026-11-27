import {
  createArt,
  drawCracks,
  drawFloorPatches,
  drawForeground,
  drawLaneEdgeStones,
  drawLanes,
  drawSediment,
  drawVignette,
  ellipsePath,
  GRAPHITE,
  lumpyPath,
  type Art,
  type Layout,
  SIGN_FONT,
} from './kit';
import { COUCH_FACE, COUCH_PORES, couchPaths } from '../couch';
import { lane, type Lane, type Vec } from './paths';

/**
 * The break room (a side area of Scene 3, through a doorway in the office's back wall):
 * a cosy little cave with all the break room things, rendered in rock and goo. A glowing
 * lamp of bacteria hangs from the ceiling; Steve has been on his break for a week.
 */

export const BREAKROOM_SIZE = { width: 2120, height: 1080 } as const;

export const BREAKROOM_LANES: readonly Lane[] = [
  lane(
    [
      [0, 840],
      [700, 815],
      [1400, 830],
      [2120, 815],
    ],
    130,
  ),
];

/** Walks in through the doorway, from the left edge. */
export const BREAKROOM_ENTRY: { from: Vec; to: Vec } = { from: [-60, 840], to: [230, 830] };

/** Where everything stands, along the back wall. */
export const BREAK = {
  vending: [360, 640] as Vec,
  fridge: [640, 640] as Vec,
  board: [920, 470] as Vec,
  coffee: [1130, 640] as Vec,
  microwave: [1300, 640] as Vec,
  cake: [1450, 640] as Vec,
  cooler: [1620, 645] as Vec,
  couch: [1852, 650] as Vec,
  lamp: [1060, 140] as Vec,
  steve: [1720, 790] as Vec,
} as const;

/** The counter the coffee brewer, microwave and cake sit on. */
const COUNTER = { x0: 1050, x1: 1530, top: 560, base: 650 } as const;

export function drawBreakroomLayout(): Layout {
  const art = createArt(BREAKROOM_SIZE, 97);
  const { fill: ctx } = art;
  const { width: w, height: h } = BREAKROOM_SIZE;

  const floor = ctx.createLinearGradient(0, 0, 0, h);
  floor.addColorStop(0, '#140f19');
  floor.addColorStop(0.4, '#352a34');
  floor.addColorStop(1, '#4e3e42');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, w, h);
  drawSediment(art, ['#58454c', '#4a3e4c', '#604c46'], 520, 140);
  drawFloorPatches(art, 101, 24);
  drawCracks(art, 8, '#1e1620', 680);
  drawLanes(art, BREAKROOM_LANES, {
    bands: ['#5c4a4e', '#6e5a5c', '#7e6a68', '#8c7872'],
    border: '#2e222a',
    ripple: 'rgba(80, 60, 60, 0.3)',
    ripples: 30,
  });
  // A woven rug on the floor (flat: everyone walks over it).
  art.solid(ellipsePath(1060, 880, 380, 92), '#8a4a52', 3);
  art.solid(ellipsePath(1060, 880, 310, 68), '#b0646a', 2);
  art.solid(ellipsePath(1060, 880, 220, 44), '#d0906a', 2);
  drawWalls(art);
  drawLamp(art);

  // Back-wall furniture, in depth order.
  const things: { y: number; draw: () => void }[] = [
    { y: BREAK.vending[1], draw: () => drawVending(art) },
    { y: BREAK.fridge[1], draw: () => drawFridge(art) },
    { y: COUNTER.base, draw: () => drawCounter(art) },
    { y: BREAK.cooler[1], draw: () => drawCooler(art) },
    { y: BREAK.couch[1], draw: () => drawCouch(art) },
    { y: BREAK.board[1] + 30, draw: () => drawBoard(art) },
  ];
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawLaneEdgeStones(art, BREAKROOM_LANES, '#5f4c58');
  drawForeground(
    art,
    [
      [40, 1130, 200],
      [2080, 1120, 220],
    ],
    '#150f1a',
  );
  drawVignette(art, 0.5, 0.55, 0.4);
  return art.layout;
}

/** A cosy cave: the back wall in bands, a low ceiling. */
function drawWalls(art: Art): void {
  const { fill: ctx, rand } = art;
  const w = art.width;
  for (const [foot, color] of [
    [540, '#4a3a42'],
    [430, '#56444c'],
    [310, '#4a3a44'],
  ] as const) {
    const p = new Path2D();
    p.moveTo(-20, -20);
    p.lineTo(w + 20, -20);
    for (let x = w + 20; x >= -20; x -= 60) p.lineTo(x, foot + (rand() - 0.5) * 30);
    p.closePath();
    const g = ctx.createLinearGradient(0, foot - 240, 0, foot);
    g.addColorStop(0, '#1a1320');
    g.addColorStop(1, color);
    art.solid(p, g, foot === 540 ? 3 : 2);
  }
}

/** A lamp: a hanging cluster of glowing bacteria, warm yellow. */
function drawLamp(art: Art): void {
  const { fill: ctx } = art;
  const [x, y] = BREAK.lamp;
  const cord = new Path2D();
  cord.moveTo(x, -10);
  cord.lineTo(x, y - 40);
  art.outline(cord, 3);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const glow = ctx.createRadialGradient(x, y, 0, x, y, 520);
  glow.addColorStop(0, 'rgba(255, 220, 140, 0.4)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 520, y - 520, 1040, 1040);
  ctx.restore();
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    art.solid(ellipsePath(x + Math.cos(a) * 26, y + Math.sin(a) * 18, 16, 10, a), '#fff0a8', 2);
  }
  art.solid(ellipsePath(x, y, 22, 16), '#ffe27a', 2);
}

/** Vending machine: a tall stone box with a window of identical glucose hexagons. */
function drawVending(art: Art): void {
  const [x, y] = BREAK.vending;
  art.solid(ellipsePath(x + 14, y + 10, 110, 22), 'rgba(10, 6, 18, 0.5)', 0);
  art.solid(rect(x, y - 140, 170, 280), '#7d5f8c', 3);
  art.solid(rect(x - 16, y - 150, 110, 200), '#bcd7e0', 2.4);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const hx = x - 52 + col * 34;
      const hy = y - 225 + row * 44;
      art.solid(hexagon(hx, hy, 13), '#f2e7a8', 1.6);
    }
  }
  art.solid(rect(x + 62, y - 160, 24, 60), '#5a4466', 2);
  art.solid(rect(x - 16, y - 25, 96, 28), '#3a2c40', 2);
  sign(art, x, y - 300, 'GLUCOSE');
}

/** The fridge: a pale stone cabinet with a handle, cold air seeping out. */
function drawFridge(art: Art): void {
  const [x, y] = BREAK.fridge;
  art.solid(ellipsePath(x + 14, y + 10, 100, 22), 'rgba(10, 6, 18, 0.5)', 0);
  art.solid(rect(x, y - 150, 160, 300), '#d6dde2', 3);
  const seam = new Path2D();
  seam.moveTo(x - 80, y - 200);
  seam.lineTo(x + 80, y - 200);
  art.outline(seam, 2.4);
  art.solid(rect(x + 56, y - 240, 12, 50), '#9aa4ac', 1.8);
  art.solid(rect(x + 56, y - 140, 12, 70), '#9aa4ac', 1.8);
  // A note stuck to the door.
  art.solid(rect(x - 20, y - 110, 70, 56), '#f5e27a', 1.8);
}

/** The counter, with the ATP brewer, the microwave vent and a birthday cake on top. */
function drawCounter(art: Art): void {
  const { x0, x1, top, base } = COUNTER;
  const mid = (x0 + x1) / 2;
  art.solid(ellipsePath(mid + 20, base + 10, (x1 - x0) / 2 + 30, 24), 'rgba(10, 6, 18, 0.5)', 0);
  art.solid(rect(mid, (top + base) / 2, x1 - x0, base - top), '#8a6a52', 3);
  art.solid(rect(mid, top, x1 - x0 + 20, 22), '#b08a68', 2.4);

  // ATP brewer: a squat machine with a big red empty gauge.
  const [cx] = BREAK.coffee;
  art.solid(rect(cx, top - 70, 110, 120), '#5f6c78', 3);
  art.solid(ellipsePath(cx, top - 90, 26, 26), '#f3eee2', 2);
  const needle = new Path2D();
  needle.moveTo(cx, top - 90);
  needle.lineTo(cx - 18, top - 78);
  art.outline(needle, 2.6, '#c0404a');
  art.solid(rect(cx, top - 26, 40, 30), '#3a3a44', 2);
  sign(art, cx, top - 162, 'ATP');

  // Microwave: a little hot vent in a box.
  const [mx] = BREAK.microwave;
  art.solid(rect(mx, top - 50, 120, 80), '#c9c2b6', 3);
  art.solid(rect(mx - 14, top - 50, 70, 54), '#2a1a1c', 2);
  art.solid(ellipsePath(mx - 14, top - 40, 22, 9), '#e07040', 1.6);
  art.solid(rect(mx + 44, top - 50, 16, 54), '#9a948a', 1.6);

  // Birthday cake: two tiers, two candles (for two Kevins).
  const [kx] = BREAK.cake;
  art.solid(ellipsePath(kx, top - 16, 52, 16), '#f2c8d4', 2.4);
  art.solid(rect(kx, top - 30, 104, 30), '#f2c8d4', 2.4);
  art.solid(rect(kx, top - 58, 70, 28), '#fbe3ea', 2.4);
  for (const side of [-1, 1]) {
    art.solid(rect(kx + side * 16, top - 86, 6, 26), '#a9cbe8', 1.4);
    art.solid(ellipsePath(kx + side * 16, top - 104, 6, 10), '#ffcf6a', 1.4);
  }
}

/** Water cooler: a big jug of seawater on a stand. */
function drawCooler(art: Art): void {
  const [x, y] = BREAK.cooler;
  art.solid(ellipsePath(x + 10, y + 10, 70, 18), 'rgba(10, 6, 18, 0.5)', 0);
  art.solid(rect(x, y - 70, 90, 140), '#d9d4cc', 3);
  art.solid(ellipsePath(x, y - 190, 56, 70), '#8fc4dc', 3);
  art.solid(ellipsePath(x - 18, y - 210, 14, 24), '#d6eef6', 1.4);
  art.solid(rect(x - 20, y - 70, 16, 14), '#5d8fd0', 1.6);
}

/** The couch: a big, soft, holey sponge, in the shape of a comfy armchair (with a face). */
function drawCouch(art: Art): void {
  const [x, y] = BREAK.couch;
  const W = 152;
  const H = 165;
  const map = (u: number, v: number): readonly [number, number] => [x + u * W, y - v * H];
  const c = couchPaths(map);
  art.solid(ellipsePath(x + 12, y + 12, 165, 24), 'rgba(10, 6, 18, 0.5)', 0);
  for (const f of c.feet) art.solid(f, '#8a6a3c', 2.2);
  art.solid(c.back, '#e8c45c', 3);
  art.solid(c.front, '#dcb44c', 3);
  art.solid(c.cushion, '#f4d878', 2.6);
  for (const a of c.arms) art.solid(a, '#f0d070', 3);
  for (const [u, v, r] of COUCH_PORES) {
    const [px, py] = map(u, v);
    art.solid(ellipsePath(px, py, 7 * r, 5 * r), '#b08a2c', 1.2);
  }
  // Her face: >u<, with blush.
  const F = COUCH_FACE;
  const line = art.line;
  line.save();
  line.strokeStyle = GRAPHITE;
  line.lineWidth = 4;
  line.lineCap = 'round';
  line.lineJoin = 'round';
  for (const side of [-1, 1]) {
    const [bx, by] = map(side * F.blush[0], F.blush[1]);
    art.solid(ellipsePath(bx, by, 17, 10), 'rgba(240, 120, 140, 0.55)', 0);
    // > on the left, < on the right.
    const [ex, ey] = map(side * F.eyeGap * 0.5, F.eyes);
    line.beginPath();
    line.moveTo(ex + side * 8, ey - 8);
    line.lineTo(ex - side * 6, ey);
    line.lineTo(ex + side * 8, ey + 8);
    line.stroke();
  }
  // A deep little u.
  const [mx, my] = map(0, F.mouth);
  line.lineWidth = 3.5;
  line.beginPath();
  line.moveTo(mx - 9, my - 5);
  line.bezierCurveTo(mx - 9, my + 9, mx + 9, my + 9, mx + 9, my - 5);
  line.stroke();
  line.restore();
}

/** The bulletin board: a cork slab on the wall, papered with notices. */
function drawBoard(art: Art): void {
  const { rand } = art;
  const [x, y] = BREAK.board;
  art.solid(rect(x, y - 90, 260, 170), '#b8875a', 3.2);
  for (let k = 0; k < 6; k++) {
    const nx = x - 90 + (k % 3) * 90 + (rand() - 0.5) * 16;
    const ny = y - 130 + Math.floor(k / 3) * 76;
    art.solid(rect(nx, ny, 64, 54), k % 2 ? '#f3eee2' : '#f5e27a', 1.8);
    art.solid(ellipsePath(nx, ny - 22, 5, 5), '#c0404a', 1.2);
  }
  sign(art, x, y + 20, 'NOTICES');
}

function sign(art: Art, x: number, y: number, text: string): void {
  const { rand } = art;
  const line = art.line;
  line.save();
  line.font = `700 24px ${SIGN_FONT}`;
  // The pebble's as wide as the words on it (measured, in the real font), plus a margin.
  const width = line.measureText(text).width + 48;
  art.solid(lumpyPath(x, y, width / 2, 24, rand, 12), '#d9ccb8', 2.6);
  line.fillStyle = GRAPHITE;
  line.textAlign = 'center';
  line.textBaseline = 'middle';
  line.fillText(text, x, y + 2);
  line.restore();
}

function rect(cx: number, cy: number, w: number, h: number): Path2D {
  const p = new Path2D();
  p.rect(cx - w / 2, cy - h / 2, w, h);
  return p;
}

function hexagon(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    if (k === 0) p.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else p.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  p.closePath();
  return p;
}
