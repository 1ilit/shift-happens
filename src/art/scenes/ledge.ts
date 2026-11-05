import {
  clutter,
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
  lumpyPath,
  type Art,
  type Layout,
  type RockPalette,
} from './kit';
import { distanceOutsideLanes, lane, type Lane, type Vec } from './paths';

/**
 * The Microscope Ledge (a side area of Scene 2, up through the crack): a small cave
 * chamber high in the rock, lit by a cold shaft of light from above, where a giant brass
 * microscope has stood for longer than anyone remembers. One screen wide.
 */

export const LEDGE_SIZE = { width: 2120, height: 1080 } as const;

/** The ledge path, from the crack (left) to the microscope's foot. */
export const LEDGE_LANES: readonly Lane[] = [
  lane(
    [
      [0, 930],
      [420, 900],
      [820, 860],
      [1180, 850],
    ],
    105,
  ),
];

/** Walks in from the crack, off the left edge. */
export const LEDGE_ENTRY: { from: Vec; to: Vec } = { from: [-60, 935], to: [230, 915] };

/** The microscope: where it stands, and the stage he hops up onto. */
export const MICROSCOPE = { x: 1400, baseY: 780, stage: [1290, 545] as Vec };
/** Where he stands to hop up (in front of the stage). */
export const STAGE_FOOT: Vec = [1220, 860];

const ROCKS: readonly RockPalette[] = [
  ['#6f6a86', '#45405c', '#1f1c30'],
  ['#5f7480', '#3a4a58', '#1c242e'],
  ['#7d6b78', '#4f404c', '#241a24'],
];

export function drawLedgeLayout(): Layout {
  const art = createArt(LEDGE_SIZE, 61);
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = LEDGE_SIZE;

  // Cave dark all round, the floor a little lighter where the light falls.
  const floor = ctx.createLinearGradient(0, 0, 0, h);
  floor.addColorStop(0, '#08060f');
  floor.addColorStop(0.45, '#1a1626');
  floor.addColorStop(1, '#2c2536');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, w, h);

  drawSediment(art, ['#2e2a3c', '#262234', '#363044', '#2a2838'], 560, 160);
  drawFloorPatches(art, 67, 26);
  drawCracks(art, 10, '#141018', 640);
  drawLightShaft(ctx);
  drawLanes(art, LEDGE_LANES, {
    bands: ['#4c4256', '#5f5468', '#73677a', '#85798a'],
    border: '#221c28',
    ripple: 'rgba(50, 40, 60, 0.45)',
    ripples: 40,
  });
  drawCaveWalls(art);

  const things: { y: number; draw: () => void }[] = [
    // The microscope stands behind the path, so the blob is always in front of it.
    { y: MICROSCOPE.baseY, draw: () => drawMicroscope(art) },
  ];
  for (let i = 0; i < 14; i++) {
    const x = rand() * w;
    const y = 600 + rand() * (h - 600);
    const r = 25 + rand() * 60;
    if (distanceOutsideLanes(LEDGE_LANES, x, y) < 60 + r * 0.4) continue;
    if (Math.abs(x - MICROSCOPE.x) < 330 && y < 900) continue;
    things.push({ y, draw: () => drawRock(art, x, y, r, ROCKS) });
  }
  for (let i = 0; i < 20; i++) {
    const x = rand() * w;
    const y = 620 + rand() * (h - 620);
    if (distanceOutsideLanes(LEDGE_LANES, x, y) < 20) continue;
    things.push({ y, draw: () => drawNubs(art, x, y, ['#4a4058', '#a99cae']) });
  }
  things.push(
    ...clutter(art, {
      seed: 303,
      count: 18,
      area: { x0: 0, x1: w, y0: 620, y1: h - 30 },
      avoid: (x, y) =>
        distanceOutsideLanes(LEDGE_LANES, x, y) < 25 ||
        (Math.abs(x - MICROSCOPE.x) < 340 && y < 900),
      warmth: 0.2,
    }),
  );
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawLaneEdgeStones(art, LEDGE_LANES, '#4a4058');
  drawForeground(
    art,
    [
      [60, 1120, 210],
      [960, 1180, 150],
      [1860, 1110, 240],
    ],
    '#0d0a14',
  );
  drawVignette(art, 0.62, 0.55, 0.6);
  return art.layout;
}

/** A cold shaft of light from a hole far above, falling across the microscope. */
function drawLightShaft(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const shaft = ctx.createLinearGradient(0, 0, 0, 900);
  shaft.addColorStop(0, 'rgba(170, 200, 230, 0.32)');
  shaft.addColorStop(1, 'rgba(170, 200, 230, 0.04)');
  ctx.fillStyle = shaft;
  ctx.beginPath();
  ctx.moveTo(1240, 0);
  ctx.lineTo(1520, 0);
  ctx.lineTo(1700, 900);
  ctx.lineTo(1080, 900);
  ctx.closePath();
  ctx.fill();
  const pool = ctx.createRadialGradient(1390, 860, 0, 1390, 860, 380);
  pool.addColorStop(0, 'rgba(170, 200, 230, 0.22)');
  pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = pool;
  ctx.fillRect(900, 600, 1000, 500);
  ctx.restore();
}

/** Rough cave walls closing in at the top and sides. */
function drawCaveWalls(art: Art): void {
  const { rand } = art;
  const { width: w } = art;
  // The back wall: a ragged band across the top half.
  const wall = new Path2D();
  wall.moveTo(-20, -20);
  wall.lineTo(w + 20, -20);
  for (let x = w + 20; x >= -20; x -= 70) wall.lineTo(x, 560 + (rand() - 0.5) * 70);
  wall.closePath();
  const g = art.fill.createLinearGradient(0, 0, 0, 600);
  g.addColorStop(0, '#07050c');
  g.addColorStop(1, '#2a2334');
  art.solid(wall, g, 3);
  // The hole the light comes through.
  art.solid(ellipsePath(1380, 40, 140, 46), '#9fb6cc', 3);
  // Boulders along the wall's foot.
  for (let x = 60; x < w; x += 160 + rand() * 140) {
    if (Math.abs(x - MICROSCOPE.x) < 260) continue;
    drawRock(art, x, 590 + rand() * 30, 40 + rand() * 50, ROCKS);
  }
}

/**
 * The microscope: a heavy horseshoe foot, a curved arm, a tilted tube with an eyepiece
 * at the top, and the stage (a flat plate with two clips) the blob hops onto.
 */
function drawMicroscope(art: Art): void {
  const { fill: ctx, rand } = art;
  const { x, baseY } = MICROSCOPE;
  const brass = (x0: number, x1: number): CanvasGradient => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#f1cf7c');
    g.addColorStop(0.45, '#c9963e');
    g.addColorStop(1, '#6e4a1c');
    return g;
  };
  art.solid(ellipsePath(x + 40, baseY + 20, 300, 60), 'rgba(6, 4, 12, 0.5)', 0);

  // Horseshoe foot.
  const foot = new Path2D();
  foot.moveTo(x - 220, baseY);
  foot.quadraticCurveTo(x - 240, baseY - 70, x - 120, baseY - 80);
  foot.lineTo(x + 170, baseY - 80);
  foot.quadraticCurveTo(x + 260, baseY - 60, x + 230, baseY);
  foot.closePath();
  art.solid(foot, brass(x - 240, x + 260), 3.4);

  // Pillar and the curved arm.
  const pillar = new Path2D();
  pillar.moveTo(x + 40, baseY - 80);
  pillar.lineTo(x + 50, baseY - 330);
  pillar.lineTo(x + 130, baseY - 330);
  pillar.lineTo(x + 120, baseY - 80);
  pillar.closePath();
  art.solid(pillar, brass(x + 40, x + 130), 3);
  const arm = new Path2D();
  arm.moveTo(x + 70, baseY - 320);
  arm.quadraticCurveTo(x + 240, baseY - 470, x + 120, baseY - 680);
  arm.lineTo(x + 40, baseY - 640);
  arm.quadraticCurveTo(x + 140, baseY - 470, x + 10, baseY - 340);
  arm.closePath();
  art.solid(arm, brass(x, x + 240), 3);

  // The stage: a flat plate with two clips.
  const [sx, sy] = MICROSCOPE.stage;
  art.solid(ellipsePath(sx + 30, sy + 14, 210, 46), '#4a3a2c', 3);
  art.solid(ellipsePath(sx + 30, sy, 200, 40), brass(sx - 170, sx + 230), 3);
  art.solid(ellipsePath(sx + 30, sy, 50, 14), '#2a2230', 2);
  for (const side of [-1, 1]) {
    const clip = new Path2D();
    clip.moveTo(sx + 30 + side * 120, sy - 6);
    clip.lineTo(sx + 30 + side * 170, sy - 18);
    clip.lineTo(sx + 30 + side * 176, sy - 6);
    clip.lineTo(sx + 30 + side * 126, sy + 6);
    clip.closePath();
    art.solid(clip, '#b8bcc4', 2);
  }

  // The tube, tilted toward the viewer, with the eyepiece on top and lenses below.
  const tube = new Path2D();
  tube.moveTo(x - 30, baseY - 700);
  tube.lineTo(x + 50, baseY - 730);
  tube.lineTo(x - 20, baseY - 340);
  tube.lineTo(x - 90, baseY - 330);
  tube.closePath();
  art.solid(tube, brass(x - 90, x + 50), 3.2);
  art.solid(lumpyPath(x + 10, baseY - 722, 52, 20, rand, 10), '#3a2c22', 3);
  art.solid(ellipsePath(x + 10, baseY - 726, 34, 12), '#8fb0c8', 2);
  for (const [lx, ly, r] of [
    [x - 70, baseY - 300, 26],
    [x - 30, baseY - 296, 20],
  ] as const) {
    art.solid(ellipsePath(lx, ly, r, r * 1.3), brass(lx - r, lx + r), 2.4);
  }
  // A focus knob on the arm.
  art.solid(ellipsePath(x + 150, baseY - 420, 30, 30), brass(x + 120, x + 180), 2.6);
  art.solid(ellipsePath(x + 150, baseY - 420, 12, 12), '#6e4a1c', 2);
}
