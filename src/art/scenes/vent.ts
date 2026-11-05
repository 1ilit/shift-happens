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
 * Scene 1, "The Vent": the layout the pencil renderer draws from. Seen from a high
 * angle, the seafloor fills the frame, a sandy path winds from the birth rock (left)
 * toward the exit (right), and a few crusty mineral chimneys glow warm in the dark.
 */

export const VENT_SIZE = { width: 3200, height: 1080 } as const;

/** The one sandy path, left (birth) to right (exit). */
export const VENT_LANES: readonly Lane[] = [
  lane(
    [
      [140, 810],
      [700, 760],
      [1150, 845],
      [1650, 720],
      [2150, 765],
      [2650, 650],
      [3200, 610],
    ],
    105,
  ),
];

/** Where the blob is born, beside the bubble rock. */
export const BIRTH_POINT: Vec = [300, 800];

export interface Chimney {
  x: number;
  y: number;
  height: number;
  width: number;
}

export const CHIMNEYS: readonly Chimney[] = [
  { x: 980, y: 565, height: 270, width: 120 },
  { x: 1420, y: 470, height: 350, width: 145 },
  { x: 2380, y: 520, height: 300, width: 130 },
  { x: 2060, y: 1000, height: 210, width: 120 },
];

/** Centre of each chimney's glowing mouth (for lights and overlays). */
export function chimneyMouth(c: Chimney): Vec {
  return [c.x, c.y - c.height];
}

const VENT_ROCKS: readonly RockPalette[] = [
  ['#7a6390', '#4a3a5e', '#221a30'],
  ['#5f7a86', '#3a4c5c', '#1c2430'],
  ['#8a6a74', '#56404e', '#271b26'],
  ['#6d6a90', '#403f60', '#1e1c32'],
];

/** How far a point is from the sand's edge (negative on it). */
const offPath = (x: number, y: number): number => distanceOutsideLanes(VENT_LANES, x, y);

export function drawVentLayout(): Layout {
  const art = createArt(VENT_SIZE, 11);
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = VENT_SIZE;

  // Seafloor, fading into dark water at the top.
  const floor = ctx.createLinearGradient(0, 0, 0, h);
  floor.addColorStop(0, '#0b0917');
  floor.addColorStop(0.2, '#201930');
  floor.addColorStop(1, '#30243c');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, w, h);

  drawSediment(art, ['#3b2c48', '#2a2840', '#43314e', '#282134', '#31304a', '#3a3046']);
  drawFloorPatches(art, 23);
  drawCracks(art, 22, '#1a1422');
  drawLanes(art, VENT_LANES, {
    bands: ['#5e4a5c', '#7a6470', '#93797c', '#a58b84'],
    border: '#2a2131',
    ripple: 'rgba(70, 52, 70, 0.45)',
    ripples: 120,
  });
  drawVentGlow(ctx);

  // Back row of rocks, then everything else sorted by depth so near things overlap far ones.
  for (let i = 0; i < 16; i++) {
    drawRock(art, rand() * w, 165 + rand() * 120, 45 + rand() * 95, VENT_ROCKS);
  }
  const things: { y: number; draw: () => void }[] = [
    ...CHIMNEYS.map((c) => ({ y: c.y, draw: () => drawChimney(art, c) })),
    { y: 835, draw: () => drawBirthRock(art, 210, 835) },
  ];
  for (let i = 0; i < 26; i++) {
    const x = rand() * w;
    const y = 250 + rand() * (h - 250);
    if (offPath(x, y) < 90) continue;
    const r = 30 + rand() * 120;
    things.push({ y, draw: () => drawRock(art, x, y, r, VENT_ROCKS) });
  }
  for (const c of CHIMNEYS) {
    for (let k = 0; k < 4; k++) {
      const x = c.x + (rand() - 0.5) * 420;
      const y = c.y + 30 + rand() * 140;
      if (offPath(x, y) < 30) continue;
      things.push({ y, draw: () => drawTubeWorms(art, x, y) });
    }
    for (let k = 0; k < 6; k++) {
      const x = c.x + (rand() - 0.5) * 300;
      const y = c.y + rand() * 90;
      things.push({ y, draw: () => drawRubble(art, x, y, 8 + rand() * 18) });
    }
  }
  for (let i = 0; i < 40; i++) {
    const x = rand() * w;
    const y = 220 + rand() * (h - 220);
    if (offPath(x, y) < 20) continue;
    things.push({ y, draw: () => drawNubs(art, x, y, ['#5d4a6c', '#b9a48f']) });
  }
  // Sparse little things on the floor: lonely, but not empty.
  things.push(
    ...clutter(art, {
      seed: 101,
      count: 35,
      area: { x0: 0, x1: w, y0: 280, y1: h - 30 },
      avoid: (x, y) =>
        offPath(x, y) < 25 ||
        CHIMNEYS.some((c) => Math.hypot(x - c.x, y - c.y) < 150) ||
        Math.hypot(x - 210, y - 835) < 180,
      warmth: 0.3,
    }),
  );
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawLaneEdgeStones(art, VENT_LANES, '#5a4868');
  drawForeground(
    art,
    [
      [60, 1090, 250],
      [430, 1130, 190],
      [1250, 1160, 160],
      [3020, 1100, 290],
      [2720, 1150, 210],
    ],
    '#110c1b',
  );

  // Loneliness: heavy darkness away from the lights.
  drawVignette(art, 0.45, 0.62, 0.72);
  return art.layout;
}

function drawVentGlow(ctx: CanvasRenderingContext2D): void {
  ctx.globalCompositeOperation = 'screen';
  for (const c of CHIMNEYS) {
    const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 470);
    glow.addColorStop(0, 'rgba(255, 150, 90, 0.42)');
    glow.addColorStop(0.5, 'rgba(200, 90, 70, 0.14)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 470, 310, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

/** Crusty, lumpy chimneys that lean a little and glow at the mouth. */
function drawChimney(art: Art, c: Chimney): void {
  const { fill: ctx, rand } = art;
  const { x, y, height, width } = c;
  const top = y - height;
  const topW = width * 0.5;
  const lean = (rand() - 0.5) * 40;
  art.solid(
    ellipsePath(x + width * 0.45, y + 16, width * 1.2, width * 0.36, 0.1),
    'rgba(10, 6, 18, 0.55)',
    0,
  );

  const tiers = 7;
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1);
    const ty = y - t * height;
    const tw = width - (width - topW) * t + (rand() - 0.5) * 18;
    const tx = x + lean * t + (rand() - 0.5) * 10;
    const g = ctx.createLinearGradient(tx - tw, 0, tx + tw, 0);
    g.addColorStop(0, '#c0704a');
    g.addColorStop(0.4, '#93492f');
    g.addColorStop(1, '#3a1b1e');
    art.solid(lumpyPath(tx, ty - height / tiers / 2, tw, height / tiers, rand, 10), g, 2.6);
    ctx.fillStyle = 'rgba(230, 190, 150, 0.35)';
    for (let s = 0; s < 4; s++) {
      ctx.beginPath();
      ctx.ellipse(
        tx - tw * (0.2 + rand() * 0.6),
        ty - rand() * (height / tiers),
        5 + rand() * 7,
        3 + rand() * 4,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  const mx = x + lean;
  art.solid(lumpyPath(mx, top, topW * 1.15, topW * 0.42, rand, 9), '#c97a52', 2.6);
  const mouth = ctx.createRadialGradient(mx, top, 0, mx, top, topW);
  mouth.addColorStop(0, '#ffe0a0');
  mouth.addColorStop(0.45, '#ff8a4a');
  mouth.addColorStop(1, '#3a1418');
  art.solid(ellipsePath(mx, top, topW * 0.8, topW * 0.28), mouth, 2);

  // Shimmering warm water rising from the mouth (fill only).
  const shimmer = ctx.createLinearGradient(0, top, 0, top - 280);
  shimmer.addColorStop(0, 'rgba(255, 170, 110, 0.35)');
  shimmer.addColorStop(1, 'rgba(255, 170, 110, 0)');
  ctx.fillStyle = shimmer;
  ctx.beginPath();
  ctx.moveTo(mx - topW * 0.7, top);
  ctx.quadraticCurveTo(mx - topW * 1.5, top - 150, mx - topW * 0.5, top - 280);
  ctx.lineTo(mx + topW * 0.7, top - 280);
  ctx.quadraticCurveTo(mx + topW * 1.5, top - 150, mx + topW * 0.7, top);
  ctx.fill();
}

/** Small broken chunks around chimney bases. */
function drawRubble(art: Art, x: number, y: number, r: number): void {
  const { rand } = art;
  art.solid(lumpyPath(x, y, r, r * 0.6, rand, 7), rand() > 0.5 ? '#7a3c2c' : '#5a3a46', 1.8);
}

/** Tube worms: white stalks with red plumes, huddled near the warmth. */
function drawTubeWorms(art: Art, x: number, y: number): void {
  const { rand } = art;
  const n = 5 + Math.floor(rand() * 7);
  for (let k = 0; k < n; k++) {
    const bx = x + (rand() - 0.5) * 70;
    const by = y + (rand() - 0.5) * 24;
    const len = 35 + rand() * 60;
    const lean = (rand() - 0.5) * 22;
    // The stalk as a thin closed shape, so it gets a fill and an outline.
    const tipX = bx + lean * 1.3;
    const tipY = by - len;
    const stalk = new Path2D();
    stalk.moveTo(bx - 4, by);
    stalk.quadraticCurveTo(bx + lean - 4, by - len * 0.6, tipX - 3.5, tipY);
    stalk.lineTo(tipX + 3.5, tipY);
    stalk.quadraticCurveTo(bx + lean + 4, by - len * 0.6, bx + 4, by);
    stalk.closePath();
    art.solid(stalk, '#e6dccf', 1.6);
    art.solid(ellipsePath(tipX, tipY - 6, 11, 9), rand() > 0.3 ? '#d9545e' : '#ff8a7a', 1.6);
  }
}

/** Where the blob is born: a rock with a cluster of tiny bubbles stuck to it. */
function drawBirthRock(art: Art, x: number, y: number): void {
  drawRock(art, x, y, 115, VENT_ROCKS);
  const { rand } = art;
  for (let k = 0; k < 10; k++) {
    const bx = x - 60 + rand() * 130;
    const by = y - 95 + rand() * 60;
    const r = 8 + rand() * 16;
    art.solid(ellipsePath(bx, by, r, r), 'rgba(160, 210, 230, 0.35)', 2);
  }
}
