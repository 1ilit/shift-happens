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
  clutter,
  type Art,
  type Layout,
  type RockPalette,
  SIGN_FONT,
  fitFont,
} from './kit';
import { ellipse, type Drawing } from '../../render/blob/blob-decals';
import { distanceOutsideLanes, lane, type Lane, type Vec } from './paths';

/**
 * Scene 3, "First Shift": the office floor of Life, Inc. A busy, warm vent field, taller
 * than the screen: a main walkway runs left to right through the middle, with little
 * branches off it. North to the blob's desk nook (with its posters), north
 * to the break room door, south to the copy corner (the printer and the suggestion box).
 * Further along the walkway, the plaza with three hot vents where the Recruiter prowls,
 * guarding a small orange bean that's exactly the shape of the blob's empty spot.
 */

export const OFFICE_SIZE = { width: 4500, height: 1650 } as const;

/** Motivational posters on the back wall. */
export const POSTERS = {
  hang: [330, 360] as Vec,
  teamwork: [800, 360] as Vec,
} as const;

/** The doorway to the break room, in the back wall. */
export const BREAK_DOOR: Vec = [1960, 505];

/** The blob's desk: a rock with a dent in it, up in its own nook. */
export const DESK: Vec = [560, 615];

/** The copy corner, down a branch to the south: the printer and the suggestion box. */
export const PRINTER: Vec = [1140, 1400];
export const SUGGESTION_BOX: Vec = [1470, 1390];
const COPY_CORNER: Vec = [1300, 1370];

export const OFFICE_LANES: readonly Lane[] = [
  // The main walkway.
  lane(
    [
      [0, 1000],
      [560, 970],
      [1150, 1000],
      [1700, 975],
      [2250, 1000],
      [2850, 975],
      [3400, 1000],
      [3950, 975],
      [4500, 960],
    ],
    140,
  ),
  // North: up into the desk nook.
  lane(
    [
      [610, 975],
      [590, 860],
      [565, 770],
      [560, 725],
    ],
    90,
  ),
  // North: the little path up to the break room door.
  lane(
    [
      [1880, 985],
      [1930, 820],
      [1960, 640],
      [BREAK_DOOR[0], BREAK_DOOR[1] + 20],
    ],
    72,
  ),
  // South: down to the copy corner.
  lane([[1240, 1000], [1230, 1160], [1270, 1300], COPY_CORNER], 100),
];

export const OFFICE_ENTRY: { from: Vec; to: Vec } = { from: [-40, 1000], to: [240, 990] };

/** The plaza where the Recruiter prowls: from here to there along the walkway. */
export const PLAZA = { from: 2150, to: 3800 } as const;

/** The three hot vents in the plaza floor, erupting in turn. */
export const VENTS: readonly Vec[] = [
  [2450, 990],
  [2880, 978],
  [3320, 995],
];

/** Where Mito floats, minding its own business. */
export const MITO_SPOT: Vec = [3660, 985];

/** Steve's lost flagellum, lying at the edge of the plaza. */
export const FLAGELLUM: Vec = [3060, 1155];

/** Pam's desk (Dennis's by night), just off the walkway; she sits behind it. */
export const PAM_DESK: Vec = [1000, 845];

/** Coworkers: Pam behind her desk, Dennis queueing for the printer. */
export const COWORKERS = { pam: [1000, 748] as Vec, dennis: [1275, 1235] as Vec } as const;

const ROCKS: readonly RockPalette[] = [
  ['#937484', '#614856', '#2c1e28'],
  ['#7a8890', '#4c5862', '#20282e'],
  ['#a08468', '#6a5440', '#2e2219'],
];

/** Props you can click, kept clear of rocks and clutter. */
const KEY_SPOTS: readonly Vec[] = [
  DESK,
  PRINTER,
  SUGGESTION_BOX,
  BREAK_DOOR,
  ...VENTS,
  MITO_SPOT,
  FLAGELLUM,
  COWORKERS.pam,
  COWORKERS.dennis,
  PAM_DESK,
];

export function drawOfficeLayout(): Layout {
  const art = createArt(OFFICE_SIZE, 83);
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = OFFICE_SIZE;
  const offPath = (x: number, y: number): number => distanceOutsideLanes(OFFICE_LANES, x, y);
  const nearKey = (x: number, y: number, r: number): boolean =>
    KEY_SPOTS.some(([kx, ky]) => Math.hypot(x - kx, y - ky) < r);

  // A warmer, busier floor: the company is open for business.
  const floor = ctx.createLinearGradient(0, 0, 0, h);
  floor.addColorStop(0, '#120e1a');
  floor.addColorStop(0.18, '#2e2632');
  floor.addColorStop(1, '#4a3a40');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, w, h);

  drawSediment(art, ['#54404a', '#463c4e', '#5c4842', '#3c3444', '#504646'], 300, 620);
  drawFloorPatches(art, 89, 120);
  drawCracks(art, 40, '#1e1620', 480);
  drawLanes(art, OFFICE_LANES, {
    bands: ['#665258', '#836c6a', '#a08676', '#b59a82'],
    border: '#2e222a',
    ripple: 'rgba(80, 60, 60, 0.45)',
    ripples: 150,
  });
  drawVentHoles(art);
  drawBackWall(art);
  drawBreakDoor(art);
  drawPoster(art, POSTERS.hang, 'HANG IN THERE', drawHangingCell);
  drawPoster(art, POSTERS.teamwork, 'TEAMWORK', drawColony);

  const things: { y: number; draw: () => void }[] = [
    { y: DESK[1] + 30, draw: () => drawDesk(art) },
    { y: PAM_DESK[1], draw: () => drawPamDesk(art) },
    { y: PRINTER[1] - 110, draw: () => drawSign(art, PRINTER[0], PRINTER[1] - 120, 'PRINTER') },
    {
      y: PRINTER[1] + 60,
      draw: () => drawSign(art, PRINTER[0] - 40, PRINTER[1] + 70, 'OUT OF ORDER'),
    },
    { y: SUGGESTION_BOX[1] + 14, draw: () => drawSuggestionBox(art) },
    {
      y: COPY_CORNER[1] + 130,
      draw: () => drawSign(art, COPY_CORNER[0], COPY_CORNER[1] + 140, 'COPY CORNER'),
    },
  ];
  // Rows of little mound cubicles along the back.
  for (let x = 160; x < w; x += 150 + rand() * 50) {
    const y = 585 + rand() * 40;
    if (offPath(x, y) < 30 || nearKey(x, y, 170)) continue;
    things.push({ y, draw: () => drawCubicle(art, x, y, 38 + rand() * 14) });
  }
  // A second, looser row of cubicles down the south side.
  for (let x = 200; x < w; x += 220 + rand() * 120) {
    const y = 1260 + rand() * 200;
    if (offPath(x, y) < 40 || nearKey(x, y, 200)) continue;
    things.push({ y, draw: () => drawCubicle(art, x, y, 40 + rand() * 16) });
  }
  for (let i = 0; i < 40; i++) {
    const x = rand() * w;
    const y = 470 + rand() * (h - 470);
    const r = 30 + rand() * 80;
    if (offPath(x, y) < 70 + r * 0.4 || nearKey(x, y, 220)) continue;
    if (y < 680 && y > 540) continue;
    things.push({ y, draw: () => drawRock(art, x, y, r, ROCKS) });
  }
  for (let i = 0; i < 40; i++) {
    const x = rand() * w;
    const y = 460 + rand() * (h - 460);
    if (offPath(x, y) < 20) continue;
    things.push({ y, draw: () => drawNubs(art, x, y, ['#5e4c5a', '#d0b48c']) });
  }
  // The busy little stuff everywhere in between.
  things.push(
    ...clutter(art, {
      seed: 301,
      count: 70,
      area: { x0: 0, x1: w, y0: 500, y1: h - 40 },
      avoid: (x, y) => offPath(x, y) < 25 || nearKey(x, y, 150),
      warmth: 0.6,
    }),
  );
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawLaneEdgeStones(art, OFFICE_LANES, '#5f4c58');
  drawForeground(
    art,
    [
      [60, 1700, 220],
      [1900, 1760, 160],
      [2900, 1730, 190],
      [3620, 1690, 250],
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

/**
 * Pam's desk, shared with Dennis: a slab on two stone legs, a strip of tape down the
 * middle. Her side: a pink mug, sticky notes, a pot of moss. His: one lamp. Tidy.
 */
function drawPamDesk(art: Art): void {
  const { fill: ctx, rand } = art;
  const [x, y] = PAM_DESK;
  art.solid(ellipsePath(x + 20, y + 4, 130, 22), 'rgba(10, 6, 18, 0.5)', 0);
  for (const dx of [-80, 80]) {
    art.solid(lumpyPath(x + dx, y - 22, 20, 24, rand, 8), '#6e5a52', 2.4);
  }
  const side = ctx.createLinearGradient(0, y - 80, 0, y - 30);
  side.addColorStop(0, '#b39a82');
  side.addColorStop(1, '#7a6458');
  const slab = new Path2D();
  slab.roundRect(x - 115, y - 78, 230, 34, 10);
  art.solid(slab, side, 3);
  art.solid(ellipsePath(x, y - 78, 115, 16), '#c6ae94', 2.4);
  // The tape down the middle.
  const tape = new Path2D();
  tape.rect(x + 8, y - 92, 10, 52);
  art.solid(tape, '#e8c860', 1.4);
  // Pam's side: the mug, sticky notes, a pot of moss.
  const mug = new Path2D();
  mug.roundRect(x - 70, y - 118, 26, 34, 4);
  art.solid(mug, '#f2a8b8', 2);
  art.outline(ellipsePath(x - 40, y - 102, 8, 10), 2.4, '#241d2c');
  for (const [dx, dy, c] of [
    [-100, -90, '#b8e6c4'],
    [-30, -86, '#f6e3a0'],
    [-14, -94, '#f2c8d4'],
  ] as const) {
    const note = new Path2D();
    note.rect(x + dx, y + dy, 18, 14);
    art.solid(note, c, 1.4);
  }
  const pot = new Path2D();
  pot.moveTo(x - 112, y - 104);
  pot.lineTo(x - 108, y - 84);
  pot.lineTo(x - 88, y - 84);
  pot.lineTo(x - 84, y - 104);
  pot.closePath();
  art.solid(lumpyPath(x - 98, y - 110, 16, 12, rand, 8), '#6f8c62', 1.8);
  art.solid(pot, '#c8885a', 1.8);
  // Dennis's side: one lamp.
  const stem = new Path2D();
  stem.moveTo(x + 70, y - 84);
  stem.lineTo(x + 70, y - 124);
  art.outline(stem, 3, '#5c5858');
  const shade = new Path2D();
  shade.moveTo(x + 52, y - 116);
  shade.lineTo(x + 88, y - 116);
  shade.lineTo(x + 80, y - 140);
  shade.lineTo(x + 60, y - 140);
  shade.closePath();
  art.solid(shade, '#c9c2bc', 2);
  drawSign(art, x + 195, y - 70, 'PAM / DENNIS');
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
  const line = art.line;
  line.save();
  line.font = `700 24px ${SIGN_FONT}`;
  // The pebble's as wide as the words on it (measured, in the real font), plus a margin.
  const width = line.measureText(text).width + 48;
  art.solid(lumpyPath(x, y, width / 2, 26, rand, 12), '#d9ccb8', 2.6);
  line.fillStyle = GRAPHITE;
  line.textAlign = 'center';
  line.textBaseline = 'middle';
  line.fillText(text, x, y + 2);
  line.restore();
}

/** The suggestion box: a stout stone box with a slot in the top, and a sign. */
function drawSuggestionBox(art: Art): void {
  const { fill: ctx } = art;
  const [x, y] = SUGGESTION_BOX;
  art.solid(ellipsePath(x + 14, y + 14, 70, 18), 'rgba(10, 6, 18, 0.5)', 0);
  const side = ctx.createLinearGradient(x - 50, 0, x + 50, 0);
  side.addColorStop(0, '#b08a5c');
  side.addColorStop(1, '#6e5236');
  const box = new Path2D();
  box.rect(x - 48, y - 80, 96, 86);
  art.solid(box, side, 3);
  art.solid(ellipsePath(x, y - 80, 48, 14), '#c9a272', 2.4);
  art.solid(ellipsePath(x, y - 80, 26, 4), '#2a1c14', 1.6);
  drawSign(art, x, y - 120, 'SUGGESTIONS');
}

/** The break room doorway: a rounded arch in the back wall, warm light spilling out. */
function drawBreakDoor(art: Art): void {
  const { fill: ctx } = art;
  const [x, y] = BREAK_DOOR;
  const arch = new Path2D();
  arch.moveTo(x - 70, y + 24);
  arch.lineTo(x - 70, y - 90);
  arch.quadraticCurveTo(x, y - 190, x + 70, y - 90);
  arch.lineTo(x + 70, y + 24);
  arch.closePath();
  const inside = ctx.createLinearGradient(0, y - 190, 0, y + 24);
  inside.addColorStop(0, '#3a2620');
  inside.addColorStop(1, '#d8955a');
  art.solid(arch, inside, 3.4);
  drawSign(art, x, y - 220, 'BREAK ROOM');
}

/** A framed motivational poster on the wall: a little picture over a slogan. */
function drawPoster(
  art: Art,
  [x, y]: Vec,
  title: string,
  picture: (art: Art, x: number, y: number) => void,
): void {
  art.solid(rectPath(x, y, 170, 150), '#3a2c34', 3);
  art.solid(rectPath(x, y - 14, 150, 104), '#cfe0e8', 2);
  picture(art, x, y - 14);
  const line = art.line;
  line.save();
  line.fillStyle = '#f3eee2';
  fitFont(line, title, 20, 156);
  line.textAlign = 'center';
  line.textBaseline = 'middle';
  line.fillText(title, x, y + 56);
  line.restore();
}

/** A blob dangling from a ledge by one pseudopod. */
function drawHangingCell(art: Art, x: number, y: number): void {
  art.solid(rectPath(x, y - 40, 150, 22), '#8a7a6e', 2);
  const arm = new Path2D();
  arm.moveTo(x - 6, y - 30);
  arm.quadraticCurveTo(x - 12, y - 6, x - 4, y + 4);
  arm.lineTo(x + 6, y + 4);
  arm.quadraticCurveTo(x - 2, y - 6, x + 6, y - 30);
  arm.closePath();
  art.solid(arm, '#a9cbe8', 1.8);
  art.solid(ellipsePath(x, y + 22, 24, 20), '#a9cbe8', 2);
  art.solid(ellipsePath(x - 7, y + 18, 3, 4), '#1c1b22', 0);
  art.solid(ellipsePath(x + 7, y + 18, 3, 4), '#1c1b22', 0);
}

/** A little colony: a cluster of round cells pressed together. */
function drawColony(art: Art, x: number, y: number): void {
  const spots: [number, number][] = [
    [-30, 10],
    [0, 14],
    [30, 10],
    [-15, -14],
    [15, -14],
  ];
  const colors = ['#b8e6c4', '#f2c8d4', '#a9cbe8', '#f6e3a0', '#d8c4ec'];
  spots.forEach(([dx, dy], i) =>
    art.solid(ellipsePath(x + dx, y + dy, 17, 15), colors[i] ?? '#ccc', 1.8),
  );
}

function rectPath(cx: number, cy: number, w: number, h: number): Path2D {
  const p = new Path2D();
  p.rect(cx - w / 2, cy - h / 2, w, h);
  return p;
}

/** Its box, in painting pixels: the puppet stands with its base centred under the whip. */
export const FLAGELLUM_SIZE: readonly [number, number] = [220, 60];

/**
 * A long, wiggly flagellum lying on the floor (flat: walked over, not around). Drawn as
 * its own piece, not into the floor, so it can go once it's picked up. Units: 100 px.
 */
export function flagellumDrawing(): Drawing {
  return (pen) => {
    const steps = 24;
    const top: [number, number][] = [];
    const bottom: [number, number][] = [];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const px = -0.9 + t * 1.8;
      const py = Math.sin(t * Math.PI * 3) * 0.14;
      const w = 0.07 * (1 - t) + 0.015;
      top.push([px, py + w]);
      bottom.push([px, py - w]);
    }
    const whip = new Path2D();
    top.forEach(([px, py], k) => (k === 0 ? whip.moveTo(px, py) : whip.lineTo(px, py)));
    for (let k = bottom.length - 1; k >= 0; k--) {
      const [px, py] = bottom[k] ?? [0, 0];
      whip.lineTo(px, py);
    }
    whip.closePath();
    pen.solid(whip, '#c9d4b6');
    pen.solid(ellipse(-0.92, 0, 0.12, 0.1), '#a8b896');
  };
}
