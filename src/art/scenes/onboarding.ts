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
 * Scene 2, "Onboarding": out of the dark vent into a warmer basin, where Life, Inc. hires
 * the blob on the spot. A long sandy path runs left to right past two mineral hot pools
 * (one fizzing, one still), with a branch up to a crack in the back wall (the way to the
 * microscope ledge) and Gary's rock by a seep near the exit. Stromatolite mounds and
 * green microbial mats are the first signs that other life is around.
 */

export const ONBOARDING_SIZE = { width: 3800, height: 1080 } as const;

const MAIN_LANE = lane(
  [
    [0, 810],
    [480, 755],
    [960, 860],
    [1480, 745],
    [1980, 835],
    [2450, 755],
    [2950, 845],
    [3400, 750],
    [3800, 730],
  ],
  105,
);

/** The crack in the back wall, where the branch ends. */
export const CRACK: Vec = [2060, 470];

/** The short branch up to the crack. */
const CRACK_LANE = lane(
  [
    [1830, 800],
    [1990, 720],
    [1960, 610],
    [2040, 530],
    [CRACK[0], CRACK[1] + 10],
  ],
  72,
);

export const ONBOARDING_LANES: readonly Lane[] = [MAIN_LANE, CRACK_LANE];

/** Where the blob walks in from the left edge, and where he stops. */
export const ONBOARDING_ENTRY: { from: Vec; to: Vec } = { from: [-40, 800], to: [240, 790] };

export interface Pool {
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** The fizzing one wobbles any reflection; the still one is good for an ID photo. */
  bubbly: boolean;
}

export const POOLS: readonly Pool[] = [
  { x: 1010, y: 600, rx: 175, ry: 62, bubbly: true },
  { x: 1620, y: 990, rx: 205, ry: 68, bubbly: false },
];

/** Gary's rock, on the near side of the path (below the road). */
export const GARY_ROCK: Vec = [2820, 945];
/** The seep, the dripping rock, on the far side of the path. */
export const SEEP: Vec = [3190, 650];

/** The seep's tiers, bottom to top: centre height and half-width. */
function seepTiers(): [number, number][] {
  const [, y] = SEEP;
  return [
    [y - 14, 96],
    [y - 62, 88],
    [y - 110, 74],
    [y - 154, 60],
    [y - 192, 46],
  ];
}

/**
 * Where the seep's water runs: from the spring in its top, over the lip of every tier,
 * down to the pool. A smooth line of points (painting pixels), and the lips it spills
 * over (for little splashes). The stream itself is animated by the scene's script.
 */
export function seepStream(): { line: [number, number][]; lips: [number, number][] } {
  const [x] = SEEP;
  const tiers = seepTiers();
  const [topY, topW] = tiers[tiers.length - 1] ?? [SEEP[1] - 192, 46];
  const knots: [number, number][] = [[x + 2, topY - topW * 0.14]];
  for (let k = tiers.length - 1; k >= 0; k--) {
    const [ty, tw] = tiers[k] ?? [SEEP[1], 50];
    knots.push([x + 2 + (k % 2 ? 5 : -4), ty + tw * 0.46]);
  }
  const line: [number, number][] = [knots[0] ?? [x, topY]];
  for (let k = 1; k < knots.length; k++) {
    const [px, py] = knots[k - 1] ?? [x, topY];
    const [sx, sy] = knots[k] ?? [x, topY];
    const [cx, cy] = [px + (sx - px) * 0.2 + 6, (py + sy) / 2];
    for (let i = 1; i <= 10; i++) {
      const t = i / 10;
      const u = 1 - t;
      line.push([
        u * u * px + 2 * u * t * cx + t * t * sx,
        u * u * py + 2 * u * t * cy + t * t * sy,
      ]);
    }
  }
  return { line, lips: knots.slice(1, -1) };
}

const ROCKS: readonly RockPalette[] = [
  ['#8a6e78', '#5a4450', '#2a1c26'],
  ['#6f7c80', '#46525a', '#1f262c'],
  ['#93785f', '#5e4a3c', '#2a2018'],
  ['#7a6a8a', '#4a405c', '#221c30'],
];

/** How far a point is from the sand's edge (negative on it). */
const offPath = (x: number, y: number): number => distanceOutsideLanes(ONBOARDING_LANES, x, y);

/** How far a point is outside every pool's rim (negative inside one). */
function offPools(x: number, y: number, margin = 0): number {
  let best = Infinity;
  for (const p of POOLS) {
    const d = Math.hypot((x - p.x) / (p.rx + margin), (y - p.y) / (p.ry + margin * 0.5)) - 1;
    best = Math.min(best, d);
  }
  return best;
}

/** A spot is free for scenery if it's clear of the sand, the pools and the key props. */
function isOpen(x: number, y: number, clearance: number): boolean {
  if (offPath(x, y) < clearance) return false;
  if (offPools(x, y, 60 + clearance) < 0) return false;
  if (Math.hypot(x - GARY_ROCK[0], y - GARY_ROCK[1]) < 200) return false;
  if (Math.hypot(x - SEEP[0], y - SEEP[1]) < 175) return false;
  return true;
}

export function drawOnboardingLayout(): Layout {
  const art = createArt(ONBOARDING_SIZE, 41);
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = ONBOARDING_SIZE;

  // A warmer basin floor than the vent, still dark up in the water.
  const floor = ctx.createLinearGradient(0, 0, 0, h);
  floor.addColorStop(0, '#0d0b16');
  floor.addColorStop(0.22, '#241f2e');
  floor.addColorStop(1, '#3b2f36');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, w, h);

  drawSediment(art, ['#4a3a3e', '#3b3444', '#52403c', '#2e2a38', '#44403f', '#4b3a46'], 300);
  drawMats(art);
  drawFloorPatches(art, 47, 80);
  drawCracks(art, 26, '#1d1620', 420);
  drawLanes(art, ONBOARDING_LANES, {
    bands: ['#5f4c52', '#7c6766', '#977f72', '#ab927c'],
    border: '#2b2129',
    ripple: 'rgba(74, 56, 58, 0.45)',
    ripples: 140,
  });
  drawPoolGlow(ctx);
  drawBackWall(art);

  // The seep's pool is flat on the floor (walked over, never standing over anyone).
  drawSeepPool(art);
  const things: { y: number; draw: () => void }[] = [
    ...POOLS.map((p) => ({ y: p.y - p.ry, draw: () => drawPool(art, p) })),
    { y: GARY_ROCK[1] + 20, draw: () => drawGaryRock(art) },
    // Sorted by the middle of its base, not the front edge: the path rises past its
    // right side, and anyone there is beside it, not behind it.
    { y: SEEP[1], draw: () => drawSeep(art) },
  ];
  // Stromatolites: big layered mounds, the pillars he walks behind.
  for (const [x, y, r] of [
    [430, 610, 70],
    [1330, 600, 62],
    [2330, 600, 78],
    [2520, 1010, 62],
    [3420, 590, 72],
    [760, 1010, 58],
  ] as const) {
    things.push({ y: y + r * 0.2, draw: () => drawStromatolite(art, x, y, r) });
  }
  for (let i = 0; i < 30; i++) {
    const x = rand() * w;
    const y = 450 + rand() * (h - 450);
    const r = 30 + rand() * 90;
    if (!isOpen(x, y, 70 + r * 0.4)) continue;
    things.push({ y, draw: () => drawRock(art, x, y, r, ROCKS) });
  }
  for (let i = 0; i < 14; i++) {
    const x = rand() * w;
    const y = 470 + rand() * (h - 470);
    if (!isOpen(x, y, 40)) continue;
    things.push({ y, draw: () => drawCrystals(art, x, y) });
  }
  for (let i = 0; i < 50; i++) {
    const x = rand() * w;
    const y = 440 + rand() * (h - 440);
    if (!isOpen(x, y, 20)) continue;
    things.push({ y, draw: () => drawNubs(art, x, y, ['#5e4c5a', '#c9b08c']) });
  }
  // The busy little stuff everywhere in between.
  things.push(
    ...clutter(art, {
      seed: 202,
      count: 60,
      area: { x0: 0, x1: w, y0: 480, y1: h - 30 },
      avoid: (x, y) => !isOpen(x, y, 25) || Math.hypot(x - CRACK[0], y - CRACK[1]) < 160,
      warmth: 0.5,
    }),
  );
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawLaneEdgeStones(art, ONBOARDING_LANES, '#5c4a58');
  drawForeground(
    art,
    [
      [80, 1110, 230],
      [1150, 1170, 150],
      [2250, 1160, 170],
      [3650, 1110, 260],
      [3330, 1160, 170],
    ],
    '#140f1a',
  );
  drawVignette(art, 0.5, 0.6, 0.5);
  return art.layout;
}

/** Green-teal microbial mats: soft fuzzy patches of the first other life (fill only). */
function drawMats(art: Art): void {
  const { fill: ctx, rand } = art;
  for (let i = 0; i < 26; i++) {
    const x = rand() * art.width;
    const y = 470 + rand() * (art.height - 470);
    const r = 60 + rand() * 120;
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = rand() > 0.5 ? '#3f5a4c' : '#4d5f46';
    ctx.fill(lumpyPath(x, y, r, r * 0.42, rand, 14));
    // Fine fuzz dots around the edge.
    ctx.fillStyle = '#7a9a6a';
    for (let k = 0; k < 18; k++) {
      const a = rand() * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.38, 2 + rand() * 3, 0, 7);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** Warm light pooling above each hot pool, teal near the water. */
function drawPoolGlow(ctx: CanvasRenderingContext2D): void {
  ctx.globalCompositeOperation = 'screen';
  for (const p of POOLS) {
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.rx * 2.6);
    glow.addColorStop(0, 'rgba(255, 190, 120, 0.4)');
    glow.addColorStop(0.35, 'rgba(120, 190, 180, 0.16)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx * 2.6, p.rx * 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

/**
 * The back wall: a long cliff of layered rock across the top, its foot ragged, with a
 * dark crack opening where the branch path ends.
 */
function drawBackWall(art: Art): void {
  const { fill: ctx, rand } = art;
  const w = art.width;
  // The cliff face, in a few stacked bands.
  const bands: [number, string][] = [
    [460, '#2c2433'],
    [380, '#3a2f3e'],
    [300, '#463848'],
    [215, '#3a2f40'],
  ];
  for (const [foot, color] of bands) {
    const p = new Path2D();
    p.moveTo(-20, -20);
    p.lineTo(w + 20, -20);
    for (let x = w + 20; x >= -20; x -= 60) p.lineTo(x, foot + (rand() - 0.5) * 40);
    p.closePath();
    const g = ctx.createLinearGradient(0, foot - 220, 0, foot);
    g.addColorStop(0, '#16111d');
    g.addColorStop(1, color);
    art.solid(p, g, foot === 460 ? 3 : 2);
  }
  // Boulders tumbled along the foot of the wall.
  for (let x = 40; x < w; x += 140 + rand() * 120) {
    if (Math.abs(x - CRACK[0]) < 140) continue;
    drawRock(art, x, 470 + rand() * 25, 40 + rand() * 50, ROCKS);
  }
  // The crack: a jagged split running up the cliff face, opening into a low dark cave
  // mouth at its foot where the branch path ends, with a faint cool light deep inside.
  const [cx, cy] = CRACK;
  const crack = new Path2D();
  crack.moveTo(cx - 78, cy + 22);
  crack.quadraticCurveTo(cx - 74, cy - 70, cx - 34, cy - 110);
  crack.lineTo(cx - 40, cy - 150);
  crack.lineTo(cx - 14, cy - 196);
  crack.lineTo(cx - 22, cy - 236);
  crack.lineTo(cx - 2, cy - 280);
  crack.lineTo(cx + 8, cy - 236);
  crack.lineTo(cx + 2, cy - 196);
  crack.lineTo(cx + 26, cy - 150);
  crack.lineTo(cx + 22, cy - 112);
  crack.quadraticCurveTo(cx + 74, cy - 70, cx + 80, cy + 22);
  crack.closePath();
  const inside = ctx.createLinearGradient(0, cy - 280, 0, cy + 22);
  inside.addColorStop(0, '#05030a');
  inside.addColorStop(0.6, '#0d0814');
  inside.addColorStop(1, '#1e1828');
  art.solid(crack, inside, 3.4);
  ctx.fillStyle = 'rgba(150, 190, 220, 0.2)';
  ctx.fill(ellipsePath(cx, cy - 40, 30, 46));
  // Chipped rock lips around the cave mouth.
  for (const side of [-1, 1]) {
    drawRock(art, cx + side * 96, cy + 18, 34, ROCKS);
  }
}

/**
 * A hot spring pool: a cream-and-ochre mineral crust rim (travertine), steaming water
 * with a warm centre, and for the fizzing one, bubbles all over its surface.
 */
function drawPool(art: Art, p: Pool): void {
  const { fill: ctx, rand } = art;
  art.solid(lumpyPath(p.x, p.y + 8, p.rx + 46, p.ry + 26, rand, 16), '#b59a78', 3);
  art.solid(lumpyPath(p.x, p.y + 4, p.rx + 22, p.ry + 12, rand, 18), '#d3bd94', 2);
  const water = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.rx);
  water.addColorStop(0, p.bubbly ? '#bfe3c9' : '#d6efe6');
  water.addColorStop(0.45, '#6fb3b0');
  water.addColorStop(1, '#2f6a78');
  art.solid(ellipsePath(p.x, p.y, p.rx, p.ry), water, 2.6);
  // Shine on the water.
  ctx.fillStyle = 'rgba(255, 255, 240, 0.35)';
  ctx.fill(ellipsePath(p.x - p.rx * 0.35, p.y - p.ry * 0.35, p.rx * 0.28, p.ry * 0.14, -0.1));
  if (p.bubbly) {
    for (let k = 0; k < 16; k++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * 0.85;
      const r = 5 + rand() * 9;
      art.solid(
        ellipsePath(p.x + Math.cos(a) * p.rx * d, p.y + Math.sin(a) * p.ry * d, r, r * 0.8),
        'rgba(230, 250, 240, 0.55)',
        1.4,
      );
    }
  }
  // Little crust nubs on the rim's near edge.
  for (let k = 0; k < 7; k++) {
    const a = 0.3 + rand() * (Math.PI - 0.6);
    const r = 8 + rand() * 9;
    art.solid(
      ellipsePath(p.x + Math.cos(a) * (p.rx + 40), p.y + Math.sin(a) * (p.ry + 22), r, r * 0.6),
      '#c9ae84',
      1.6,
    );
  }
}

/**
 * Stromatolites: rounded mounds built up in layers by microbe colonies. Drawn as a few
 * stacked domes, each with a band of lighter growth lines.
 */
function drawStromatolite(art: Art, x: number, y: number, r: number): void {
  const { fill: ctx, rand } = art;
  art.solid(ellipsePath(x + r * 0.3, y + r * 0.25, r * 1.3, r * 0.4), 'rgba(10, 6, 18, 0.45)', 0);
  const tiers = 3 + Math.floor(rand() * 2);
  for (let k = 0; k < tiers; k++) {
    const t = k / tiers;
    const tw = r * (1.05 - t * 0.45);
    const ty = y - t * r * 1.5;
    const g = ctx.createLinearGradient(x - tw, 0, x + tw, 0);
    g.addColorStop(0, '#b39a7c');
    g.addColorStop(0.45, '#8a735e');
    g.addColorStop(1, '#3d2f2c');
    art.solid(lumpyPath(x, ty, tw, tw * 0.55, rand, 11), g, 2.6);
    // Growth layers.
    art.outline(arcPath(x, ty + tw * 0.08, tw * 0.8, tw * 0.32), 1.6, '#4e3d36');
    art.outline(arcPath(x, ty + tw * 0.2, tw * 0.6, tw * 0.22), 1.4, '#4e3d36');
  }
  // A green cap of living mat on top.
  const top = y - ((tiers - 1) / tiers) * r * 1.5;
  const tw = r * (1.05 - ((tiers - 1) / tiers) * 0.45);
  art.solid(lumpyPath(x, top - tw * 0.18, tw * 0.75, tw * 0.3, rand, 10), '#5f7c56', 2);
}

/** The lower half of an ellipse, for growth lines. */
function arcPath(x: number, y: number, rx: number, ry: number): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, 0, 0.15, Math.PI - 0.15);
  return p;
}

/** Little clusters of amber mineral crystals. */
function drawCrystals(art: Art, x: number, y: number): void {
  const { rand } = art;
  const n = 3 + Math.floor(rand() * 4);
  for (let k = 0; k < n; k++) {
    const bx = x + (rand() - 0.5) * 50;
    const by = y + (rand() - 0.5) * 14;
    const hgt = 22 + rand() * 40;
    const wd = 7 + rand() * 6;
    const lean = (rand() - 0.5) * 18;
    const p = new Path2D();
    p.moveTo(bx - wd, by);
    p.lineTo(bx - wd * 0.8 + lean, by - hgt * 0.8);
    p.lineTo(bx + lean, by - hgt);
    p.lineTo(bx + wd * 0.8 + lean, by - hgt * 0.8);
    p.lineTo(bx + wd, by);
    p.closePath();
    art.solid(p, rand() > 0.4 ? '#e0a45a' : '#f0cf8a', 1.6);
  }
}

/** Gary's rock: a broad, flat-topped boulder, a good place for a nap. */
function drawGaryRock(art: Art): void {
  const { fill: ctx, rand } = art;
  const [x, y] = GARY_ROCK;
  art.solid(ellipsePath(x + 30, y + 26, 150, 40), 'rgba(10, 6, 18, 0.5)', 0);
  const side = ctx.createLinearGradient(0, y - 40, 0, y + 30);
  side.addColorStop(0, '#7b6a62');
  side.addColorStop(1, '#3a2e30');
  art.solid(lumpyPath(x, y, 130, 46, rand, 14), side, 3);
  art.solid(lumpyPath(x - 6, y - 26, 104, 28, rand, 12), '#9c8a7a', 2.4);
}

/**
 * The seep: a tall spire of rock with a thin trickle of water running down it, dripping
 * into a little puddle at its foot (the drip that revives Gary).
 */
/** The pool the seep stands in: a ring of dark wet sand, clear teal water, a few pebbles. */
function drawSeepPool(art: Art): void {
  // Its own random numbers, so drawing it early doesn't reshuffle the rest of the scene.
  let seed = 4021;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const [x, y] = SEEP;
  art.solid(lumpyPath(x - 6, y + 16, 150, 40, rand, 16), '#3e3640', 0);
  art.solid(lumpyPath(x - 8, y + 14, 132, 33, rand, 16), '#5aa6a4', 2.4);
  art.solid(lumpyPath(x - 22, y + 18, 96, 20, rand, 14), '#78c2bc', 0);
  for (const [dx, dy, r] of [
    [-118, 22, 10],
    [96, 30, 8],
    [-70, 40, 7],
    [120, 6, 9],
  ] as const)
    art.solid(lumpyPath(x + dx, y + dy, r * 1.3, r, rand, 7), '#8a7f88', 1.6);
}

/**
 * The seep: a tall stromatolite, stacked in tiers like the mounds around it, with a
 * spring in its mossy top. The water spills over the lip of every tier on its way down
 * into the pool, and moss hangs off the ledges where it's always wet.
 */
function drawSeep(art: Art): void {
  const { fill: ctx, rand } = art;
  const [x, y] = SEEP;
  const tiers = seepTiers();
  for (const [ty, tw] of tiers) {
    const g = ctx.createLinearGradient(x - tw, 0, x + tw, 0);
    g.addColorStop(0, '#bda283');
    g.addColorStop(0.45, '#8f7762');
    g.addColorStop(1, '#3d2f2c');
    art.solid(lumpyPath(x, ty, tw, tw * 0.5, rand, 11), g, 2.6);
    // Growth layers.
    art.outline(arcPath(x, ty + tw * 0.06, tw * 0.8, tw * 0.3), 1.6, '#4e3d36');
    art.outline(arcPath(x, ty + tw * 0.18, tw * 0.58, tw * 0.2), 1.4, '#4e3d36');
  }

  // The mossy top, with the spring welling up in the middle of it.
  const [topY, topW] = tiers[tiers.length - 1] ?? [y - 192, 46];
  const MOSS = '#6faa5c';
  const MOSS_DARK = '#4d8642';
  const MOSS_LIT = '#9fd07c';
  art.solid(lumpyPath(x, topY - topW * 0.22, topW * 0.95, topW * 0.4, rand, 11), MOSS, 2.2);
  art.solid(ellipsePath(x + 2, topY - topW * 0.24, topW * 0.42, topW * 0.15), '#5aa6a4', 1.8);
  art.solid(ellipsePath(x - 4, topY - topW * 0.28, topW * 0.18, topW * 0.05), '#bfe8e6', 0);

  // Moss on each ledge, draping over the lip in little hanging tufts.
  for (const [ty, tw] of tiers.slice(0, -1)) {
    for (const side of [-1, 1]) {
      if (rand() < 0.25) continue;
      const cx = x + side * tw * (0.45 + rand() * 0.2);
      const cy = ty - tw * 0.32;
      art.solid(lumpyPath(cx, cy, tw * 0.28, tw * 0.13, rand, 9), MOSS_DARK, 1.8);
      art.solid(lumpyPath(cx - tw * 0.04, cy - tw * 0.03, tw * 0.18, tw * 0.07, rand, 8), MOSS, 0);
      for (let k = 0; k < 3; k++) {
        const hx = cx + (k - 1) * tw * 0.12;
        const tuft = new Path2D();
        tuft.moveTo(hx - 4, cy + tw * 0.08);
        tuft.quadraticCurveTo(hx, cy + tw * 0.2 + rand() * 8, hx + 4, cy + tw * 0.08);
        tuft.closePath();
        art.solid(tuft, MOSS_DARK, 1.2);
      }
      art.solid(ellipsePath(cx + tw * 0.06, cy - tw * 0.05, 3, 2.4), MOSS_LIT, 0);
    }
  }
  // Two sprouts on top.
  for (const dx of [-18, 14]) {
    const stem = new Path2D();
    stem.moveTo(x + dx, topY - topW * 0.4);
    stem.quadraticCurveTo(x + dx + 4, topY - topW * 0.4 - 12, x + dx + 2, topY - topW * 0.4 - 22);
    art.outline(stem, 2, '#3e6a38');
    art.solid(ellipsePath(x + dx + 2, topY - topW * 0.4 - 24, 4.5, 3.2), MOSS_LIT, 1.2);
  }
  // The water running down it is animated (see seepStream).
}
