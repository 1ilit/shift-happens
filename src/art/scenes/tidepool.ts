import {
  createArt,
  drawLaneEdgeStones,
  drawLanes,
  drawVignette,
  ellipsePath,
  GRAPHITE,
  lumpyPath,
  type Art,
  type Layout,
} from './kit';
import { distanceOutsideLanes, lane, type Lane, type Vec } from './paths';
import { circle, ellipse, type Drawing } from '../../render/blob/blob-decals';
import {
  barnacles,
  cobble,
  corallineSprig,
  giantAnemone,
  mussels,
  plantTuft,
  prettyShell,
  seaStar,
} from './tidepool-env';
import {
  archiveDrawer,
  employeeOfTheMonth,
  floorTape,
  hangInThere,
  pottedAnemone,
  waterCooler,
  whiteboard,
} from './tidepool-office';

/**
 * Scene 4, "Tide Pool Lobby" (Act 2, Tuesday): up from the deep, into a shallow, sunny
 * tide pool. Bright sand, pink-crusted rocks, and overhead, through the water, a huge
 * soft blur of gold: the sun. Facilities' building, a floating leaf, rides the surface
 * up to the right. Along the path: the time clock, Barb's reception rock, Gary's
 * sunbathing rock, a branch up to the shallows (sea lettuce), and the leaf shuttle stop.
 */

export const TIDEPOOL_SIZE = { width: 3600, height: 1700 } as const;

/** Where the upper floor drops away (a cliff of layered sediment) to the Deep End below. */
const CLIFF_TOP = 1090;
const CLIFF_FOOT = 1330;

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

/** The door to Shell Realty, behind the sea lettuce (peeking through the leaves). */
export const DEN: Vec = [720, 492];

/** Down a crevice in the cliff to the Deep End: the lower level. */
export const DESCENT_TOP: Vec = [2480, 840];
export const DEEP_END: Vec = [2200, 1520];
const DESCENT_LANE = lane(
  [
    [2480, 820],
    [2470, 960],
    [2420, 1080],
    [2360, 1200],
    [2400, 1320],
    [2450, 1450],
  ],
  50,
);
/** The Deep End's path, between a crack in the cliff (left) and an old giant shell (right). */
export const OLD_SHELL: Vec = [2990, 1520];
const DEEP_LANE = lane(
  [
    [1480, 1470],
    [1750, 1520],
    [2050, 1480],
    [2450, 1475],
    [2720, 1510],
  ],
  62,
);
/** The rest of the lower path, under the shell (drawn, not walkable: the shell's in the way). */
const DEEP_TAIL = lane(
  [
    [2720, 1510],
    [2980, 1525],
    [3260, 1505],
  ],
  62,
);

/** The mussel bed, up a path at the back: the open-plan office. */
export const MUSSEL_BED: Vec = [2610, 560];
export const STELLA: Vec = [2440, 600];
const MUSSEL_LANE = lane(
  [
    [2620, 810],
    [2600, 700],
    [2560, 620],
  ],
  72,
);

/** Odds and ends to find along the way. */
export const NOTICE_BOARD: Vec = [1030, 660];
export const LIMPET: Vec = [1590, 600];
export const WET_FLOOR: Vec = [2330, 690];
export const CUCUMBER: Vec = [1880, 1425];
export const SHRIMP: Vec = [430, 990];
export const CLAM: Vec = [2990, 985];
export const KELP: Vec = [3420, 560];
export const URCHINS: Vec = [1060, 1005];
export const NUDIBRANCH: Vec = [2820, 1625];
export const SNAILS: Vec = [2540, 1660];
/** The office bits. */
export const COOLER: Vec = [905, 705];
export const PLANTS: readonly Vec[] = [
  [300, 702],
  [1185, 702],
  [3050, 702],
];
export const HANG_IN_THERE: Vec = [2090, 440];
export const EMPLOYEE_OF_MONTH: Vec = [1420, 420];
export const WHITEBOARD: Vec = [1620, 1400];
/** The middle of the main corridor, where the floor tape runs. */
const CORRIDOR: readonly Vec[] = [
  [0, 830],
  [500, 800],
  [1000, 850],
  [1500, 790],
  [2000, 840],
  [2500, 800],
  [3000, 830],
  [3600, 790],
];

export const TIDEPOOL_LANES: readonly Lane[] = [
  MAIN_LANE,
  SHALLOWS_LANE,
  MUSSEL_LANE,
  DESCENT_LANE,
  DEEP_LANE,
];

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

/** Sea anemones (live: they shut when poked), and their size in painting pixels. */
export const ANEMONES: readonly Vec[] = [
  [880, 960],
  [1720, 640],
  [2650, 980],
  [2850, 650],
];
export const ANEMONE_SIZE = [130, 110] as const;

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
    [...NOTICE_BOARD, 150],
    [...LIMPET, 120],
    [...WET_FLOOR, 110],
    [...CUCUMBER, 140],
    [...SHRIMP, 110],
    [...CLAM, 110],
    [...MUSSEL_BED, 230],
    [...STELLA, 130],
    [...URCHINS, 120],
    [...NUDIBRANCH, 90],
    [...SNAILS, 140],
    [...COOLER, 80],
    [...WHITEBOARD, 130],
    [...OLD_SHELL, 220],
    ...PLANTS.map(([px, py]) => [px, py, 70] as const),
    [3420, 640, 160],
  ] as const) {
    if (Math.hypot(x - kx, y - ky) < r) return false;
  }
  return true;
}

export function drawTidepoolLayout(): Layout {
  const art = createArt(TIDEPOOL_SIZE, 53);
  const { fill: ctx } = art;
  const { width: w, height: h } = TIDEPOOL_SIZE;

  // Light at the surface, deepening to blue-violet by the back wall and the floor.
  const sea = ctx.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#e8fbf2');
  sea.addColorStop(0.08, '#a6e4dc');
  sea.addColorStop(0.22, '#5fb4c4');
  sea.addColorStop(0.4, '#3f7cab');
  sea.addColorStop(0.55, '#3a4f86');
  sea.addColorStop(1, '#2c3256');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, w, h);

  drawSun(ctx);
  drawSurfaceRipples(art);
  drawLeafAbove(art);
  art.withRand(seeded(901), () => drawBackWall(art));
  art.withRand(seeded(906), () => drawDen(art));
  art.withRand(seeded(908), () => {
    hangInThere(art, HANG_IN_THERE);
    employeeOfTheMonth(art, EMPLOYEE_OF_MONTH);
  });
  drawKelp(art);
  art.withRand(seeded(902), () => drawFloorBed(art));
  art.withRand(seeded(907), () => drawCliffAndDeep(art));
  drawLanes(art, [...TIDEPOOL_LANES, DEEP_TAIL], {
    bands: ['#7c7690', '#a49aa0', '#b4a89e', '#c2b6a6'],
    border: '#4a4060',
    ripple: 'rgba(120, 100, 80, 0.35)',
    ripples: 120,
  });
  art.withRand(seeded(905), () => drawPathBits(art));
  floorTape(art, CORRIDOR, []);

  const things: { y: number; draw: () => void }[] = [
    { y: RECEPTION[1] + 10, draw: () => drawReception(art) },
    { y: SUN_ROCK[1] + 10, draw: () => drawSunRock(art) },
    { y: SHUTTLE_SIGN[1] + 4, draw: () => drawShuttleSign(art) },
    { y: SHALLOWS[1] - 20, draw: () => drawSeaLettuce(art) },
    { y: NOTICE_BOARD[1] + 4, draw: () => drawNoticeBoard(art) },
    { y: LIMPET[1] + 30, draw: () => drawLimpetRock(art) },
    { y: WET_FLOOR[1], draw: () => drawWetFloor(art) },
    { y: MUSSEL_BED[1] + 10, draw: () => drawMusselRock(art) },
    { y: URCHINS[1], draw: () => drawUrchins(art) },
    { y: SNAILS[1] + 30, draw: () => drawSnailRock(art) },
    { y: SHRIMP[1] - 10, draw: () => drawBurrow(art) },
    { y: NUDIBRANCH[1], draw: () => drawNudibranch(art) },
    { y: OLD_SHELL[1], draw: () => prettyShell(art, OLD_SHELL[0] - 20, OLD_SHELL[1], 0.85) },
    { y: COOLER[1], draw: () => waterCooler(art, COOLER) },
    { y: WHITEBOARD[1], draw: () => whiteboard(art, WHITEBOARD) },
    ...PLANTS.map((at) => ({ y: at[1], draw: () => pottedAnemone(art, at) })),
  ];
  art.withRand(seeded(903), () => things.push(...floorLife(art)));
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawLaneEdgeStones(
    art,
    TIDEPOOL_LANES,
    '#6a6c90',
    (sx, sy) => Math.abs(sx - OLD_SHELL[0]) < 300 && Math.abs(sy - OLD_SHELL[1] + 60) < 140,
  );
  art.withRand(seeded(904), () => drawFrontRocks(art));
  drawVignette(art, 0.6, 0.35, 0.3);
  return art.layout;
}

/** A seeded random sequence (for decoration that mustn't shift anything else). */
function seeded(seed: number): () => number {
  let v = seed;
  return () => {
    v = (v * 16807) % 2147483647;
    return v / 2147483647;
  };
}

/** Where the back wall's life gathers: a few colonies, with plain rock between. */
const WALL_COLONIES: readonly { x: number; size: number }[] = [
  { x: 330, size: 1 },
  { x: 1180, size: 0.8 },
  { x: 1720, size: 1.1 },
  { x: 2780, size: 1 },
  { x: 3330, size: 0.9 },
];

/** The top of the back wall at x: lower near the sun, so its light still pours in. */
function wallTop(x: number): number {
  const nearSun = Math.exp(-(((x - SUN[0]) / 420) ** 2));
  return 250 + nearSun * 120 + Math.sin(x / 170) * 28;
}

/**
 * A colony: a heap of anemones (big in the middle, small at the edges) on an irregular
 * skirt of coralline, a sea star draped across the front, barnacles and a pink sprig at
 * the rim. Everything is drawn back to front so it piles up.
 */
function clusterOfLife(art: Art, x: number, y: number, rx: number, ry: number, size: number): void {
  const { rand } = art;
  barnacles(art, x + rx * 0.75, y + ry * 0.7, rx * 0.35, 6);
  // Two or three sea stars in different colours, flat on the rock.
  const tones = [0, 1, 2, 3, 4].sort(() => rand() - 0.5);
  const stars = 2 + Math.floor(rand() * 2);
  for (let k = 0; k < stars; k++) {
    // On open rock round the huddle: right, left, and up top, an arm tucked under.
    const sx = x + (k === 0 ? rx * 0.62 : k === 1 ? -rx * 0.78 : rx * 0.15);
    const sy = y + ry * (k === 0 ? -0.05 : k === 1 ? -0.25 : -0.85);
    seaStar(art, sx, sy, (30 + rand() * 10) * size, rand() * Math.PI, tones[k], {
      squash: 0.95,
      flat: true,
    });
  }
  // Anemones in a little huddle on top.
  const spots: [number, number, number][] = [];
  for (let k = 0; k < 40 && spots.length < 4; k++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand());
    const ax = x - rx * 0.15 + Math.cos(a) * d * rx * 0.5;
    const ay = y + Math.sin(a) * d * ry * 0.4;
    const r = (38 - d * 16) * size;
    if (spots.some(([sx, sy, sr]) => Math.hypot(sx - ax, (sy - ay) * 2) < (sr + r) * 0.8)) continue;
    spots.push([ax, ay, r]);
  }
  spots.sort((a, b) => a[1] - b[1]);
  for (const [ax, ay, r] of spots) giantAnemone(art, ax, ay, r, 'jade');
  // Cute plants along the foot of it.
  plantTuft(art, x - rx * 0.75, y + ry * 0.9, size);
  plantTuft(art, x + rx * 0.55, y + ry * 0.95, size * 0.9);
}

/**
 * The back wall: big rounded boulders shoulder to shoulder, slate-violet, hazed by the
 * water in front of them. Life gathers in a few colonies (a coralline skirt, a huddle of
 * anemones, a sea star or two, barnacles), with plain rock between; a dark band of
 * mussels runs along the foot of it all.
 */
function drawBackWall(art: Art): void {
  const { rand } = art;
  const { width: w } = TIDEPOOL_SIZE;
  art.lineColor = '#2a2e58';
  // A far, misty tier.
  const far = new Path2D();
  far.moveTo(-20, 520);
  for (let x = -20; x <= w + 20; x += 40) far.lineTo(x, wallTop(x) - 70 + Math.sin(x / 90) * 18);
  far.lineTo(w + 20, 520);
  far.closePath();
  art.solid(far, '#5b6fa0', 0);
  // The boulders, overlapping left to right: rounded tops, no outlines of their own
  // (just a change of tone and a lit crown), and one continuous line along the top of
  // the whole wall, so every edge joins up.
  const boulders: { x: number; r: number; top: number; phase: number; tone: string }[] = [];
  for (let x = -60; x < w + 80; x += 150 + rand() * 90) {
    boulders.push({
      x,
      r: 120 + rand() * 60,
      top: wallTop(x) + (rand() - 0.5) * 20,
      phase: rand() * 10,
      tone: rand() > 0.5 ? '#4f4c80' : '#565388',
    });
  }
  const crown = (b: (typeof boulders)[number], x: number): number | null => {
    const u = (x - b.x) / b.r;
    if (Math.abs(u) >= 1) return null;
    const bump = 1 + Math.sin(u * 5 + b.phase) * 0.04;
    return 560 - (560 - b.top) * Math.sqrt(1 - u * u) ** 0.6 * bump;
  };
  for (const b of boulders) {
    const shape = new Path2D();
    shape.moveTo(b.x - b.r, 560);
    for (let x = b.x - b.r; x <= b.x + b.r; x += 8) shape.lineTo(x, crown(b, x) ?? 560);
    shape.lineTo(b.x + b.r, 560);
    shape.closePath();
    art.solid(shape, b.tone, 0);
    // A soft lit crown, top-left.
    const ctx = art.fill;
    ctx.save();
    ctx.clip(shape);
    const lit = ctx.createRadialGradient(
      b.x - b.r * 0.3,
      b.top + 20,
      10,
      b.x - b.r * 0.3,
      b.top + 20,
      b.r * 0.9,
    );
    lit.addColorStop(0, 'rgba(130, 128, 190, 0.45)');
    lit.addColorStop(1, 'rgba(130, 128, 190, 0)');
    ctx.fillStyle = lit;
    ctx.fillRect(b.x - b.r, b.top - 20, b.r * 2, 600 - b.top);
    // And a soft shadow down its right side, where the next one meets it.
    const shade = ctx.createLinearGradient(b.x + b.r * 0.4, 0, b.x + b.r, 0);
    shade.addColorStop(0, 'rgba(20, 18, 50, 0)');
    shade.addColorStop(1, 'rgba(20, 18, 50, 0.35)');
    ctx.fillStyle = shade;
    ctx.fillRect(b.x, b.top - 20, b.r, 600 - b.top);
    ctx.restore();
  }
  // The silhouette: the highest boulder edge at every x, traced once.
  const skyline = new Path2D();
  for (let x = -20; x <= w + 20; x += 8) {
    let y = 560;
    for (const b of boulders) {
      const c = crown(b, x);
      if (c !== null) y = Math.min(y, c);
    }
    if (x === -20) skyline.moveTo(x, y);
    else skyline.lineTo(x, y);
  }
  art.outline(skyline, 2.4);
  // Mussels along the foot.
  for (let x = 0; x < w; x += 70) mussels(art, x, 500 + Math.sin(x / 90) * 8, 110, 30, 10);
  // The colonies: a pile of anemones of all sizes on a skirt of coralline, a star draped
  // over the edge, barnacles and a sprig around the rim.
  for (const { x, size } of WALL_COLONIES) {
    const top = wallTop(x);
    const y = top + (500 - top) * 0.6;
    clusterOfLife(art, x, y, 150 * size, 70 * size, size);
  }
  // A few lone accents between them, for rhythm.
  for (let x = 700; x < w; x += 560 + rand() * 120) {
    const top = wallTop(x);
    if (WALL_COLONIES.some((c) => Math.abs(c.x - x) < 260)) continue;
    if (rand() > 0.5)
      seaStar(art, x, top + 90 + rand() * 60, 28, rand() * Math.PI, undefined, {
        squash: 0.95,
        droop: 0.5,
      });
    else barnacles(art, x, top + 110, 60, 7);
  }
  // A haze of water over the whole wall, so it sits back.
  const haze = new Path2D();
  haze.rect(0, 0, w, 525);
  art.fill.fillStyle = 'rgba(70, 120, 170, 0.22)';
  art.fill.fill(haze);
  art.lineColor = GRAPHITE;
}

/** Wet sand on the path: a light scatter of pebbles, close in tone. */
function drawPathBits(art: Art): void {
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = TIDEPOOL_SIZE;
  for (let i = 0; i < 900; i++) {
    const x = rand() * w;
    const y = 480 + rand() * (h - 480);
    if (offPath(x, y) > -8) continue;
    const r = 1.5 + rand() * 3.5;
    ctx.fillStyle = rand() < 0.6 ? '#948aa2' : '#d0c4b2';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.7, rand(), 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The pool floor around the path: dark and gravelly, quiet. */
function drawFloorBed(art: Art): void {
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = TIDEPOOL_SIZE;
  const g = ctx.createLinearGradient(0, 500, 0, h);
  g.addColorStop(0, '#3e4670');
  g.addColorStop(1, '#2c3054');
  const floor = new Path2D();
  floor.moveTo(-20, 520);
  for (let x = -20; x <= w + 20; x += 60) floor.lineTo(x, 505 + Math.sin(x / 120) * 12);
  floor.lineTo(w + 20, h + 20);
  floor.lineTo(-20, h + 20);
  floor.closePath();
  art.solid(floor, g, 0);
  for (let i = 0; i < 900; i++) {
    const x = rand() * w;
    const y = 510 + rand() * (h - 510);
    const r = 2 + rand() * 4;
    ctx.fillStyle = rand() < 0.7 ? '#4a5280' : '#5a6090';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Life on the floor, in deliberate little scenes rather than a sprinkle: every so often
 * along the path (where there's room), a boulder with its own colony on it, and a few
 * plain cobbles around it. Quiet gravel in between.
 */
function floorLife(art: Art): { y: number; draw: () => void }[] {
  const { rand } = art;
  const { width: w } = TIDEPOOL_SIZE;
  const out: { y: number; draw: () => void }[] = [];
  const colony = (x: number, y: number, r: number): void => {
    const rot = rand() * Math.PI;
    const tone = Math.floor(rand() * 5);
    const hasStar = rand() > 0.35;
    const anemones = 1 + Math.floor(rand() * 3);
    // Cobbles around it first (behind).
    for (let k = 0; k < 3; k++) {
      const cx = x + (k - 1) * r * 1.3 + (rand() - 0.5) * 20;
      const cy = y + 8 + rand() * 18;
      const cr = r * (0.3 + rand() * 0.2);
      out.push({ y: cy, draw: () => cobble(art, cx, cy, cr) });
    }
    out.push({
      y: y + 2,
      draw: () => {
        cobble(art, x, y, r);
        for (let k = 0; k < anemones; k++) {
          giantAnemone(
            art,
            x + (k - (anemones - 1) / 2) * r * 0.55,
            y - r * 0.68,
            r * 0.36,
            'jade',
          );
        }
        if (hasStar)
          seaStar(art, x + r * 0.5, y - r * 0.35, r * 0.5, rot, tone, { squash: 0.7, droop: 0.9 });
        plantTuft(art, x - r * 0.9, y + 6, r / 70);
      },
    });
  };
  // Behind the path, then in front of it.
  for (const [row, y0, spread] of [
    [0, 600, 40],
    [1, 1015, 20],
    [2, 1380, 20],
    [3, 1640, 30],
  ] as const) {
    for (let x = 100 + row * 120; x < w; x += 200 + rand() * 120) {
      const y = y0 + (rand() - 0.5) * spread;
      const r = 55 + rand() * 35;
      if (!isOpen(x, y, r * 0.8)) continue;
      colony(x, y, r);
    }
  }
  return out;
}

/**
 * The corner unit: a dark arched hollow in the back wall, tucked behind the sea lettuce,
 * with a garden of shells at its mouth and a plaque over the door. (The big empty shell
 * inside it is alive: see the script.)
 */
function drawDen(art: Art): void {
  const { rand } = art;
  const [x, y] = DEN;
  art.lineColor = '#2a2e58';
  const mouth = new Path2D();
  mouth.moveTo(x - 95, y + 10);
  mouth.bezierCurveTo(x - 110, y - 120, x - 40, y - 175, x + 10, y - 170);
  mouth.bezierCurveTo(x + 80, y - 165, x + 105, y - 90, x + 95, y + 10);
  mouth.closePath();
  art.solid(mouth, '#1a1c38', 3);
  const inner = new Path2D();
  inner.moveTo(x - 60, y + 8);
  inner.bezierCurveTo(x - 70, y - 80, x - 20, y - 120, x + 10, y - 118);
  inner.bezierCurveTo(x + 50, y - 115, x + 66, y - 70, x + 60, y + 8);
  inner.closePath();
  art.solid(inner, '#121228', 0);
  // The shell garden.
  for (let k = 0; k < 14; k++) {
    const a = Math.PI * (0.05 + (k / 13) * 0.9);
    const sx = x - Math.cos(a) * 110;
    const sy = y + 6 - Math.sin(a) * 10 + rand() * 8;
    art.solid(
      ellipsePath(sx, sy, 8 + rand() * 6, 5 + rand() * 3, rand()),
      rand() > 0.5 ? '#efe6d6' : '#e8c49a',
      1.4,
    );
  }
  art.lineColor = GRAPHITE;
}

/**
 * The drop-off at the front of the upper floor: a cliff of layered sediment (every layer
 * a year, with old shells pressed in), cut by the crevice path, and below it the Deep End,
 * darker and quieter.
 */
function drawCliffAndDeep(art: Art): void {
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = TIDEPOOL_SIZE;
  const edge = (x: number): number => CLIFF_TOP + Math.sin(x / 210) * 18 + Math.sin(x / 73) * 6;
  // The lower floor first.
  const low = ctx.createLinearGradient(0, CLIFF_FOOT, 0, h);
  low.addColorStop(0, '#2a2e52');
  low.addColorStop(1, '#1e2140');
  const lower = new Path2D();
  lower.rect(-20, CLIFF_FOOT - 40, w + 40, h - CLIFF_FOOT + 60);
  art.solid(lower, low, 0);
  for (let i = 0; i < 500; i++) {
    const gx = rand() * w;
    const gy = CLIFF_FOOT + rand() * (h - CLIFF_FOOT);
    ctx.fillStyle = rand() < 0.7 ? '#363a64' : '#424676';
    ctx.beginPath();
    ctx.ellipse(gx, gy, 2 + rand() * 4, 1.5 + rand() * 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The cliff face, in strata of uneven thickness and close tones.
  const tones = ['#544e82', '#4e4a7c', '#58528a', '#4a4676', '#524c80', '#46426e', '#3e3a66'];
  const depth = CLIFF_FOOT - CLIFF_TOP;
  const cuts = [0];
  while ((cuts[cuts.length - 1] ?? 1) < 1)
    cuts.push(Math.min(1, (cuts[cuts.length - 1] ?? 0) + 0.08 + rand() * 0.16));
  for (let b = 0; b < cuts.length - 1; b++) {
    const t0 = cuts[b] ?? 0;
    const t1 = cuts[b + 1] ?? 1;
    const phase = rand() * 10;
    const band = new Path2D();
    band.moveTo(-20, edge(-20) + depth * t0);
    for (let x = -20; x <= w + 20; x += 40) {
      band.lineTo(x, edge(x) + depth * t0 + Math.sin(x / 90 + phase) * 7);
    }
    for (let x = w + 20; x >= -20; x -= 40) {
      band.lineTo(x, edge(x) + depth * t1 + Math.sin(x / 90 + phase + 1) * 7);
    }
    band.closePath();
    art.solid(band, tones[b % tones.length] ?? '#4a4676', b === 0 ? 3 : 0);
  }
  // Cracks down the face.
  for (let i = 0; i < 26; i++) {
    const cx = rand() * w;
    const crack = new Path2D();
    let py = edge(cx) + 10;
    let px = cx;
    crack.moveTo(px, py);
    while (py < CLIFF_FOOT - 10) {
      px += (rand() - 0.5) * 18;
      py += 18 + rand() * 20;
      crack.lineTo(px, py);
    }
    art.outline(crack, 1.6, 'rgba(24, 20, 44, 0.75)');
  }
  // A lip of coralline and a fringe of mussels along the top edge.
  for (let x = 40; x < w; x += 260 + rand() * 120) plantTuft(art, x, edge(x) + 8, 0.8);
  for (let x = 0; x < w; x += 110) mussels(art, x + rand() * 40, edge(x) + 18, 70, 14, 5);
  // Life tucked into the face: little anemone huddles, a star climbing, sprigs.
  for (let i = 0; i < 9; i++) {
    const x = 150 + (i / 9) * w + (rand() - 0.5) * 160;
    if (Math.abs(x - 2420) < 140) continue;
    const y = edge(x) + depth * (0.35 + rand() * 0.4);
    if (i % 3 === 0) {
      seaStar(art, x, y, 26 + rand() * 8, rand() * Math.PI, undefined, {
        squash: 0.95,
        droop: 0.6,
      });
    } else {
      for (let k = 0; k < 3; k++)
        giantAnemone(art, x + (k - 1) * 34, y + Math.abs(k - 1) * 6, 18 + rand() * 6, 'jade');
    }
    if (i % 2) corallineSprig(art, x + 50, y + 30, 50);
  }
  // Filing drawers, dated, in the layers: the Archives.
  const dates = [
    '3.4 BYA',
    '3.3 BYA',
    '3.2 BYA',
    '3.1 BYA',
    '3.0 BYA',
    '2.9 BYA',
    '2.8 BYA',
    '2.7 BYA',
  ];
  dates.forEach((label, i) => {
    const dx = 260 + i * 420 + (rand() - 0.5) * 80;
    if (
      Math.abs(dx - 2420) < 160 ||
      Math.abs(dx - WHITEBOARD[0]) < 170 ||
      Math.abs(dx - OLD_SHELL[0]) < 260
    )
      return;
    archiveDrawer(art, [dx, edge(dx) + depth * (0.3 + (i % 3) * 0.2)], label);
  });
  // A sign at the top of the crevice.
  const [sx, sy] = DESCENT_TOP;
  const post = new Path2D();
  post.rect(sx + 86, sy - 100, 10, 100);
  art.solid(post, '#a77d55', 2.4);
  const board = new Path2D();
  board.roundRect(sx + 30, sy - 150, 122, 56, 10);
  art.solid(board, '#f4ead2', 3);
  sign(art, sx + 91, sy - 130, 'ARCHIVES', 18);
  sign(art, sx + 91, sy - 108, 'records', 15);
  // Stepping stones down the crevice.
  for (let k = 0; k < 8; k++) {
    const t = k / 7;
    const stx = 2470 - t * 90 + Math.sin(t * 6) * 20;
    const sty = 980 + t * 480;
    art.solid(ellipsePath(stx + 70, sty, 14, 6), '#6a6890', 1.4);
  }
}

/** Big dark rocks along the front edge, framing the view. */
function drawFrontRocks(art: Art): void {
  const { rand } = art;
  for (const [x, y, r] of [
    [60, 1760, 230],
    [1100, 1790, 150],
    [3520, 1760, 240],
  ] as const) {
    art.group(1e6, () => {
      art.solid(lumpyPath(x, y, r * 1.2, r * 0.6, rand, 20), '#262a48', 3);
      art.solid(ellipsePath(x - r * 0.3, y - r * 0.45, r * 0.5, r * 0.12), '#353a62', 0);
      giantAnemone(art, x + r * 0.1, y - r * 0.5, 38 + rand() * 10, 'jade');
    });
  }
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
  side.addColorStop(0, '#6a6c98');
  side.addColorStop(1, '#3e3e66');
  art.solid(lumpyPath(x, y - 6, 140, 38, rand, 14), side, 3);
  art.solid(lumpyPath(x - 6, y - 30, 112, 22, rand, 12), '#8a8ab4', 2.4);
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
  // A dense clump of sheets, just a few slivers apart, so the door behind only peeks
  // through here and there.
  for (let k = 0; k < 11; k++) {
    const bx = x - 150 + k * 30 + (rand() - 0.5) * 8;
    const by = y - 6 + (k % 2) * 10 + (rand() - 0.5) * 8;
    const hgt = 120 + rand() * 60;
    const wid = 24 + rand() * 12;
    // A thin sheet, ruffled all round its edge, leaning a little.
    const lean = (rand() - 0.5) * 30;
    const p = new Path2D();
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const ruffle = 1 + Math.sin(t * 9 + k) * 0.09;
      const px = bx + Math.sin(t) * wid * ruffle + lean * (0.5 - 0.5 * Math.cos(t));
      const py = by - hgt * (0.5 - 0.5 * Math.cos(t)) * ruffle;
      if (i === 0) p.moveTo(px, py);
      else p.lineTo(px, py);
    }
    p.closePath();
    art.solid(p, ['#4fae7a', '#62c08a', '#58b882'][k % 3] ?? '#4fae7a', 2.2);
    const vein = new Path2D();
    vein.moveTo(bx, by);
    vein.quadraticCurveTo(bx + lean * 0.4, by - hgt * 0.5, bx + lean, by - hgt * 0.9);
    art.outline(vein, 1.2, 'rgba(30, 80, 50, 0.6)');
  }
}

/**
 * A sea anemone, as a puppet drawing (units of 100 painting pixels, base at the bottom):
 * a squat pink column with a crown of fat little tentacles, or shut tight into a bud.
 */
export function anemoneDrawing(open: boolean): Drawing {
  const base = -ANEMONE_SIZE[1] / 200;
  return (pen) => {
    pen.solid(ellipse(0.04, base + 0.05, 0.46, 0.08), 'rgba(10, 14, 30, 0.35)', false);
    if (!open) {
      // Shut: a squat green dome, tentacles all tucked in.
      const bud = new Path2D();
      bud.moveTo(-0.34, base + 0.06);
      bud.quadraticCurveTo(-0.36, base + 0.4, 0, base + 0.42);
      bud.quadraticCurveTo(0.36, base + 0.4, 0.34, base + 0.06);
      bud.closePath();
      pen.solid(bud, '#3f8a5e');
      pen.solid(ellipse(0, base + 0.4, 0.12, 0.04), '#2a6a48', false);
      for (const x of [-0.2, -0.07, 0.07, 0.2])
        pen.solid(circle(x, base + 0.2, 0.025), '#6ab088', false);
      return;
    }
    pen.solid(ellipse(0, base + 0.16, 0.28, 0.14), '#3f7a5a');
    const cy = base + 0.36;
    const n = 22;
    const order = Array.from({ length: n }, (_, i) => i).sort(
      (a, b) => Math.sin((a / n) * Math.PI * 2) - Math.sin((b / n) * Math.PI * 2),
    );
    for (const i of order) {
      const a = (i / n) * Math.PI * 2;
      const ox = Math.cos(a);
      const oy = Math.sin(a) * 0.45;
      const angle = Math.atan2(oy, ox);
      pen.solid(
        ellipse(ox * 0.34, cy + oy * 0.34, 0.11, 0.035, angle),
        i % 3 === 0 ? '#62d29a' : i % 3 === 1 ? '#4fc08a' : '#3aa878',
      );
    }
    pen.solid(ellipse(0, cy, 0.27, 0.12), '#a8e6c8');
    pen.solid(ellipse(0, cy, 0.06, 0.025), '#2f8a68', false);
  };
}

/** Giant kelp at the back, swaying up toward the light; one strand wears a lanyard. */
function drawKelp(art: Art): void {
  const { rand } = art;
  for (const [x0, count] of [
    [140, 3],
    [1880, 2],
    [3380, 4],
  ] as const) {
    for (let k = 0; k < count; k++) {
      const x = x0 + k * 46 + (rand() - 0.5) * 20;
      const top = 120 + rand() * 120;
      const p = new Path2D();
      p.moveTo(x - 8, 520);
      for (let y = 520; y >= top; y -= 40) p.lineTo(x - 8 + Math.sin(y / 60 + k) * 18, y);
      for (let y = top; y <= 520; y += 40) p.lineTo(x + 8 + Math.sin(y / 60 + k) * 18, y);
      p.closePath();
      art.solid(p, k % 2 ? '#8a9a4a' : '#a0aa58', 2);
      // Little gas floats along it.
      for (let y = top + 50; y < 500; y += 90) {
        art.solid(ellipsePath(x + 14 + Math.sin(y / 60 + k) * 18, y, 9, 7), '#c4c070', 1.6);
      }
    }
  }
  // The lanyard: a badge on a cord, on the tallest strand at the far right.
  const [kx, ky] = KELP;
  const cord = new Path2D();
  cord.moveTo(kx - 20, ky - 120);
  cord.lineTo(kx, ky - 60);
  cord.lineTo(kx + 20, ky - 120);
  art.outline(cord, 2);
  const badge = new Path2D();
  badge.roundRect(kx - 22, ky - 64, 44, 32, 5);
  art.solid(badge, '#f6efe2', 2);
  sign(art, kx, ky - 48, 'KELP', 13);
}

/** The notice board: a cork board on a post, flyers pinned all over it. */
function drawNoticeBoard(art: Art): void {
  const [x, y] = NOTICE_BOARD;
  const post = new Path2D();
  post.rect(x - 6, y - 120, 12, 120);
  art.solid(post, '#a77d55', 2.4);
  const board = new Path2D();
  board.roundRect(x - 90, y - 230, 180, 130, 10);
  art.solid(board, '#c89a62', 3);
  const flyers: [number, number, number, string][] = [
    [-50, -195, -0.1, '#f6efe2'],
    [10, -200, 0.08, '#f4e08a'],
    [55, -160, -0.06, '#c8e6f0'],
    [-40, -140, 0.1, '#f4c0c8'],
    [20, -132, -0.04, '#f6efe2'],
  ];
  for (const [dx, dy, rot, color] of flyers) {
    const f = new Path2D();
    const cx = x + dx;
    const cy = y + dy;
    const c = Math.cos(rot);
    const sn = Math.sin(rot);
    const pts: [number, number][] = [
      [-24, -18],
      [24, -18],
      [24, 18],
      [-24, 18],
    ];
    pts.forEach(([px, py], i) => {
      const rx = cx + px * c - py * sn;
      const ry = cy + px * sn + py * c;
      if (i === 0) f.moveTo(rx, ry);
      else f.lineTo(rx, ry);
    });
    f.closePath();
    art.solid(f, color, 1.6);
    art.solid(ellipsePath(cx, cy - 15, 3, 3), '#d0505a', 1);
  }
  sign(art, x, y - 244, 'NOTICES', 18);
}

/** The limpet's rock, with its reserved spot painted on. */
function drawLimpetRock(art: Art): void {
  const { rand } = art;
  const [x, y] = LIMPET;
  art.solid(ellipsePath(x + 20, y + 34, 120, 22), 'rgba(60, 50, 40, 0.3)', 0);
  art.solid(lumpyPath(x, y + 10, 110, 34, rand, 12), '#5a5888', 3);
  art.solid(lumpyPath(x - 4, y - 12, 84, 18, rand, 10), '#e8c860', 2);
  // RESERVED, stencilled on the rock beside it.
  sign(art, x + 4, y + 22, 'RESERVED', 17);
}

/** CAUTION: WET FLOOR. Underwater. */
function drawWetFloor(art: Art): void {
  const [x, y] = WET_FLOOR;
  const a = new Path2D();
  a.moveTo(x - 34, y);
  a.lineTo(x - 18, y - 110);
  a.lineTo(x + 18, y - 110);
  a.lineTo(x + 34, y);
  a.closePath();
  art.solid(a, '#f4d24a', 3);
  sign(art, x, y - 84, 'CAUTION', 13);
  sign(art, x, y - 62, 'WET', 15);
  sign(art, x, y - 44, 'FLOOR', 15);
  art.solid(ellipsePath(x, y - 18, 8, 10), '#4a8ad8', 1.6);
}

/** The mussel bed's rock (the mussels themselves are alive), and its sign. */
function drawMusselRock(art: Art): void {
  const { rand } = art;
  const [x, y] = MUSSEL_BED;
  art.solid(ellipsePath(x + 20, y + 14, 200, 30), 'rgba(60, 50, 40, 0.3)', 0);
  art.solid(lumpyPath(x, y - 20, 190, 70, rand, 16), '#4f4c80', 3);
  art.solid(lumpyPath(x - 10, y - 70, 150, 30, rand, 12), '#6a68a0', 2);
  const board = new Path2D();
  board.roundRect(x - 100, y - 210, 200, 56, 10);
  art.solid(board, '#f4ead2', 3);
  sign(art, x, y - 190, 'OPEN PLAN', 20);
  sign(art, x, y - 168, 'please filter quietly', 13);
}

/** A huddle of purple sea urchins: the reef's stress balls. */
function drawUrchins(art: Art): void {
  const [x, y] = URCHINS;
  for (const [dx, dy, r] of [
    [-40, 0, 26],
    [10, 10, 32],
    [55, -4, 22],
  ] as const) {
    const cx = x + dx;
    const cy = y + dy - r;
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * Math.PI * 2;
      const spine = new Path2D();
      spine.moveTo(cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7);
      spine.lineTo(cx + Math.cos(a) * r * 1.5, cy + Math.sin(a) * r * 1.4);
      art.outline(spine, 2, '#4a2a5a');
    }
    art.solid(ellipsePath(cx, cy, r, r * 0.9), '#7a4a9a', 2.4);
  }
}

/** A rock with periwinkle snails on their commute, leaving trails. */
function drawSnailRock(art: Art): void {
  const { rand } = art;
  const [x, y] = SNAILS;
  art.solid(ellipsePath(x + 20, y + 40, 150, 26), 'rgba(60, 50, 40, 0.3)', 0);
  art.solid(lumpyPath(x, y, 140, 50, rand, 14), '#5a5888', 3);
  for (let k = 0; k < 5; k++) {
    const sx = x - 90 + k * 42;
    const sy = y - 20 + Math.sin(k) * 8;
    const trail = new Path2D();
    trail.moveTo(sx - 30, sy + 6);
    trail.quadraticCurveTo(sx - 15, sy + 2, sx - 6, sy + 4);
    art.outline(trail, 1.6, 'rgba(255, 255, 255, 0.7)');
    art.solid(ellipsePath(sx, sy, 10, 8), k % 2 ? '#5a4a3a' : '#7a5a3a', 1.6);
  }
}

/** The pistol shrimp's burrow in the sand. */
function drawBurrow(art: Art): void {
  const [x, y] = SHRIMP;
  art.solid(ellipsePath(x - 30, y + 2, 44, 14), '#7a6040', 2);
  art.solid(ellipsePath(x - 30, y + 4, 30, 8), '#3a2c26', 0);
}

/** A nudibranch: a sea slug in loud colours, frilly with stolen stingers. */
function drawNudibranch(art: Art): void {
  const [x, y] = NUDIBRANCH;
  const body = new Path2D();
  body.moveTo(x - 50, y);
  body.quadraticCurveTo(x - 40, y - 26, x, y - 22);
  body.quadraticCurveTo(x + 44, y - 20, x + 52, y);
  body.closePath();
  art.solid(body, '#8a5ad8', 2.4);
  for (let k = 0; k < 8; k++) {
    const cx = x - 34 + k * 10;
    art.solid(
      ellipsePath(cx, y - 28 - (k % 2) * 6, 5, 11, (k - 4) * 0.12),
      k % 2 ? '#f4a040' : '#f6e05a',
      1.4,
    );
  }
  for (const dx of [-44, -36]) {
    const horn = new Path2D();
    horn.moveTo(x + dx, y - 14);
    horn.lineTo(x + dx - 8, y - 34);
    art.outline(horn, 3, '#e05050');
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
