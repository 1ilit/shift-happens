import {
  clutter,
  createArt,
  drawForeground,
  drawLaneEdgeStones,
  drawLanes,
  drawNubs,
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
 * Scene 4, "Tide Pool Lobby" (Act 2, Tuesday): up from the deep, into a shallow, sunny
 * tide pool. Bright sand, pink-crusted rocks, and overhead, through the water, a huge
 * soft blur of gold: the sun. Facilities' building, a floating leaf, rides the surface
 * up to the right. Along the path: the time clock, Barb's reception rock, Gary's
 * sunbathing rock, a branch up to the shallows (sea lettuce), and the leaf shuttle stop.
 */

export const TIDEPOOL_SIZE = { width: 3600, height: 1080 } as const;

const MAIN_LANE = lane(
  [
    [0, 830],
    [500, 800],
    [1000, 850],
    [1500, 790],
    [2000, 840],
    [2500, 800],
    [3000, 830],
    [3600, 790],
  ],
  110,
);

/** The shallows, up a little branch to the back left, where the sea lettuce grows. */
export const SHALLOWS: Vec = [690, 515];

const SHALLOWS_LANE = lane(
  [
    [790, 815],
    [750, 700],
    [705, 600],
    [SHALLOWS[0], SHALLOWS[1] + 10],
  ],
  72,
);

export const TIDEPOOL_LANES: readonly Lane[] = [MAIN_LANE, SHALLOWS_LANE];

export const TIDEPOOL_ENTRY: { from: Vec; to: Vec } = { from: [-40, 830], to: [240, 815] };

/** The time clock, behind the path near the start. */
export const TIDEPOOL_CLOCK: Vec = [400, 690];
/** Reception: Barb's flat desk rock (she's cemented to the top of it). */
export const RECEPTION: Vec = [1350, 690];
/** Gary's sunbathing rock, in a sunbeam. */
export const SUN_ROCK: Vec = [2080, 700];
/** The leaf shuttle stop: its sign, and where the shuttle pulls in. */
export const SHUTTLE_SIGN: Vec = [3180, 700];
export const SHUTTLE_STOP: Vec = [3340, 810];
/** The sun, a blur through the water; and the leaf floating on the surface. */
export const SUN: Vec = [2250, -30];
const LEAF: Vec = [3120, 46];

const ROCKS: readonly RockPalette[] = [
  ['#cdbba8', '#94806f', '#4d403b'],
  ['#e0a8ae', '#ad737c', '#5c3a42'],
  ['#a7bcae', '#6f8a7c', '#364a40'],
];

const offPath = (x: number, y: number): number => distanceOutsideLanes(TIDEPOOL_LANES, x, y);

/** Free for scenery: off the sand and clear of the key spots. */
function isOpen(x: number, y: number, clearance: number): boolean {
  if (offPath(x, y) < clearance) return false;
  for (const [kx, ky, r] of [
    [...TIDEPOOL_CLOCK, 130],
    [...RECEPTION, 220],
    [...SUN_ROCK, 220],
    [...SHUTTLE_SIGN, 170],
    [...SHALLOWS, 170],
  ] as const) {
    if (Math.hypot(x - kx, y - ky) < r) return false;
  }
  return true;
}

export function drawTidepoolLayout(): Layout {
  const art = createArt(TIDEPOOL_SIZE, 53);
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = TIDEPOOL_SIZE;

  // Bright water overhead, sunny sand below.
  const sea = ctx.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#fbf5d8');
  sea.addColorStop(0.1, '#c9eee4');
  sea.addColorStop(0.3, '#86d0c8');
  sea.addColorStop(0.36, '#d9c79a');
  sea.addColorStop(1, '#e8d4a4');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, w, h);

  drawSun(ctx);
  drawSurfaceRipples(art);
  drawLeafAbove(art);
  drawDunes(art);
  drawCaustics(art);
  drawLanes(art, TIDEPOOL_LANES, {
    bands: ['#d6bd8a', '#e4cf9f', '#eedcb0', '#f6e8c2'],
    border: '#9a8462',
    ripple: 'rgba(160, 130, 90, 0.35)',
    ripples: 120,
  });

  const things: { y: number; draw: () => void }[] = [
    { y: RECEPTION[1] + 10, draw: () => drawReception(art) },
    { y: SUN_ROCK[1] + 10, draw: () => drawSunRock(art) },
    { y: SHUTTLE_SIGN[1] + 4, draw: () => drawShuttleSign(art) },
    { y: SHALLOWS[1] - 20, draw: () => drawSeaLettuce(art) },
  ];
  for (const [x, y] of [
    [880, 960],
    [1720, 640],
    [2650, 980],
    [2850, 650],
  ] as const) {
    things.push({ y, draw: () => drawAnemone(art, x, y) });
  }
  for (let i = 0; i < 22; i++) {
    const x = rand() * w;
    const y = 470 + rand() * (h - 470);
    const r = 30 + rand() * 70;
    if (!isOpen(x, y, 70 + r * 0.4)) continue;
    things.push({ y, draw: () => drawRock(art, x, y, r, ROCKS) });
  }
  for (let i = 0; i < 30; i++) {
    const x = rand() * w;
    const y = 460 + rand() * (h - 460);
    if (!isOpen(x, y, 20)) continue;
    things.push({ y, draw: () => drawNubs(art, x, y, ['#e8b4b8', '#f4e6c8']) });
  }
  things.push(
    ...clutter(art, {
      seed: 404,
      count: 45,
      area: { x0: 0, x1: w, y0: 470, y1: h - 30 },
      avoid: (x, y) => !isOpen(x, y, 25),
      warmth: 0.7,
    }),
  );
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawLaneEdgeStones(art, TIDEPOOL_LANES, '#a8907a');
  drawForeground(
    art,
    [
      [60, 1120, 200],
      [1900, 1170, 140],
      [3520, 1120, 220],
    ],
    '#3f5a52',
  );
  drawVignette(art, 0.6, 0.35, 0.22);
  return art.layout;
}

/** The sun, seen up through the water: a huge soft blur of gold, with rays fanning down. */
function drawSun(ctx: CanvasRenderingContext2D): void {
  const [sx, sy] = SUN;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 560);
  glow.addColorStop(0, 'rgba(255, 252, 230, 1)');
  glow.addColorStop(0.2, 'rgba(255, 236, 170, 0.85)');
  glow.addColorStop(0.5, 'rgba(255, 220, 140, 0.3)');
  glow.addColorStop(1, 'rgba(255, 220, 140, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 600, 0, 1200, 600);
  // Rays, wide and faint, fanning down into the water.
  for (let k = -5; k <= 5; k++) {
    const spread = k * 0.13;
    const ray = new Path2D();
    ray.moveTo(sx + k * 20, sy);
    ray.lineTo(sx + Math.sin(spread - 0.04) * 900, sy + 900);
    ray.lineTo(sx + Math.sin(spread + 0.04) * 900, sy + 900);
    ray.closePath();
    const g = ctx.createLinearGradient(0, sy, 0, sy + 700);
    g.addColorStop(0, 'rgba(255, 245, 200, 0.22)');
    g.addColorStop(1, 'rgba(255, 245, 200, 0)');
    ctx.fillStyle = g;
    ctx.fill(ray);
  }
  ctx.restore();
  // The sun itself: a big warm gold blur, unmistakable even through the water.
  const disc = ctx.createRadialGradient(sx, 70, 0, sx, 70, 330);
  disc.addColorStop(0, 'rgba(255, 252, 232, 1)');
  disc.addColorStop(0.28, 'rgba(255, 232, 150, 0.95)');
  disc.addColorStop(0.6, 'rgba(255, 210, 110, 0.45)');
  disc.addColorStop(1, 'rgba(255, 210, 110, 0)');
  ctx.fillStyle = disc;
  ctx.fillRect(sx - 340, 0, 680, 420);
}

/** The underside of the surface: soft wavy bands of light. */
function drawSurfaceRipples(art: Art): void {
  const { fill: ctx, rand } = art;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 245, 0.55)';
  ctx.lineCap = 'round';
  for (let row = 0; row < 7; row++) {
    const y = 16 + row * 34 + rand() * 10;
    ctx.lineWidth = 5 - row * 0.5;
    ctx.globalAlpha = 0.7 - row * 0.08;
    for (let x = -40; x < art.width; x += 120 + rand() * 90) {
      const len = 50 + rand() * 90;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len / 2, y - 8 - rand() * 6, x + len, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Facilities' building: a big floating leaf, dark against the bright surface, its stem trailing. */
function drawLeafAbove(art: Art): void {
  const { fill: ctx, rand } = art;
  const [x, y] = LEAF;
  const stem = new Path2D();
  stem.moveTo(x - 300, y + 20);
  stem.quadraticCurveTo(x - 360, y + 120, x - 330, y + 230);
  ctx.save();
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#4f7a3e';
  ctx.stroke(stem);
  ctx.restore();
  art.outline(stem, 2.2);
  const leaf = new Path2D();
  leaf.moveTo(x - 320, y + 18);
  leaf.quadraticCurveTo(x - 60, y - 70, x + 340, y + 4);
  leaf.quadraticCurveTo(x - 40, y + 96, x - 320, y + 18);
  leaf.closePath();
  const g = ctx.createLinearGradient(0, y - 60, 0, y + 90);
  g.addColorStop(0, '#9fd27a');
  g.addColorStop(1, '#3f7a3a');
  art.solid(leaf, g, 3);
  const rib = new Path2D();
  rib.moveTo(x - 300, y + 18);
  rib.quadraticCurveTo(x, y + 6, x + 320, y + 4);
  for (let k = 0; k < 6; k++) {
    const bx = x - 220 + k * 90;
    rib.moveTo(bx, y + 12 - k);
    rib.lineTo(bx + 60, y - 22 + rand() * 6);
    rib.moveTo(bx, y + 12 - k);
    rib.lineTo(bx + 54, y + 40 - rand() * 6);
  }
  art.outline(rib, 1.6, '#2e5a2a');
}

/** Low sandy ridges at the back, with pale tufts of seagrass on top. */
function drawDunes(art: Art): void {
  const { rand } = art;
  const w = art.width;
  for (const [top, color] of [
    [400, '#dcc89a'],
    [455, '#d2bb8a'],
  ] as const) {
    const p = new Path2D();
    p.moveTo(-20, 560);
    for (let x = -20; x <= w + 20; x += 80) p.lineTo(x, top + Math.sin(x / 260) * 22 + rand() * 10);
    p.lineTo(w + 20, 560);
    p.closePath();
    // No outline: soft ridges, not ruled lines.
    art.solid(p, color, 0);
  }
}

/** Dancing net of light on the sand, from the ripples overhead (fill only). */
function drawCaustics(art: Art): void {
  const { fill: ctx, rand } = art;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.strokeStyle = 'rgba(255, 250, 220, 0.4)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 160; i++) {
    const x = rand() * art.width;
    const y = 470 + rand() * (art.height - 470);
    const r = 16 + rand() * 26;
    ctx.beginPath();
    for (let k = 0; k <= 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rand() * 0.4;
      const px = x + Math.cos(a) * r * (0.8 + rand() * 0.4);
      const py = y + Math.sin(a) * r * 0.45;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Reception: a flat-topped rock with a little sign. Barb is glued to the top of it. */
function drawReception(art: Art): void {
  const { fill: ctx, rand } = art;
  const [x, y] = RECEPTION;
  art.solid(ellipsePath(x + 30, y + 22, 170, 36), 'rgba(60, 50, 40, 0.3)', 0);
  const side = ctx.createLinearGradient(0, y - 80, 0, y + 20);
  side.addColorStop(0, '#d9a8ad');
  side.addColorStop(1, '#8a5f68');
  const desk = new Path2D();
  desk.moveTo(x - 150, y + 10);
  desk.lineTo(x - 140, y - 62);
  desk.quadraticCurveTo(x, y - 82, x + 140, y - 62);
  desk.lineTo(x + 150, y + 10);
  desk.quadraticCurveTo(x, y + 26, x - 150, y + 10);
  desk.closePath();
  art.solid(desk, side, 3);
  art.solid(lumpyPath(x, y - 66, 132, 20, rand, 12), '#ecc6c8', 2.4);
  sign(art, x + 4, y - 22, 'RECEPTION', 26);
}

/** Gary's sunbathing rock: low and flat, right in a sunbeam. */
function drawSunRock(art: Art): void {
  const { fill: ctx, rand } = art;
  const [x, y] = SUN_ROCK;
  art.solid(ellipsePath(x + 30, y + 20, 160, 34), 'rgba(60, 50, 40, 0.3)', 0);
  const side = ctx.createLinearGradient(0, y - 40, 0, y + 20);
  side.addColorStop(0, '#8fa4ae');
  side.addColorStop(1, '#4e626c');
  art.solid(lumpyPath(x, y - 6, 140, 38, rand, 14), side, 3);
  art.solid(lumpyPath(x - 6, y - 30, 112, 22, rand, 12), '#b4c6cc', 2.4);
}

/** The leaf shuttle stop: a post with a sign and a timetable. */
function drawShuttleSign(art: Art): void {
  const [x, y] = SHUTTLE_SIGN;
  const post = new Path2D();
  post.rect(x - 7, y - 190, 14, 190);
  art.solid(post, '#a77d55', 2.4);
  const board = new Path2D();
  board.roundRect(x - 110, y - 250, 220, 96, 14);
  art.solid(board, '#f4ead2', 3);
  sign(art, x, y - 220, 'LEAF SHUTTLE', 30);
  sign(art, x, y - 182, 'every 2 hrs (ish)', 20);
}

/** Big wavy sheets of sea lettuce in the shallows: bright green, very parasol-shaped. */
function drawSeaLettuce(art: Art): void {
  const { rand } = art;
  const [x, y] = SHALLOWS;
  for (let k = 0; k < 5; k++) {
    const bx = x - 120 + k * 60 + (rand() - 0.5) * 20;
    const by = y - 20 + (rand() - 0.5) * 16;
    const hgt = 90 + rand() * 60;
    const p = new Path2D();
    p.moveTo(bx - 10, by);
    p.bezierCurveTo(bx - 70, by - hgt * 0.5, bx - 30, by - hgt, bx + 4, by - hgt);
    p.bezierCurveTo(bx + 50, by - hgt * 0.9, bx + 60, by - hgt * 0.4, bx + 12, by);
    p.closePath();
    art.solid(p, k % 2 ? '#8fd46a' : '#a8e27e', 2.4);
  }
}

/** A sea anemone: a squat pink column with a crown of fat little tentacles. */
function drawAnemone(art: Art, x: number, y: number): void {
  const { rand } = art;
  const body = new Path2D();
  body.moveTo(x - 26, y);
  body.lineTo(x - 22, y - 40);
  body.lineTo(x + 22, y - 40);
  body.lineTo(x + 26, y);
  body.closePath();
  art.solid(body, '#e58fa6', 2.4);
  for (let k = 0; k < 9; k++) {
    const a = Math.PI + (k / 8) * Math.PI;
    const tx = x + Math.cos(a) * 30;
    const ty = y - 46 + Math.sin(a) * 26;
    art.solid(ellipsePath(tx, ty, 7, 14 + rand() * 6, a + Math.PI / 2), '#f4b8c6', 1.6);
  }
}

/** Hand-lettered words on a sign, in graphite. */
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
