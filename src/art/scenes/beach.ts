import { seeded } from '../rng';
import {
  createArt,
  GRAPHITE,
  drawForeground,
  drawLaneEdgeStones,
  drawLanes,
  drawRock,
  drawVignette,
  ellipsePath,
  lumpyPath,
  type Art,
  type Layout,
  type RockPalette,
  signText,
} from './kit';
import { distanceOutsideLanes, lane, type Lane, type Vec } from './paths';

/**
 * Scene 7, "The Corner Office" (Act 4, Thursday): the very top. The shallows run up out of
 * the water onto a beach, and for the first time there is SKY: bright blue, puffy clouds,
 * and the sun stuck behind one big cloud bank on the right (it comes out on Friday). Left: Gary's rock and the wrack line (lost mail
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

/** A rock pool down at the front, on the dry beach. Trilo lives in it. */
export const TIDE_POOL: Vec = [3520, 995];
export const TIDE_POOL_R: Vec = [130, 44];
const POOL_LANE = lane(
  [
    [3240, 835],
    [3260, 920],
    [3300, 985],
    [TIDE_POOL[0] - 170, TIDE_POOL[1] + 4],
  ],
  64,
);

/** The first plants on land, up on the dune; footprints lead up to them from the sea. */
export const PLANTS_SPOT: Vec = [3440, 590];
const DUNE_LANE = lane(
  [
    [3330, 830],
    [3350, 730],
    [3380, 660],
    [PLANTS_SPOT[0] - 110, PLANTS_SPOT[1] + 50],
  ],
  64,
);
/** The trackway: little footprints out of the water, up the dune. */
export const TRACKS: readonly Vec[] = [
  [3110, 640],
  [3142, 622],
  [3174, 606],
  [3206, 590],
  [3238, 576],
  [3270, 562],
];

/** Sea lilies in the shallows behind the sandbar. */
export const LILIES: Vec = [1010, 650];
/** An empty sea-scorpion shell on the sand. */
export const MOULT: Vec = [3990, 1010];

export const BEACH_LANES: readonly Lane[] = [MAIN_LANE, WRACK_LANE, HR_LANE, POOL_LANE, DUNE_LANE];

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
  ['#f0c49a', '#c88a5e', '#6a3e2c'],
  ['#a8d0d4', '#6a9ca8', '#2e4e5c'],
];

/** The palette: sky blue, sea teal, warm gold sand, and coral as the one accent. */
const SEA_DEEP = '#1f8fb0';
const SEA_MID = '#38b8c4';
const SEA_SHALLOW = '#8ee0d4';
const SAND_DRY = '#f6dc9c';
const CORAL = '#ff8a6a';
const HORIZON = 360;

const offPath = (x: number, y: number): number => distanceOutsideLanes(BEACH_LANES, x, y);

function isOpen(x: number, y: number, clearance: number): boolean {
  if (offPath(x, y) < clearance) return false;
  for (const [kx, ky, r] of [
    [...GARY_ROCK, 200],
    [...WRACK, 200],
    [...BEACH_CLOCK, 130],
    [...HR_DESK, 280],
    [...TIK_SPOT, 160],
    [...STROMATOLITE, 300],
    [...SUNRISE_SPOT, 160],
    [...TIDE_POOL, 200],
    [...PLANTS_SPOT, 170],
    [...LILIES, 150],
    [...MOULT, 140],
  ] as const) {
    if (Math.hypot(x - kx, y - ky) < r) return false;
  }
  return true;
}

/** Where the sea ends and the dry beach starts (a curve from the horizon down to the front). */
function shoreline(): Path2D {
  const p = new Path2D();
  p.moveTo(WATERLINE + 300, HORIZON);
  p.quadraticCurveTo(WATERLINE + 120, 600, WATERLINE, BEACH_SIZE.height + 20);
  return p;
}

export function drawBeachLayout(): Layout {
  const art = createArt(BEACH_SIZE, 97);
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = BEACH_SIZE;

  drawSky(art);

  // The sea: deep blue-teal at the horizon, brightening to clear turquoise over the
  // sand in the shallows.
  const sea = new Path2D();
  sea.moveTo(-20, HORIZON);
  sea.lineTo(WATERLINE + 300, HORIZON);
  sea.quadraticCurveTo(WATERLINE + 120, 600, WATERLINE, h + 20);
  sea.lineTo(-20, h + 20);
  sea.closePath();
  const sg = ctx.createLinearGradient(0, HORIZON, 0, h);
  sg.addColorStop(0, SEA_DEEP);
  sg.addColorStop(0.3, SEA_MID);
  sg.addColorStop(0.75, SEA_SHALLOW);
  sg.addColorStop(1, '#c4ecd8');
  art.solid(sea, sg, 0);
  ctx.save();
  ctx.clip(sea);
  // Sunlight on the shallows: a soft net of brighter lines (caustics) over the sand.
  ctx.strokeStyle = 'rgba(255, 255, 240, 0.28)';
  ctx.lineWidth = 3;
  for (let row = 0; row < 14; row++) {
    const y0 = 600 + row * 34;
    ctx.beginPath();
    for (let x = -20; x <= WATERLINE + 200; x += 40) {
      const y = y0 + Math.sin(x / 47 + row * 1.7) * 9 + Math.sin(x / 19 + row) * 4;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Wavelets: little curls of dark and light out on the open water.
  for (let i = 0; i < 90; i++) {
    const x = rand() * (WATERLINE + 200);
    const t = rand();
    const y = HORIZON + 14 + t * t * 260;
    const len = 18 + t * 46;
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(255, 255, 255, 0.55)' : 'rgba(20, 90, 120, 0.35)';
    ctx.lineWidth = 1.5 + t * 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 4 - t * 4, x + len, y);
    ctx.stroke();
  }
  // Glints, where the sun behind the cloud catches the swell.
  ctx.fillStyle = 'rgba(255, 252, 230, 0.85)';
  for (let i = 0; i < 26; i++) {
    const x = 2000 + rand() * 1300;
    const y = HORIZON + 8 + rand() * 120;
    ctx.fill(ellipsePath(x, y, 6 + rand() * 12, 1.6));
  }
  ctx.restore();

  // The dry beach on the right, golden, running up to dunes at the horizon.
  const land = new Path2D();
  land.moveTo(WATERLINE + 300, HORIZON);
  for (let x = WATERLINE + 300; x <= w + 20; x += 40)
    land.lineTo(x, HORIZON - 4 - Math.sin((x - WATERLINE) / 260) * 26 - Math.sin(x / 90) * 4);
  land.lineTo(w + 20, h + 20);
  land.lineTo(WATERLINE, h + 20);
  land.quadraticCurveTo(WATERLINE + 120, 600, WATERLINE + 300, HORIZON);
  land.closePath();
  const lg = ctx.createLinearGradient(0, HORIZON - 30, 0, h);
  lg.addColorStop(0, '#f0c890');
  lg.addColorStop(0.25, SAND_DRY);
  lg.addColorStop(1, '#fbe9be');
  art.solid(land, lg, 0);
  // Wind ripples in the dry sand.
  ctx.save();
  ctx.clip(land);
  ctx.strokeStyle = 'rgba(190, 140, 80, 0.3)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 70; i++) {
    const x = WATERLINE + rand() * (w - WATERLINE);
    const y = HORIZON + 30 + rand() * (h - HORIZON);
    const len = 30 + rand() * 50;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 6, x + len, y);
    ctx.stroke();
  }
  ctx.restore();
  // The wet sand along the water's edge, darker, then the surf: a frill of white foam.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(200, 150, 90, 0.45)';
  ctx.lineWidth = 70;
  ctx.translate(30, 0);
  ctx.stroke(shoreline());
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 18;
  ctx.stroke(shoreline());
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 6;
  ctx.translate(-36, 0);
  ctx.stroke(shoreline());
  ctx.restore();
  art.outline(shoreline(), 2, '#5a9cb0');

  // The horizon line, crisp.
  const surface = new Path2D();
  surface.moveTo(-20, HORIZON + 1);
  surface.lineTo(WATERLINE + 300, HORIZON + 1);
  art.outline(surface, 2, '#2a6a8a');

  // Foam round the sandbars where they cross the water.
  ctx.save();
  ctx.clip(sea);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const l of BEACH_LANES) {
    const path = new Path2D();
    l.points.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = l.halfWidth * 2 + 40;
    ctx.stroke(path);
    ctx.strokeStyle = 'rgba(200, 160, 100, 0.5)';
    ctx.lineWidth = l.halfWidth * 2 + 18;
    ctx.stroke(path);
  }
  ctx.restore();

  drawLanes(art, BEACH_LANES, {
    bands: ['#e8bc7c', '#f0cc8e', '#f6daa4', '#fce8c0'],
    border: '#b8864e',
    ripple: 'rgba(180, 120, 60, 0.28)',
    ripples: 110,
  });

  const things: { y: number; draw: () => void }[] = [
    { y: GARY_ROCK[1] + 10, draw: () => drawGaryRock(art) },
    {
      y: WRACK[1] - 20,
      draw: () => {
        // Drawn a size up, round its middle, so the heap reads from the path.
        const all = [art.fill, art.line, art.region];
        for (const c of all) {
          c.save();
          c.translate(WRACK[0], WRACK[1]);
          c.scale(1.35, 1.35);
          c.translate(-WRACK[0], -WRACK[1]);
        }
        drawWrack(art);
        for (const c of all) c.restore();
      },
    },
    { y: HR_DESK[1] - 10, draw: () => drawHrDesk(art) },
    { y: STROMATOLITE[1] + 20, draw: () => drawStromatolite(art) },
    { y: 700, draw: () => drawEndSign(art) },
    { y: TIDE_POOL[1] - TIDE_POOL_R[1], draw: () => drawTidePool(art) },
  ];
  drawTracks(art);
  // A few small stromatolites keeping the big one company.
  for (const [x, y, s] of [[4420, 560, 0.34]] as const)
    things.push({ y, draw: () => drawMound(art, x, y, s) });
  // Rocks in clusters, not sprinkled: one at the back left, one by the clock, one ashore.
  for (const [x, y, r] of [
    [180, 560, 46],
    [250, 600, 30],
    [1960, 520, 52],
    [2040, 560, 30],
    [1880, 590, 24],
    [4180, 1000, 54],
    [4260, 1040, 30],
  ] as const)
    things.push({ y, draw: () => drawRock(art, x, y, r, ROCKS) });
  // Shells (brachiopods, mostly) and pebbles along the dry sand.
  const bits = seeded(707);
  let placed = 0;
  for (let i = 0; i < 80 && placed < 22; i++) {
    const x = WATERLINE - 100 + bits() * (w - WATERLINE);
    const y = 560 + bits() * (h - 600);
    const kind = bits();
    if (!isOpen(x, y, 30)) continue;
    placed++;
    things.push({
      y,
      draw: () => (kind < 0.6 ? drawShell(art, x, y, bits) : drawPebbles(art, x, y, bits)),
    });
  }
  // Weed swaying in the shallows, in a few patches.
  for (const [cx, cy] of [
    [520, 560],
    [1100, 1010],
    [2600, 1040],
  ] as const)
    for (let k = 0; k < 5; k++) {
      const x = cx + (rand() - 0.5) * 160;
      const y = cy + (rand() - 0.5) * 40;
      if (!isOpen(x, y, 30)) continue;
      things.push({ y, draw: () => drawWeed(art, x, y) });
    }
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawLaneEdgeStones(art, BEACH_LANES, '#c89a68');
  drawForeground(
    art,
    [
      [60, 1130, 200],
      [2500, 1170, 140],
      [4540, 1130, 200],
    ],
    '#2a6a74',
  );
  drawVignette(art, 0.5, 0.4, 0.14);
  return art.layout;
}

/**
 * The sky, at last: bright blue overhead, warm at the horizon, big puffy clouds drifting
 * across, and on the right one great cloud bank parked right in front of the sun, its
 * edges lit gold and rays fanning out from behind.
 */
function drawSky(art: Art): void {
  const { fill: ctx, rand } = art;
  const { width: w } = BEACH_SIZE;
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#5aaee6');
  sky.addColorStop(0.55, '#9ad4f2');
  sky.addColorStop(1, '#ffe4c0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, HORIZON + 40);
  // The sun's glow, spilling out from behind the bank.
  const [sx, sy] = SUN_RISE;
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 700);
  glow.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  glow.addColorStop(0.4, 'rgba(255, 210, 150, 0.45)');
  glow.addColorStop(1, 'rgba(255, 210, 150, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 700, 0, 1400, HORIZON + 40);
  // Rays, fanning out from behind it.
  for (let k = 0; k < 9; k++) {
    const a = Math.PI * (0.62 + k * 0.1) + (rand() - 0.5) * 0.04;
    const spread = 0.035;
    const ray = new Path2D();
    ray.moveTo(sx, sy);
    ray.lineTo(sx + Math.cos(a - spread) * 1100, sy + Math.sin(a - spread) * 1100);
    ray.lineTo(sx + Math.cos(a + spread) * 1100, sy + Math.sin(a + spread) * 1100);
    ray.closePath();
    ctx.fillStyle = 'rgba(255, 246, 210, 0.22)';
    ctx.fill(ray);
  }

  // Far off: a headland and a little island, hazy blue-lilac.
  art.lineColor = '#6a8ab0';
  for (const [x0, x1, top] of [
    [380, 1500, 300],
    [1900, 2300, 336],
  ] as const) {
    const hill = new Path2D();
    hill.moveTo(x0, HORIZON + 2);
    hill.bezierCurveTo(x0 + (x1 - x0) * 0.2, top, x0 + (x1 - x0) * 0.55, top - 20, x1, HORIZON + 2);
    hill.closePath();
    art.solid(hill, '#a8b8dc', 1.6);
  }

  // Puffy clouds drifting across.
  for (const [x, y, s] of [
    [420, 120, 1.0],
    [1250, 70, 0.7],
    [1900, 180, 0.85],
    [2700, 100, 0.65],
  ] as const)
    drawCloud(art, x, y, s, false);
  // The big bank, right in front of the sun.
  drawCloud(art, sx - 40, sy - 20, 2.1, true);
  drawCloud(art, sx + 300, sy + 30, 1.3, true);
  art.lineColor = GRAPHITE;
}

/** One puffy cumulus: a heap of round puffs on a flat base, white on top, lilac below. */
function drawCloud(art: Art, x: number, y: number, s: number, sunlit: boolean): void {
  const puffs: [number, number, number][] = [
    [-150, 20, 70],
    [-80, -20, 90],
    [10, -50, 110],
    [100, -10, 90],
    [170, 25, 62],
  ];
  const body = new Path2D();
  for (const [dx, dy, r] of puffs)
    body.addPath(ellipsePath(x + dx * s, y + dy * s, r * s, r * s * 0.86));
  body.addPath(ellipsePath(x + 10 * s, y + 40 * s, 200 * s, 44 * s));
  const g = art.fill.createLinearGradient(0, y - 140 * s, 0, y + 80 * s);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, sunlit ? '#fffaf0' : '#ffffff');
  g.addColorStop(1, sunlit ? '#f4d8dc' : '#d8e2f4');
  // One outline round the whole heap: pencil it thick, then fill over the inside half
  // (filling erases the lines under it), so the puffs inside don't show their seams.
  art.outline(body, 4.4, sunlit ? '#d89a3a' : '#7a8ab8');
  art.solid(body, g, 0);
  if (!sunlit) return;
  // Lit from behind: warm gold where it's nearest the sun, fading off across the heap.
  const ctx = art.fill;
  const [sx, sy] = SUN_RISE;
  ctx.save();
  ctx.clip(body);
  const warm = ctx.createRadialGradient(sx, sy, 0, sx, sy, 260 * s);
  warm.addColorStop(0, 'rgba(255, 214, 110, 0.75)');
  warm.addColorStop(1, 'rgba(255, 214, 110, 0)');
  ctx.fillStyle = warm;
  ctx.fill(body);
  ctx.restore();
}

/** The rock pool: a rim of warm stones round clear turquoise water over pale sand. */
function drawTidePool(art: Art): void {
  const { rand } = art;
  const [x, y] = TIDE_POOL;
  const [rx, ry] = TIDE_POOL_R;
  art.solid(ellipsePath(x, y + 4, rx + 26, ry + 16), '#c8946a', 3);
  art.solid(lumpyPath(x - rx, y + 8, 30, 18, rand, 6), '#d8a47a', 2);
  art.solid(lumpyPath(x + rx - 6, y - 4, 26, 16, rand, 6), '#b8845a', 2);
  const water = art.fill.createRadialGradient(x - 20, y - 6, 4, x, y, rx);
  water.addColorStop(0, '#c8f4e4');
  water.addColorStop(1, '#4ec0c4');
  art.solid(ellipsePath(x, y, rx, ry), water, 2);
  // A pebble or two on the bottom, and a red weed.
  art.solid(ellipsePath(x + 60, y + 12, 14, 7), '#e8b890', 1.2);
  art.solid(ellipsePath(x - 80, y + 16, 10, 5), '#a8c8cc', 1.2);
  for (let k = 0; k < 3; k++) {
    const p = new Path2D();
    p.moveTo(x + 90 + k * 6, y + 20);
    p.quadraticCurveTo(x + 84 + k * 10, y, x + 96 + k * 8, y - 14);
    art.outline(p, 3, CORAL);
  }
}

/** Little four-toed footprints, in pairs, coming up out of the sea. */
function drawTracks(art: Art): void {
  const PRINT = 'rgba(150, 95, 45, 0.7)';
  for (const [k, [x, y]] of TRACKS.entries()) {
    const side = k % 2 ? 1 : -1;
    const fx = x + side * 6;
    const fy = y + side * 14;
    art.solid(ellipsePath(fx, fy, 15, 10, -0.5), PRINT, 0);
    for (let t = 0; t < 4; t++) {
      const a = -1.25 + t * 0.42;
      art.solid(ellipsePath(fx + Math.cos(a) * 21, fy + Math.sin(a) * 15, 4.5, 3.6), PRINT, 0);
    }
  }
}

/** A brachiopod shell: a little ribbed fan, cream or coral. */
function drawShell(art: Art, x: number, y: number, rand: () => number): void {
  const r = 9 + rand() * 7;
  const color = rand() > 0.6 ? CORAL : rand() > 0.5 ? '#fff4e0' : '#f6c8a8';
  const fan = new Path2D();
  fan.moveTo(x, y + r * 0.4);
  fan.arc(x, y + r * 0.4, r, Math.PI * 1.12, Math.PI * 1.88);
  fan.closePath();
  art.solid(fan, color, 1.6);
  const ribs = new Path2D();
  for (let k = 1; k < 4; k++) {
    const a = Math.PI * (1.12 + (0.76 * k) / 4);
    ribs.moveTo(x, y + r * 0.4);
    ribs.lineTo(x + Math.cos(a) * r * 0.9, y + r * 0.4 + Math.sin(a) * r * 0.9);
  }
  art.outline(ribs, 1, '#b07a5a');
}

function drawPebbles(art: Art, x: number, y: number, rand: () => number): void {
  for (let k = 0; k < 3; k++) {
    const r = 4 + rand() * 6;
    art.solid(
      ellipsePath(x + (rand() - 0.5) * 36, y + (rand() - 0.5) * 12, r, r * 0.7),
      rand() > 0.5 ? '#a8c8cc' : '#e8b890',
      1.2,
    );
  }
}

/** A tuft of green weed in the shallows. */
function drawWeed(art: Art, x: number, y: number): void {
  const { rand } = art;
  for (let k = 0; k < 4; k++) {
    const p = new Path2D();
    const lean = (rand() - 0.5) * 30;
    const tall = 30 + rand() * 30;
    const bx = x + k * 6 - 9;
    p.moveTo(bx, y);
    p.quadraticCurveTo(bx + lean, y - tall * 0.6, bx + lean * 0.4, y - tall);
    art.outline(p, 4, k % 2 ? '#3a9a6a' : '#5ab87a');
  }
}

/** A small stromatolite mound: a stack of stripy layers, a teal mat of life on top. */
function drawMound(art: Art, x: number, y: number, s: number): void {
  art.solid(ellipsePath(x + 20 * s, y + 10 * s, 200 * s, 34 * s), 'rgba(120, 80, 40, 0.25)', 0);
  const body = new Path2D();
  body.moveTo(x - 160 * s, y);
  body.quadraticCurveTo(x - 180 * s, y - 160 * s, x, y - 200 * s);
  body.quadraticCurveTo(x + 180 * s, y - 160 * s, x + 160 * s, y);
  body.quadraticCurveTo(x, y + 20 * s, x - 160 * s, y);
  body.closePath();
  const g = art.fill.createLinearGradient(0, y - 200 * s, 0, y);
  g.addColorStop(0, '#e8b47a');
  g.addColorStop(1, '#b8744a');
  art.solid(body, g, 2.4);
  for (let k = 1; k < 5; k++) {
    const ly = y - k * 36 * s;
    const half = 160 * s * Math.sqrt(1 - (k / 5.5) ** 2);
    const layer = new Path2D();
    layer.moveTo(x - half, ly);
    layer.quadraticCurveTo(x, ly - 12 * s, x + half, ly);
    art.outline(layer, 1.2, '#8a5a3a');
  }
  const mat = new Path2D();
  mat.moveTo(x - 110 * s, y - 150 * s);
  mat.quadraticCurveTo(x, y - 225 * s, x + 110 * s, y - 150 * s);
  mat.quadraticCurveTo(x, y - 178 * s, x - 110 * s, y - 150 * s);
  art.solid(mat, '#4ab8a0', 1.6);
}

/** Gary's rock: flat, slate-blue, at the back left. */
function drawGaryRock(art: Art): void {
  const { rand } = art;
  const [x, y] = GARY_ROCK;
  art.solid(ellipsePath(x + 30, y + 20, 160, 34), 'rgba(50, 50, 60, 0.3)', 0);
  art.solid(lumpyPath(x, y - 6, 140, 38, rand, 14), '#7aa8b4', 3);
  art.solid(lumpyPath(x - 6, y - 30, 112, 22, rand, 12), '#b4dce0', 2.4);
}

/** The wrack line: a driftwood log draped in kelp, lost mail tangled up in it, shells. */
function drawWrack(art: Art): void {
  const { rand } = art;
  const [x, y] = WRACK;
  art.solid(ellipsePath(x - 20, y + 14, 250, 30), 'rgba(90, 60, 30, 0.25)', 0);
  // Weed lying flat on the sand behind the log.
  for (const [dx, dy, len, color] of [
    [-230, 0, 150, '#7a8a3a'],
    [-120, -18, 170, '#b8883a'],
    [40, -14, 160, '#5a9a5a'],
    [120, 4, 130, '#c8685a'],
  ] as const)
    art.solid(ribbon(x + dx, y + dy, len, 12, rand), color, 2);
  // The driftwood log, bleached by the sun, a knot and a broken-off branch.
  const log = new Path2D();
  log.moveTo(x - 210, y - 8);
  log.quadraticCurveTo(x - 40, y - 46, x + 150, y - 36);
  log.quadraticCurveTo(x + 176, y - 22, x + 152, y - 6);
  log.quadraticCurveTo(x - 40, y - 8, x - 206, y + 18);
  log.quadraticCurveTo(x - 226, y + 6, x - 210, y - 8);
  log.closePath();
  const wood = art.fill.createLinearGradient(0, y - 46, 0, y + 18);
  wood.addColorStop(0, '#efe2c8');
  wood.addColorStop(1, '#b8a07c');
  art.solid(log, wood, 3);
  const branch = new Path2D();
  branch.moveTo(x + 40, y - 30);
  branch.lineTo(x + 70, y - 70);
  branch.lineTo(x + 84, y - 64);
  branch.lineTo(x + 62, y - 26);
  branch.closePath();
  art.solid(branch, '#d8c8a8', 2.4);
  art.solid(ellipsePath(x - 90, y - 16, 12, 7), '#9a8262', 1.6);
  const grain = new Path2D();
  grain.moveTo(x - 180, y - 2);
  grain.quadraticCurveTo(x - 40, y - 30, x + 120, y - 26);
  art.outline(grain, 1.2, '#9a8262');
  // Lost mail, tucked into the tangle: an envelope, a memo, and a corner of pink.
  const paper = (
    px: number,
    py: number,
    w: number,
    h: number,
    tilt: number,
    color: string,
  ): void => {
    const p = new Path2D();
    p.addPath(
      rectPath(-w / 2, -h / 2, w, h),
      new DOMMatrix().translateSelf(px, py).rotateSelf(tilt),
    );
    art.solid(p, color, 2);
  };
  paper(x - 140, y - 34, 52, 36, -14, '#f6efdc');
  const flap = new Path2D();
  flap.addPath(
    (() => {
      const f = new Path2D();
      f.moveTo(-26, -18);
      f.lineTo(0, 2);
      f.lineTo(26, -18);
      return f;
    })(),
    new DOMMatrix().translateSelf(x - 140, y - 34).rotateSelf(-14),
  );
  art.outline(flap, 1.4);
  paper(x + 4, y - 50, 40, 50, 10, '#fbf7ea');
  for (let k = 0; k < 3; k++) {
    const l = new Path2D();
    l.moveTo(x - 8 + k * 1.8, y - 62 + k * 10);
    l.lineTo(x + 14 + k * 1.8, y - 58 + k * 10);
    art.outline(l, 1, '#9a8e98');
  }
  paper(x + 110, y - 44, 30, 38, 24, '#ffc4d4');
  // Weed draped over the top of the log and the mail.
  for (const [dx, dy, len, color] of [
    [-200, -26, 120, '#5a9a5a'],
    [-60, -40, 140, '#7a8a3a'],
    [60, -40, 110, '#b8883a'],
  ] as const)
    art.solid(ribbon(x + dx, y + dy, len, 14, rand), color, 2);
  // Little air bladders on the wrack (it's bladderwrack, more or less).
  for (const [dx, dy] of [
    [-150, -34],
    [-110, -40],
    [-10, -50],
    [30, -46],
    [100, -40],
  ] as const)
    art.solid(ellipsePath(x + dx, y + dy, 7, 5), '#9aaa4a', 1.4);
  // Shells, and a crumpled paper ball.
  for (const [dx, dy, c] of [
    [-250, 26, CORAL],
    [180, 20, '#fff0dc'],
  ] as const) {
    const fan = new Path2D();
    fan.moveTo(x + dx, y + dy + 6);
    fan.arc(x + dx, y + dy + 6, 14, Math.PI * 1.12, Math.PI * 1.88);
    fan.closePath();
    art.solid(fan, c, 1.8);
  }
  art.solid(lumpyPath(x + 210, y - 8, 14, 12, rand, 7), '#f4ecd8', 1.8);
  // A little sign on a short stake, stuck in the sand at the end of the heap.
  const sx = x + 215;
  const post = new Path2D();
  post.rect(sx - 4, y - 52, 8, 62);
  art.solid(post, '#a77d55', 2);
  const board = new Path2D();
  board.roundRect(sx - 56, y - 84, 112, 38, 8);
  art.solid(board, '#f4ead2', 2.2);
  sign(art, sx, y - 70, 'LOST MAIL', 18, 100);
  sign(art, sx, y - 55, '(it all washes up here)', 10, 100);
}

/** A ribbon of seaweed: a long wavy strip, tapering at both ends. */
function ribbon(x: number, y: number, len: number, w: number, rand: () => number): Path2D {
  const n = 12;
  const wave = 6 + rand() * 6;
  const phase = rand() * 6;
  const top: [number, number][] = [];
  const bottom: [number, number][] = [];
  for (let k = 0; k <= n; k++) {
    const f = k / n;
    const px = x + f * len;
    const py = y + Math.sin(f * 7 + phase) * wave;
    const half = (w / 2) * Math.sin(f * Math.PI) + 1;
    top.push([px, py - half]);
    bottom.push([px, py + half]);
  }
  const p = new Path2D();
  top.forEach(([px, py], k) => (k ? p.lineTo(px, py) : p.moveTo(px, py)));
  for (let k = bottom.length - 1; k >= 0; k--) {
    const [px, py] = bottom[k] ?? [x, y];
    p.lineTo(px, py);
  }
  p.closePath();
  return p;
}

function rectPath(x: number, y: number, w: number, h: number): Path2D {
  const p = new Path2D();
  p.rect(x, y, w, h);
  return p;
}

/**
 * HR's temporary desk: a pop-up office on a flat pink rock. A striped beach umbrella, a
 * nameplate, the stapler, the stamp and its ink pad, a mug with a sprig of weed in it,
 * sticky notes, and a take-a-number dispenser on a post. (The PENDING pile on the desk
 * is a puppet: it wobbles.)
 */
function drawHrDesk(art: Art): void {
  const { rand } = art;
  const [x, y] = HR_DESK;
  art.solid(ellipsePath(x + 20, y + 22, 190, 30), 'rgba(40, 60, 80, 0.28)', 0);
  // The umbrella, planted behind the desk: a striped dome on a pole.
  const pole = new Path2D();
  pole.moveTo(x + 112, y - 20);
  pole.lineTo(x + 84, y - 300);
  art.outline(pole, 7, '#8a6a4a');
  const [ux, uy] = [x + 80, y - 300];
  const segs = 6;
  for (let k = 0; k < segs; k++) {
    const a0 = Math.PI + (k / segs) * Math.PI;
    const a1 = Math.PI + ((k + 1) / segs) * Math.PI;
    const seg = new Path2D();
    seg.moveTo(ux, uy - 70);
    seg.lineTo(ux + Math.cos(a0) * 170, uy + 20 + Math.sin(a0) * 10);
    seg.quadraticCurveTo(
      ux + Math.cos((a0 + a1) / 2) * 150,
      uy + 44,
      ux + Math.cos(a1) * 170,
      uy + 20 + Math.sin(a1) * 10,
    );
    seg.closePath();
    art.solid(seg, k % 2 ? '#fff4ec' : '#ff8fa8', 2.4);
  }
  art.solid(ellipsePath(ux, uy - 72, 10, 8), '#ff8fa8', 2);
  // The desk: a wide flat rock, its top lit.
  art.solid(lumpyPath(x, y - 24, 160, 46, rand, 12), '#f0aebe', 3);
  art.solid(ellipsePath(x - 6, y - 50, 138, 20), '#fbd0da', 0);
  // Sticky notes on its front, one curling off.
  for (const [dx, dy, tilt, c] of [
    [-110, -10, -0.2, '#fff27a'],
    [-82, 2, 0.15, '#a8e8ff'],
    [96, -6, 0.3, '#fff27a'],
  ] as const) {
    const note = new Path2D();
    note.addPath(
      rectPath(-11, -11, 22, 22),
      new DOMMatrix().translateSelf(x + dx, y + dy).rotateSelf((tilt * 180) / Math.PI),
    );
    art.solid(note, c, 1.4);
  }
  // The nameplate on the front.
  const plate = new Path2D();
  plate.roundRect(x - 52, y - 30, 104, 40, 8);
  art.solid(plate, '#e8c27e', 2.4);
  sign(art, x, y - 16, 'HR', 22, 90);
  sign(art, x, y + 2, '(temporary)', 12, 90);
  // On top: the stapler, the stamp and its ink pad, a mug with a sprig of weed.
  const stapler = new Path2D();
  stapler.roundRect(x + 4, y - 74, 58, 14, 6);
  art.solid(stapler, '#d8505a', 2);
  art.solid(ellipsePath(x + 33, y - 62, 30, 5), '#8a2a34', 0);
  const pad = new Path2D();
  pad.roundRect(x - 66, y - 62, 42, 14, 4);
  art.solid(pad, '#3a4a8a', 2);
  const stampBase = new Path2D();
  stampBase.rect(x - 26, y - 70, 22, 10);
  art.solid(stampBase, '#d8505a', 1.8);
  const handle = new Path2D();
  handle.rect(x - 19, y - 92, 8, 22);
  art.solid(handle, '#b07a4a', 1.8);
  art.solid(ellipsePath(x - 15, y - 95, 10, 7), '#b07a4a', 1.8);
  const mug = new Path2D();
  mug.roundRect(x + 74, y - 92, 26, 32, 4);
  art.solid(mug, '#ffffff', 2);
  const mugHandle = new Path2D();
  mugHandle.arc(x + 102, y - 76, 8, -Math.PI / 2, Math.PI / 2);
  art.outline(mugHandle, 3);
  for (const [dx, h, c] of [
    [82, 30, '#5a9a5a'],
    [90, 40, '#6aa860'],
    [96, 26, '#7a8a3a'],
  ] as const) {
    const leaf = new Path2D();
    leaf.moveTo(x + dx, y - 92);
    leaf.quadraticCurveTo(x + dx - 8, y - 92 - h / 2, x + dx + 2, y - 92 - h);
    art.outline(leaf, 4, c);
  }
  // Take a number: a red dispenser on a post, beside the desk.
  const [dx, dy] = [x + 210, y + 20];
  const post = new Path2D();
  post.rect(dx - 5, dy - 120, 10, 120);
  art.solid(post, '#9aa0aa', 2);
  const box = new Path2D();
  box.roundRect(dx - 26, dy - 168, 52, 52, 12);
  art.solid(box, '#e24a58', 2.6);
  const ticket = new Path2D();
  ticket.moveTo(dx + 4, dy - 132);
  ticket.lineTo(dx + 30, dy - 124);
  ticket.lineTo(dx + 26, dy - 112);
  ticket.lineTo(dx, dy - 120);
  ticket.closePath();
  art.solid(ticket, '#fff8e8', 1.6);
  sign(art, dx, dy - 150, 'TAKE A', 11, 44);
  sign(art, dx, dy - 138, 'NUMBER', 11, 44);
  const serving = new Path2D();
  serving.roundRect(dx - 42, dy - 206, 84, 30, 6);
  art.solid(serving, '#f6efe0', 2);
  sign(art, dx, dy - 191, 'NOW SERVING: 3', 11, 76);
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
  g.addColorStop(0, '#f2c088');
  g.addColorStop(1, '#b0683e');
  art.solid(body, g, 3);
  // The layers: three and a half billion years of quarterly reports.
  for (let k = 0; k < 14; k++) {
    const ly = y - 20 - k * 28;
    const half = 220 - Math.max(0, k - 8) * 18;
    const layer = new Path2D();
    layer.moveTo(x - half, ly);
    layer.quadraticCurveTo(x, ly - 14 - rand() * 6, x + half, ly);
    art.outline(layer, 1.4, '#8a4a2a');
  }
  // On top, the living part: a teal mat of cyanobacteria, still building.
  const mat = new Path2D();
  mat.moveTo(x - 150, y - 392);
  mat.quadraticCurveTo(x, y - 470, x + 150, y - 392);
  mat.quadraticCurveTo(x, y - 420, x - 150, y - 392);
  art.solid(mat, '#4ab8a0', 2);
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
  sign(art, x - 80, y - 125, 'CORNER OFFICE', 24, 160);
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
  sign(art, x, y - 176, 'EAST', 26, 160);
  sign(art, x, y - 148, '(sunrise, allegedly)', 18, 160);
}

function sign(art: Art, x: number, y: number, text: string, size: number, fit?: number): void {
  signText(art, x, y, text, size, fit);
}
