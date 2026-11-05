import {
  createArt,
  drawCracks,
  drawFloorPatches,
  drawForeground,
  drawLaneEdgeStones,
  drawLanes,
  drawNubs,
  drawRock,
  drawSediment,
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
 * Scene 3, "First Shift": the office floor of Life, Inc. A busier, warmer vent field:
 * rows of little mound "cubicles", the blob's own desk (a dent in a rock), coworkers
 * standing about, and a wide plaza with three hot vents where the Recruiter prowls,
 * guarding a small orange bean that's exactly the shape of the blob's empty spot.
 */

export const OFFICE_SIZE = { width: 3700, height: 1080 } as const;

export const OFFICE_LANES: readonly Lane[] = [
  lane(
    [
      [0, 820],
      [560, 790],
      [1150, 830],
      [1700, 805],
      [2250, 830],
      [2800, 800],
      [3300, 790],
      [3700, 770],
    ],
    140,
  ),
];

export const OFFICE_ENTRY: { from: Vec; to: Vec } = { from: [-40, 820], to: [240, 805] };

/** The blob's desk: a rock with a dent in it, with a sign. */
export const DESK: Vec = [560, 600];

/** The plaza where the Recruiter prowls: from here to there along the path. */
export const PLAZA = { from: 1350, to: 3000 } as const;

/** The three hot vents in the plaza floor, erupting in turn. */
export const VENTS: readonly Vec[] = [
  [1650, 808],
  [2080, 826],
  [2520, 815],
];

/** Where Mito floats, minding its own business. */
export const MITO_SPOT: Vec = [2860, 790];

/** Coworkers: where they stand. */
export const COWORKERS = { pam: [960, 690] as Vec, dennis: [1290, 700] as Vec } as const;

const ROCKS: readonly RockPalette[] = [
  ['#937484', '#614856', '#2c1e28'],
  ['#7a8890', '#4c5862', '#20282e'],
  ['#a08468', '#6a5440', '#2e2219'],
];

export function drawOfficeLayout(): Layout {
  const art = createArt(OFFICE_SIZE, 83);
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = OFFICE_SIZE;
  const offPath = (x: number, y: number): number => distanceOutsideLanes(OFFICE_LANES, x, y);

  // A warmer, busier floor: the company is open for business.
  const floor = ctx.createLinearGradient(0, 0, 0, h);
  floor.addColorStop(0, '#120e1a');
  floor.addColorStop(0.25, '#2e2632');
  floor.addColorStop(1, '#4a3a40');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, w, h);

  drawSediment(art, ['#54404a', '#463c4e', '#5c4842', '#3c3444', '#504646'], 300, 380);
  drawFloorPatches(art, 89, 80);
  drawCracks(art, 24, '#1e1620', 440);
  drawLanes(art, OFFICE_LANES, {
    bands: ['#665258', '#836c6a', '#a08676', '#b59a82'],
    border: '#2e222a',
    ripple: 'rgba(80, 60, 60, 0.45)',
    ripples: 150,
  });
  drawVentHoles(art);
  drawBackWall(art);

  const things: { y: number; draw: () => void }[] = [
    { y: DESK[1] + 30, draw: () => drawDesk(art) },
    { y: 1000, draw: () => drawSign(art, 640, 995, 'BREAK ROOM →') },
    { y: 640, draw: () => drawSign(art, 1500, 630, 'OUT OF ORDER') },
  ];
  // Rows of little mound cubicles along the back.
  for (let x = 160; x < w; x += 170 + rand() * 60) {
    if (Math.abs(x - DESK[0]) < 160) continue;
    const y = 585 + rand() * 40;
    things.push({ y, draw: () => drawCubicle(art, x, y, 38 + rand() * 14) });
  }
  for (let i = 0; i < 28; i++) {
    const x = rand() * w;
    const y = 470 + rand() * (h - 470);
    const r = 30 + rand() * 80;
    if (offPath(x, y) < 70 + r * 0.4) continue;
    if (Math.hypot(x - DESK[0], y - DESK[1]) < 220) continue;
    if (y < 680 && y > 540) continue;
    things.push({ y, draw: () => drawRock(art, x, y, r, ROCKS) });
  }
  for (let i = 0; i < 50; i++) {
    const x = rand() * w;
    const y = 460 + rand() * (h - 460);
    if (offPath(x, y) < 20) continue;
    things.push({ y, draw: () => drawNubs(art, x, y, ['#5e4c5a', '#d0b48c']) });
  }
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawLaneEdgeStones(art, OFFICE_LANES, '#5f4c58');
  drawForeground(
    art,
    [
      [60, 1120, 220],
      [1900, 1180, 160],
      [3620, 1110, 250],
    ],
    '#150f1a',
  );
  drawVignette(art, 0.5, 0.6, 0.42);
  return art.layout;
}

/** The back wall, warmer than Scene 2's, in stacked bands. */
function drawBackWall(art: Art): void {
  const { fill: ctx, rand } = art;
  const w = art.width;
  for (const [foot, color] of [
    [470, '#3a2e3a'],
    [390, '#4a3a46'],
    [300, '#52404e'],
    [210, '#42343f'],
  ] as const) {
    const p = new Path2D();
    p.moveTo(-20, -20);
    p.lineTo(w + 20, -20);
    for (let x = w + 20; x >= -20; x -= 60) p.lineTo(x, foot + (rand() - 0.5) * 40);
    p.closePath();
    const g = ctx.createLinearGradient(0, foot - 220, 0, foot);
    g.addColorStop(0, '#18121e');
    g.addColorStop(1, color);
    art.solid(p, g, foot === 470 ? 3 : 2);
  }
}

/** Three cracked holes in the plaza floor, glowing orange at their lips (flat, on the sand). */
function drawVentHoles(art: Art): void {
  const { fill: ctx, rand } = art;
  for (const [x, y] of VENTS) {
    const lip = ctx.createRadialGradient(x, y, 0, x, y, 80);
    lip.addColorStop(0, '#ffcf8a');
    lip.addColorStop(0.5, '#e07040');
    lip.addColorStop(1, '#7a3a30');
    art.solid(lumpyPath(x, y, 78, 30, rand, 12), lip, 2.8);
    art.solid(lumpyPath(x, y + 2, 44, 15, rand, 10), '#2a1418', 2.4);
    // Scorch marks around it.
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#2a1a1c';
    ctx.fill(ellipsePath(x, y + 6, 120, 40));
    ctx.globalAlpha = 1;
  }
}

/** The blob's desk: a flat-topped rock with a round dent to sit in. */
function drawDesk(art: Art): void {
  const { fill: ctx, rand } = art;
  const [x, y] = DESK;
  art.solid(ellipsePath(x + 30, y + 30, 150, 34), 'rgba(10, 6, 18, 0.5)', 0);
  const side = ctx.createLinearGradient(0, y - 40, 0, y + 40);
  side.addColorStop(0, '#8a7a72');
  side.addColorStop(1, '#3e3234');
  art.solid(lumpyPath(x, y, 120, 44, rand, 14), side, 3);
  art.solid(lumpyPath(x, y - 22, 98, 26, rand, 12), '#a39284', 2.4);
  art.solid(ellipsePath(x - 10, y - 22, 40, 12), '#6e5e58', 2);
  drawSign(art, x + 140, y - 20, 'YOUR DESK');
}

/** A small mound cubicle: a stubby stromatolite with a flat top. */
function drawCubicle(art: Art, x: number, y: number, r: number): void {
  const { rand } = art;
  art.solid(ellipsePath(x + 14, y + 10, r * 1.3, r * 0.35), 'rgba(10, 6, 18, 0.45)', 0);
  art.solid(lumpyPath(x, y, r, r * 0.5, rand, 10), '#9a826c', 2.4);
  art.solid(lumpyPath(x, y - r * 0.45, r * 0.8, r * 0.4, rand, 10), '#b39a82', 2.2);
  art.solid(lumpyPath(x, y - r * 0.6, r * 0.55, r * 0.22, rand, 9), '#6f8c62', 2);
}

/** A pebble with a hand-written sign on it, in graphite. */
function drawSign(art: Art, x: number, y: number, text: string): void {
  const { rand } = art;
  const width = text.length * 13 + 40;
  art.solid(lumpyPath(x, y, width / 2, 26, rand, 12), '#d9ccb8', 2.6);
  const line = art.line;
  line.save();
  line.fillStyle = GRAPHITE;
  line.font = "700 24px 'Gaegu', 'Comic Sans MS', cursive";
  line.textAlign = 'center';
  line.textBaseline = 'middle';
  line.fillText(text, x, y + 2);
  line.restore();
}
