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
export const MICROSCOPE = { x: 1400, baseY: 840, stage: [1290, 660] as Vec };
/** Where he stands to hop up (in front of the stage). */
export const STAGE_FOOT: Vec = [1220, 860];
/** The microscope's tube: the objective's tip, over the stage, and the eyepiece's top. */
export const MICROSCOPE_OBJECTIVE: Vec = [1310, 485];
export const MICROSCOPE_EYEPIECE: Vec = [1545, 245];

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
  const { rand } = art;
  const { x, baseY } = MICROSCOPE;
  const [sx, sy] = MICROSCOPE.stage;
  // A storybook palette, muted for the dark ledge: each colour with a shaded side.
  const BODY = '#e2b866';
  const BODY_SIDE = '#a87a36';
  const BODY_LIT = '#f3d48e';
  const BASE = '#8ea8bc';
  const BASE_SIDE = '#5e7488';
  const BAND = '#9cc28e';
  const BAND_SIDE = '#6a9460';
  const GLASS = '#a9cbe0';
  const GLASS_SIDE = '#6f93ae';
  const LAMP = '#c8684e';
  const LAMP_SIDE = '#8e4434';
  /** Which way things are thick: their shaded sides show to the right and down a touch. */
  const DEPTH: Vec = [18, 8];
  /** A shape with depth: a shaded copy pushed back, then the face on top. */
  const solid3d = (shape: Path2D, face: string, side: string, line = 3): void => {
    const back = new Path2D();
    back.addPath(shape, new DOMMatrix().translateSelf(DEPTH[0], DEPTH[1]));
    art.solid(back, side, line);
    art.solid(shape, face, line);
  };

  art.solid(ellipsePath(x + 30, baseY + 14, 330, 54), 'rgba(6, 4, 12, 0.5)', 0);

  const joint: Vec = [x + 70, baseY - 520];
  // The C-shaped arm: from the pillar, round the back, up to the tube's joint.
  const arm = band(
    [x + 150, baseY - 140],
    [x + 350, baseY - 270],
    [x + 290, baseY - 510],
    joint,
    72,
    58,
  );
  solid3d(arm, BODY, BODY_SIDE);
  // A highlight down the arm's lit edge.
  art.solid(
    band(
      [x + 175, baseY - 170],
      [x + 320, baseY - 280],
      [x + 265, baseY - 480],
      [x + 95, baseY - 510],
      10,
      8,
    ),
    BODY_LIT,
    0,
  );

  // The bracket under the stage, curving down into the pillar.
  solid3d(
    band(
      [sx + 120, sy + 24],
      [sx + 170, sy + 100],
      [x + 40, baseY - 140],
      [x + 120, baseY - 120],
      44,
      56,
    ),
    BODY,
    BODY_SIDE,
  );

  // The lamp under the stage: a short cylinder, its round top showing.
  const lampX = sx - 112;
  const lampTop = sy + 66;
  const lampBottom = baseY - 76;
  const lamp = new Path2D();
  lamp.moveTo(lampX - 38, lampTop);
  lamp.lineTo(lampX - 38, lampBottom);
  lamp.ellipse(lampX, lampBottom, 38, 11, 0, Math.PI, 0, true);
  lamp.lineTo(lampX + 38, lampTop);
  lamp.closePath();
  art.solid(lamp, LAMP, 2.8);
  const lampShade = new Path2D();
  lampShade.rect(lampX + 14, lampTop, 24, lampBottom - lampTop);
  art.solid(lampShade, LAMP_SIDE, 0);
  art.solid(ellipsePath(lampX, lampTop, 44, 13), '#a65640', 2.6);
  art.solid(ellipsePath(lampX, lampTop - 2, 26, 7), '#f6d27a', 1.8);

  // The base: a thick slab, its top face and its front edge.
  const front = new Path2D();
  front.roundRect(x - 300, baseY - 52, 600, 52, 18);
  art.solid(front, BASE_SIDE, 3.4);
  const top = new Path2D();
  top.roundRect(x - 290, baseY - 92, 580, 56, 24);
  art.solid(top, BASE, 3);
  art.solid(lumpyPath(x - 60, baseY - 78, 200, 6, rand, 14), 'rgba(255, 255, 255, 0.25)', 0);

  // The pillar: a sturdy wedge on the base, with a bolt where the arm meets it.
  const pillar = new Path2D();
  pillar.moveTo(x + 40, baseY - 70);
  pillar.lineTo(x + 250, baseY - 70);
  pillar.quadraticCurveTo(x + 190, baseY - 190, x + 150, baseY - 240);
  pillar.quadraticCurveTo(x + 110, baseY - 190, x + 40, baseY - 70);
  pillar.closePath();
  solid3d(pillar, BODY, BODY_SIDE);
  art.solid(ellipsePath(x + 158, baseY - 128, 26, 26), GLASS_SIDE, 2.4);
  art.solid(ellipsePath(x + 152, baseY - 131, 22, 22), GLASS, 2.2);

  // The stage: a thick plate seen a little from above, clips on top, a hole for the light.
  const plateFront = new Path2D();
  plateFront.roundRect(sx - 200, sy + 6, 420, 26, 10);
  art.solid(plateFront, BODY_SIDE, 3);
  const plateTop = new Path2D();
  plateTop.moveTo(sx - 190, sy + 8);
  plateTop.lineTo(sx - 160, sy - 26);
  plateTop.lineTo(sx + 240, sy - 26);
  plateTop.lineTo(sx + 214, sy + 8);
  plateTop.closePath();
  art.solid(plateTop, BODY, 3);
  art.solid(ellipsePath(sx + 30, sy - 9, 48, 11), '#2a2230', 2);
  art.solid(ellipsePath(sx + 30, sy - 9, 30, 6), '#f6d27a', 0);
  for (const side of [-1, 1]) {
    const clip = new Path2D();
    clip.roundRect(sx + 30 + side * 140 - 30, sy - 24, 60, 12, 5);
    art.solid(clip, '#c4c8ce', 2);
  }

  // The tube, tilted: objective down over the stage, eyepiece up and to the right. Each
  // part is a cylinder: a lit stripe down one side, a shaded one down the other.
  const [ox, oy] = MICROSCOPE_OBJECTIVE;
  const [ex, ey] = MICROSCOPE_EYEPIECE;
  const len = Math.hypot(ex - ox, ey - oy);
  const turn = new DOMMatrix()
    .translateSelf(ox, oy)
    .rotateSelf((Math.atan2(ey - oy, ex - ox) * 180) / Math.PI);
  const placed = (box: Path2D): Path2D => {
    const p = new Path2D();
    p.addPath(box, turn);
    return p;
  };
  const cylinder = (d: number, w: number, h: number, face: string, side: string, r = 10): void => {
    const box = new Path2D();
    box.roundRect(d, -w / 2, h, w, r);
    art.solid(placed(box), face, 2.8);
    const shade = new Path2D();
    shade.rect(d + 4, w / 2 - w * 0.3, h - 8, w * 0.3 - 3);
    art.solid(placed(shade), side, 0);
    const lit = new Path2D();
    lit.rect(d + 6, -w / 2 + w * 0.14, h - 12, w * 0.1);
    art.solid(placed(lit), 'rgba(255, 255, 255, 0.35)', 0);
  };
  cylinder(-8, 54, 46, GLASS, GLASS_SIDE, 8); // the objective's glass tip
  cylinder(30, 70, 70, BODY, BODY_SIDE, 8); // the nosepiece
  cylinder(92, 104, len - 230, BODY, BODY_SIDE, 14); // the body tube
  cylinder(110, 108, 26, BAND, BAND_SIDE, 6);
  cylinder(len - 170, 108, 26, BAND, BAND_SIDE, 6);
  cylinder(len - 140, 74, 112, GLASS, GLASS_SIDE, 8); // the eyepiece
  cylinder(len - 34, 96, 26, '#7aa2bc', GLASS_SIDE, 8); // its rim
  // The eyepiece's open end, an ellipse you can almost look into.
  const lensEnd = new Path2D();
  lensEnd.ellipse(len - 8, 0, 9, 40, 0, 0, Math.PI * 2);
  art.solid(placed(lensEnd), '#2a3446', 2.2);

  // The big focus knob on the joint: a short cylinder, face on.
  art.solid(ellipsePath(joint[0] + 12, joint[1] + 6, 50, 50), BODY_SIDE, 3);
  art.solid(ellipsePath(joint[0], joint[1], 50, 50), BODY, 3);
  art.solid(ellipsePath(joint[0], joint[1], 30, 30), GLASS, 2.4);
  art.solid(ellipsePath(joint[0] - 9, joint[1] - 9, 9, 7), 'rgba(255, 255, 255, 0.5)', 0);
}

/**
 * A thick curved band along a cubic curve (a microscope arm): `w0` wide at the start,
 * `w1` at the end, as one closed shape so it outlines cleanly.
 */
function band(a: Vec, c1: Vec, c2: Vec, b: Vec, w0: number, w1: number): Path2D {
  const steps = 32;
  const left: Vec[] = [];
  const right: Vec[] = [];
  const at = (t: number): Vec => {
    const u = 1 - t;
    return [
      u * u * u * a[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * b[0],
      u * u * u * a[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * b[1],
    ];
  };
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const [px, py] = at(t);
    const [qx, qy] = at(Math.min(1, t + 0.01));
    const [rx, ry] = at(Math.max(0, t - 0.01));
    const dx = qx - rx;
    const dy = qy - ry;
    const d = Math.hypot(dx, dy) || 1;
    const half = (w0 + (w1 - w0) * t) / 2;
    left.push([px - (dy / d) * half, py + (dx / d) * half]);
    right.push([px + (dy / d) * half, py - (dx / d) * half]);
  }
  const p = new Path2D();
  left.forEach(([px, py], k) => (k === 0 ? p.moveTo(px, py) : p.lineTo(px, py)));
  for (let k = right.length - 1; k >= 0; k--) {
    const [px, py] = right[k] ?? a;
    p.lineTo(px, py);
  }
  p.closePath();
  return p;
}
