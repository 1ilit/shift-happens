import {
  clutter,
  createArt,
  drawForeground,
  drawLaneEdgeStones,
  drawLanes,
  drawRock,
  drawVignette,
  ellipsePath,
  GRAPHITE,
  lumpyPath,
  type Art,
  type Layout,
  type RockPalette,
} from './kit';
import { distanceOutsideLanes, lane, type Lane, type Vec } from './paths';

/**
 * Scene 7, "The Corner Office" (Act 4, Thursday): the very top. The shallows run up out of
 * the water onto a beach, and for the first time there is SKY: overcast, lilac, the sun
 * somewhere behind the clouds on the right. Left: Gary's rock and the wrack line (lost mail
 * washes up there). Middle: the time clock, HR's temporary desk up the back, and Tik at
 * the water's edge. Right, on dry land: the stromatolite, a tower of rock the Founder built
 * one layer at a time over three and a half billion years. The corner office.
 */

export const BEACH_SIZE = { width: 4600, height: 1080 } as const;

/** Where the water stops and the beach starts. */
export const WATERLINE = 3000;

const MAIN_LANE = lane(
  [
    [0, 840],
    [700, 820],
    [1400, 850],
    [2100, 815],
    [2800, 840],
    [3400, 815],
    [4000, 835],
    [4600, 815],
  ],
  110,
);

/** The wrack line, down at the front left, where lost mail washes up. */
export const WRACK: Vec = [760, 1000];
const WRACK_LANE = lane(
  [
    [880, 830],
    [850, 920],
    [WRACK[0] + 40, WRACK[1]],
    [WRACK[0] - 80, WRACK[1] + 6],
  ],
  72,
);

/** HR's temporary desk, up a branch at the back. */
export const HR_DESK: Vec = [2300, 560];
const HR_LANE = lane(
  [
    [2180, 820],
    [2220, 700],
    [2270, 620],
    [HR_DESK[0], HR_DESK[1] + 30],
  ],
  72,
);

export const BEACH_LANES: readonly Lane[] = [MAIN_LANE, WRACK_LANE, HR_LANE];

/** He comes up out of the deep water, mid-beach. */
export const BEACH_ENTRY: { from: Vec; to: Vec } = { from: [1250, 1200], to: [1250, 845] };

export const GARY_ROCK: Vec = [420, 700];
export const BEACH_CLOCK: Vec = [1640, 690];
/** Tik waits right at the water's edge. */
export const TIK_SPOT: Vec = [WATERLINE - 120, 830];
/** The stromatolite: the corner office. */
export const STROMATOLITE: Vec = [3900, 700];
/** The end of the beach, looking out east, where the sun comes up. */
export const SUNRISE_SPOT: Vec = [4380, 830];
export const SUN_RISE: Vec = [4300, 300];

const ROCKS: readonly RockPalette[] = [
  ['#c8bca8', '#8e8270', '#4a4038'],
  ['#b8b0c0', '#7e7690', '#403a4a'],
];

const offPath = (x: number, y: number): number => distanceOutsideLanes(BEACH_LANES, x, y);

function isOpen(x: number, y: number, clearance: number): boolean {
  if (offPath(x, y) < clearance) return false;
  for (const [kx, ky, r] of [
    [...GARY_ROCK, 200],
    [...WRACK, 200],
    [...BEACH_CLOCK, 130],
    [...HR_DESK, 200],
    [...TIK_SPOT, 160],
    [...STROMATOLITE, 300],
    [...SUNRISE_SPOT, 160],
  ] as const) {
    if (Math.hypot(x - kx, y - ky) < r) return false;
  }
  return true;
}

export function drawBeachLayout(): Layout {
  const art = createArt(BEACH_SIZE, 97);
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = BEACH_SIZE;

  // Sky! Overcast, lilac and grey. The sun is somewhere behind the clouds, on the right.
  const sky = ctx.createLinearGradient(0, 0, 0, 380);
  sky.addColorStop(0, '#b8b0cc');
  sky.addColorStop(1, '#e4dce4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const hidden = ctx.createRadialGradient(
    SUN_RISE[0],
    SUN_RISE[1],
    0,
    SUN_RISE[0],
    SUN_RISE[1],
    420,
  );
  hidden.addColorStop(0, 'rgba(255, 240, 220, 0.6)');
  hidden.addColorStop(1, 'rgba(255, 240, 220, 0)');
  ctx.fillStyle = hidden;
  ctx.fillRect(SUN_RISE[0] - 420, 0, 840, 700);
  drawClouds(art);

  // The sea: from the horizon down, deep on the left, shallowing to the beach on the right.
  const sea = new Path2D();
  sea.moveTo(-20, 360);
  sea.lineTo(WATERLINE + 300, 360);
  sea.quadraticCurveTo(WATERLINE + 120, 600, WATERLINE, h + 20);
  sea.lineTo(-20, h + 20);
  sea.closePath();
  const sg = ctx.createLinearGradient(0, 360, 0, h);
  sg.addColorStop(0, '#7aa8c0');
  sg.addColorStop(0.35, '#a8c8c8');
  sg.addColorStop(1, '#d8d0b0');
  art.solid(sea, sg, 0);
  // The far shore, past the water: dry land, nobody on it. Yet.
  const land = new Path2D();
  land.moveTo(WATERLINE + 300, 360);
  for (let x = WATERLINE + 300; x <= w + 20; x += 80) land.lineTo(x, 356 - Math.sin(x / 200) * 10);
  land.lineTo(w + 20, h + 20);
  land.lineTo(WATERLINE, h + 20);
  land.quadraticCurveTo(WATERLINE + 120, 600, WATERLINE + 300, 360);
  land.closePath();
  const lg = ctx.createLinearGradient(0, 360, 0, h);
  lg.addColorStop(0, '#d8c8a0');
  lg.addColorStop(1, '#ecdcb4');
  art.solid(land, lg, 0);
  // The surface line, wavy, and the foam where the water meets the sand.
  const surface = new Path2D();
  surface.moveTo(-20, 362);
  for (let x = -20; x <= WATERLINE + 300; x += 60) surface.lineTo(x, 362 + Math.sin(x / 50) * 4);
  art.outline(surface, 2.4, '#5a7a90');
  const foam = new Path2D();
  foam.moveTo(WATERLINE + 300, 362);
  foam.quadraticCurveTo(WATERLINE + 120, 600, WATERLINE, h + 20);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 14;
  ctx.stroke(foam);
  ctx.restore();
  art.outline(foam, 2, '#8aa0a8');
  for (let i = 0; i < 40; i++) {
    const x = rand() * WATERLINE;
    const y = 400 + rand() * 200;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 30, y - 6, x + 60, y);
    ctx.stroke();
    ctx.restore();
  }

  drawLanes(art, BEACH_LANES, {
    bands: ['#d4c098', '#e0cea8', '#eadcb8', '#f4e8c8'],
    border: '#9a8862',
    ripple: 'rgba(150, 130, 90, 0.3)',
    ripples: 110,
  });

  const things: { y: number; draw: () => void }[] = [
    { y: GARY_ROCK[1] + 10, draw: () => drawGaryRock(art) },
    { y: WRACK[1] - 20, draw: () => drawWrack(art) },
    { y: HR_DESK[1] - 10, draw: () => drawHrDesk(art) },
    { y: STROMATOLITE[1] + 20, draw: () => drawStromatolite(art) },
    { y: 700, draw: () => drawEndSign(art) },
  ];
  for (let i = 0; i < 18; i++) {
    const x = rand() * w;
    const y = 520 + rand() * (h - 520);
    const r = 30 + rand() * 60;
    if (!isOpen(x, y, 70 + r * 0.4)) continue;
    things.push({ y, draw: () => drawRock(art, x, y, r, ROCKS) });
  }
  things.push(
    ...clutter(art, {
      seed: 707,
      count: 40,
      area: { x0: 0, x1: w, y0: 560, y1: h - 30 },
      avoid: (x, y) => !isOpen(x, y, 25),
      warmth: 0.6,
    }),
  );
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawLaneEdgeStones(art, BEACH_LANES, '#a8987a');
  drawForeground(
    art,
    [
      [60, 1130, 200],
      [2500, 1170, 140],
      [4540, 1130, 200],
    ],
    '#5a6a6a',
  );
  drawVignette(art, 0.5, 0.35, 0.2);
  return art.layout;
}

/** Low grey-lilac clouds, thick on the right, where the sun is hiding. */
function drawClouds(art: Art): void {
  const { fill: ctx, rand } = art;
  ctx.save();
  for (let i = 0; i < 30; i++) {
    const x = rand() * art.width;
    const y = 60 + rand() * 240;
    const r = 80 + rand() * 120 + (x / art.width) * 80;
    ctx.globalAlpha = 0.45 + rand() * 0.3;
    ctx.fillStyle = rand() > 0.5 ? '#d8d0dc' : '#c8c0d0';
    ctx.fill(ellipsePath(x, y, r, r * 0.4));
  }
  ctx.restore();
}

/** Gary's rock: flat, grey, at the back left. */
function drawGaryRock(art: Art): void {
  const { rand } = art;
  const [x, y] = GARY_ROCK;
  art.solid(ellipsePath(x + 30, y + 20, 160, 34), 'rgba(50, 50, 60, 0.3)', 0);
  art.solid(lumpyPath(x, y - 6, 140, 38, rand, 14), '#9aa0aa', 3);
  art.solid(lumpyPath(x - 6, y - 30, 112, 22, rand, 12), '#c0c6cc', 2.4);
}

/** The wrack line: a tangle of seaweed and driftwood, and things people lost. */
function drawWrack(art: Art): void {
  const { rand } = art;
  const [x, y] = WRACK;
  for (let k = 0; k < 9; k++) {
    const p = new Path2D();
    const bx = x - 200 + k * 50;
    p.moveTo(bx, y);
    p.quadraticCurveTo(bx + 30, y - 40 - rand() * 20, bx + 70, y - 6);
    art.outline(p, 8, k % 2 ? '#6a7a3a' : '#8a6a3a');
  }
  const paper = new Path2D();
  paper.rect(x - 30, y - 50, 50, 36);
  art.solid(paper, '#f4ecd8', 2);
  sign(art, x - 20, y - 90, 'LOST MAIL (it all washes up here)', 22);
}

/** HR's temporary desk: a flat rock with a stapler on it. */
function drawHrDesk(art: Art): void {
  const { rand } = art;
  const [x, y] = HR_DESK;
  art.solid(ellipsePath(x + 20, y + 20, 140, 28), 'rgba(50, 50, 60, 0.3)', 0);
  art.solid(lumpyPath(x, y - 20, 120, 40, rand, 12), '#d8c4cc', 3);
  sign(art, x, y - 100, 'HR (temporary desk)', 26);
}

/**
 * The stromatolite: a stubby tower of stripy rock, layer on layer on layer. A door, a
 * brass plate, and a big window... painted on.
 */
function drawStromatolite(art: Art): void {
  const { fill: ctx, rand } = art;
  const [x, y] = STROMATOLITE;
  art.solid(ellipsePath(x + 30, y + 26, 260, 46), 'rgba(50, 50, 60, 0.3)', 0);
  const body = new Path2D();
  body.moveTo(x - 220, y + 20);
  body.quadraticCurveTo(x - 250, y - 200, x - 160, y - 380);
  body.quadraticCurveTo(x, y - 450, x + 160, y - 380);
  body.quadraticCurveTo(x + 250, y - 200, x + 220, y + 20);
  body.quadraticCurveTo(x, y + 40, x - 220, y + 20);
  body.closePath();
  const g = ctx.createLinearGradient(0, y - 440, 0, y + 20);
  g.addColorStop(0, '#c8b490');
  g.addColorStop(1, '#8a7a60');
  art.solid(body, g, 3);
  // The layers: three and a half billion years of quarterly reports.
  for (let k = 0; k < 14; k++) {
    const ly = y - 20 - k * 28;
    const half = 220 - Math.max(0, k - 8) * 18;
    const layer = new Path2D();
    layer.moveTo(x - half, ly);
    layer.quadraticCurveTo(x, ly - 14 - rand() * 6, x + half, ly);
    art.outline(layer, 1.4, '#6a5a44');
  }
  // The window: painted on. Blue sky, a big yellow sun, a smiley face.
  const win = new Path2D();
  win.roundRect(x - 120, y - 300, 130, 110, 8);
  art.solid(win, '#9ad0f0', 3);
  art.solid(ellipsePath(x - 55, y - 245, 26, 26), '#ffd84a', 1.6);
  const face = new Path2D();
  face.arc(x - 55, y - 242, 12, 0.2, Math.PI - 0.2);
  art.outline(face, 1.4);
  const cross = new Path2D();
  cross.moveTo(x - 55, y - 300);
  cross.lineTo(x - 55, y - 190);
  cross.moveTo(x - 120, y - 245);
  cross.lineTo(x + 10, y - 245);
  art.outline(cross, 3, '#6a5a44');
  // The door, and the plate.
  const door = new Path2D();
  door.roundRect(x + 50, y - 150, 90, 150, [40, 40, 0, 0]);
  art.solid(door, '#6a4a34', 3);
  const plate = new Path2D();
  plate.roundRect(x - 170, y - 150, 180, 50, 8);
  art.solid(plate, '#e6c27e', 2.4);
  sign(art, x - 80, y - 125, 'CORNER OFFICE', 24);
}

/** A little sign at the very end of the beach. */
function drawEndSign(art: Art): void {
  const [x, y] = [SUNRISE_SPOT[0] + 40, 700];
  const post = new Path2D();
  post.rect(x - 6, y - 150, 12, 150);
  art.solid(post, '#a77d55', 2.4);
  const board = new Path2D();
  board.roundRect(x - 90, y - 200, 180, 70, 12);
  art.solid(board, '#f4ead2', 3);
  sign(art, x, y - 176, 'EAST', 26);
  sign(art, x, y - 148, '(sunrise, allegedly)', 18);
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
