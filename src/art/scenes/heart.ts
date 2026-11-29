import {
  createArt,
  drawForeground,
  drawLaneEdgeStones,
  drawLanes,
  drawVignette,
  ellipsePath,
  lumpyPath,
  type Art,
  type Layout,
} from './kit';
import { lane, type Lane, type Vec } from './paths';

/**
 * Inside the fish's heart (side area of the bloodstream). A fish heart is one tube folded
 * into an S, four chambers in a row, so it's laid out on two levels:
 *
 * - Upper level, at the back, on the left: the sinus venosus, a thin-walled sac the big
 *   veins open into (the two ducts of Cuvier, and one from the liver); through the little
 *   sinoatrial valve, the atrium, a bigger thin chamber with ridges of muscle inside.
 * - Down a ramp through the atrioventricular valve, the lower level at the front: the
 *   ventricle, the big pump. A compact outer wall, and inside all spongy muscle, threaded
 *   with blood (in fish that's how the heart wall is fed).
 * - Up a ramp through the bulboventricular valve, the upper level again, on the right:
 *   the bulbus arteriosus, pale and elastic, a shock absorber for each beat, and at its
 *   end the way out to the gills.
 *
 * No signs: the rooms say what they are.
 */

export const HEART_SIZE = { width: 3000, height: 1080 } as const;

const UPPER_LEFT = lane(
  [
    [0, 735],
    [380, 705],
    [760, 740],
    [1150, 710],
    [1440, 735],
  ],
  88,
);
/**
 * The ventricle is a room: its floor opens out wide, front to back, so you can walk all
 * round it. Three paths across and three down tie it together; the corridors either side
 * join it at the back.
 */
const VENTRICLE_ROOM: Lane[] = [
  lane([[1380, 735], [1520, 720], [2440, 720], [2620, 738]], 80),
  lane([[1540, 830], [2000, 845], [2440, 830]], 90),
  lane([[1580, 940], [2000, 955], [2400, 940]], 80),
  ...[1580, 2000, 2400].map((x) => lane([[x, 715], [x, 950]], 90)),
];
const UPPER_RIGHT = lane(
  [
    [2590, 740],
    [2800, 715],
    [3000, 730],
  ],
  88,
);

export const HEART_LANES: readonly Lane[] = [
  UPPER_LEFT,
  ...VENTRICLE_ROOM,
  UPPER_RIGHT,
];

/** In from the vein, at the top left (and back out that way). */
export const HEART_ENTRY: { from: Vec; to: Vec } = { from: [-60, 735], to: [220, 718] };

/** Where things are. */
export const HEART_SPOTS = {
  sinus: [360, 400] as Vec,
  cuvier: [180, 330] as Vec,
  liver: [250, 520] as Vec,
  /** Pace's nook, in the sinus wall: where his kit sits, back off the path. */
  nook: [495, 640] as Vec,
  atrium: [1080, 380] as Vec,
  ventricle: [2000, 520] as Vec,
  sponge: [1700, 620] as Vec,
  /** The big columns. */
  columns: [1980, 420] as Vec,
  bulbus: [2780, 400] as Vec,
  /** Past here, off the end of the bulbus: out to the gills. */
  outX: 2930,
} as const;

/** Where the back wall meets the floor, on each level. */
const UPPER_FOOT = 640;
/** The ventricle's back wall meets the floor at the same line: its room opens forward. */
const LOWER_FOOT = UPPER_FOOT;

export function drawHeartLayout(): Layout {
  const art = createArt(HEART_SIZE, 131);
  const { fill: ctx } = art;
  const { width: w, height: h } = HEART_SIZE;

  // Heart muscle all round: dark crimson, a little warmer low down.
  const deep = ctx.createLinearGradient(0, 0, 0, h);
  deep.addColorStop(0, '#3a0a16');
  deep.addColorStop(0.5, '#7a1a2e');
  deep.addColorStop(1, '#a83448');
  ctx.fillStyle = deep;
  ctx.fillRect(0, 0, w, h);
  drawFibres(art);

  drawLumen(art);
  drawSinus(art);
  drawNook(art);
  drawAtrium(art);
  drawVentricle(art);
  drawBulbus(art);
  drawLedges(art);
  drawCords(art);

  drawLanes(art, HEART_LANES, {
    bands: ['#c86a72', '#d47c82', '#de8e90', '#e8a0a0'],
    border: '#5a1424',
    ripple: 'rgba(120, 30, 50, 0.3)',
    ripples: 90,
  });
  drawLaneEdgeStones(art, HEART_LANES, '#8a2e40');
  drawForeground(
    art,
    [
      [-40, 1150, 200],
      [3040, 1140, 220],
    ],
    '#4a0e1c',
  );
  drawVignette(art, 0.5, 0.45, 0.34);
  return art.layout;
}

/** Heart muscle fibres, sweeping in long curves through everything. */
function drawFibres(art: Art): void {
  const { rand } = art;
  for (let i = 0; i < 70; i++) {
    const x = rand() * art.width;
    const y = 30 + rand() * 1000;
    const fibre = new Path2D();
    fibre.moveTo(x - 160, y + 30);
    fibre.quadraticCurveTo(x, y - 40 - rand() * 30, x + 160, y + 20);
    art.outline(fibre, 2 + rand() * 2, 'rgba(40, 6, 16, 0.3)');
  }
}

/** The chambers, left to right: where each spans, how high its roof domes, its floor. */
const CHAMBER_DOMES = [
  { x0: -40, x1: 740, roof: 200, foot: UPPER_FOOT },
  { x0: 770, x1: 1420, roof: 130, foot: UPPER_FOOT },
  { x0: 1470, x1: 2490, roof: 70, foot: LOWER_FOOT },
  { x0: 2540, x1: 3040, roof: 180, foot: UPPER_FOOT },
] as const;

/** The inside's floor at x: the upper level, the ramp down, the ventricle, the ramp up. */
function floorAt(x: number): number {
  const ramp = (a: number, b: number, from: number, to: number): number =>
    from + (to - from) * Math.min(1, Math.max(0, (x - a) / (b - a)));
  if (x < 1380) return UPPER_FOOT;
  if (x < 1620) return ramp(1380, 1620, UPPER_FOOT, LOWER_FOOT);
  if (x < 2380) return LOWER_FOOT;
  if (x < 2620) return ramp(2380, 2620, LOWER_FOOT, UPPER_FOOT);
  return UPPER_FOOT;
}

/**
 * The inside's roof at x: a dome over each chamber, pinched in to a waist (a passage)
 * where one chamber gives onto the next, at the valves.
 */
export function roofAt(x: number): number {
  let top = floorAt(x) - 210;
  for (const c of CHAMBER_DOMES) {
    const mid = (c.x0 + c.x1) / 2;
    const half = (c.x1 - c.x0) / 2 + 50;
    const k = (x - mid) / half;
    if (Math.abs(k) >= 1) continue;
    top = Math.min(top, c.foot - (c.foot - c.roof) * Math.sqrt(1 - k * k));
  }
  return top;
}

/**
 * The inside of the heart: one continuous tube from end to end, the way a fish heart is
 * one tube folded into an S. Its roof domes up over each chamber and pinches in at each
 * valve; its floor steps down into the ventricle and back up. A thick wall of muscle all
 * round; dark blood inside, going pale where it turns into the elastic bulbus.
 */
function drawLumen(art: Art): void {
  const { fill: ctx } = art;
  const w = art.width;
  const tube = new Path2D();
  tube.moveTo(-40, floorAt(-40));
  for (let x = -40; x <= w + 40; x += 16) tube.lineTo(x, roofAt(x));
  for (let x = w + 40; x >= -40; x -= 16) tube.lineTo(x, floorAt(x) + 4);
  tube.closePath();
  // The compact wall: a thick rim of muscle round the whole tube.
  art.outline(tube, 34, '#8e2234');
  const blood = ctx.createLinearGradient(0, 0, w, 0);
  blood.addColorStop(0, '#480c1c');
  blood.addColorStop(0.26, '#52101f');
  blood.addColorStop(0.48, '#3c0814');
  blood.addColorStop(0.8, '#420a18');
  blood.addColorStop(0.86, '#c8909a');
  blood.addColorStop(1, '#dcaab0');
  art.solid(tube, blood, 4);
}

/**
 * The sinus venosus: a thin-walled sac, dark and quiet. Big veins open into its back:
 * the two ducts of Cuvier, high up, and the hepatic vein from the liver, low down.
 */
function drawSinus(art: Art): void {
  // Thin wall: you can see faint blood vessels through it.
  for (let i = 0; i < 6; i++) {
    const vessel = new Path2D();
    vessel.moveTo(60 + i * 110, 260 + (i % 2) * 40);
    vessel.quadraticCurveTo(100 + i * 110, 360, 70 + i * 110, 520);
    art.outline(vessel, 2.4, 'rgba(160, 60, 80, 0.45)');
  }
  // The ducts of Cuvier: two big pipe mouths, high on the left.
  for (const [x, y] of [
    [140, 330],
    [270, 300],
  ] as const) {
    art.solid(ellipsePath(x, y, 62, 46), '#8a2438', 3);
    art.solid(ellipsePath(x + 4, y + 6, 44, 32), '#1e040a', 2);
  }
  // The hepatic vein, from the liver: a smaller mouth, low and to the right.
  art.solid(ellipsePath(250, 520, 46, 34), '#7a3a2a', 3);
  art.solid(ellipsePath(254, 526, 30, 22), '#1e040a', 2);
}

/**
 * Pace's nook: an alcove hollowed into the sinus wall, a low stage at its foot (a lip of
 * muscle), and a speaker stack either side. His kit sits in it, back off the path.
 */
function drawNook(art: Art): void {
  const [x, foot] = HEART_SPOTS.nook;
  const half = 170;
  const top = foot - 330;
  const alcove = new Path2D();
  alcove.moveTo(x - half, foot);
  alcove.lineTo(x - half, top + 110);
  alcove.quadraticCurveTo(x - half, top, x, top);
  alcove.quadraticCurveTo(x + half, top, x + half, top + 110);
  alcove.lineTo(x + half, foot);
  alcove.closePath();
  // A rim of muscle round it, then the hollow, darker at the back.
  art.outline(alcove, 26, '#8a2234');
  art.solid(alcove, '#2a0610', 3);
  art.solid(ellipsePath(x, foot - 120, half * 0.7, 150), '#1a0408', 0);
  // The stage: a low lip across the front.
  const stage = new Path2D();
  stage.roundRect(x - half - 10, foot - 26, half * 2 + 20, 34, 12);
  art.solid(stage, '#a83448', 3);
  // Speaker stacks, either side: two boxes each, round cones.
  for (const side of [-1, 1]) {
    const sx = x + side * (half - 46);
    for (const [dy, h] of [
      [-30, 70],
      [-104, 70],
    ] as const) {
      const box = new Path2D();
      box.roundRect(sx - 34, foot + dy - h, 68, h, 6);
      art.solid(box, '#2e2a34', 2.4);
      art.solid(ellipsePath(sx, foot + dy - h / 2, 22, 22), '#4a4552', 2);
      art.solid(ellipsePath(sx, foot + dy - h / 2, 8, 8), '#1e1a24', 0);
    }
  }
}

/** The atrium: a bigger chamber, thin-walled, ridges of muscle running down inside it. */
function drawAtrium(art: Art): void {
  const { rand } = art;
  for (let i = 0; i < 11; i++) {
    const x = 820 + i * 55 + (rand() - 0.5) * 16;
    const ridge = new Path2D();
    ridge.moveTo(x, roofAt(x) + 8);
    ridge.quadraticCurveTo(x + 14, (roofAt(x) + UPPER_FOOT) / 2, x - 6, UPPER_FOOT - 10);
    art.outline(ridge, 13, '#2e0810');
    art.outline(ridge, 8, '#a83246');
  }
}

/**
 * The ventricle: the big pump, down at the front. Its wall is spongy all round the roof
 * and down the sides: a thick band of muscle riddled with small pockets of blood, like a
 * honeycomb (in fish that's how the heart muscle gets fed, from the blood soaking
 * through). The open space in the middle is where the blood gets squeezed.
 */
function drawVentricle(art: Art): void {
  const { rand } = art;
  const x0 = 1480;
  const x1 = 2480;
  const depth = (x: number): number => {
    // Thick under the roof; thicker still down the two sides.
    const edge = Math.min(x - x0, x1 - x);
    return 150 + Math.max(0, 140 - edge) * 3.2;
  };
  const sponge = new Path2D();
  sponge.moveTo(x0, roofAt(x0));
  for (let x = x0; x <= x1; x += 12) sponge.lineTo(x, roofAt(x));
  for (let x = x1; x >= x0; x -= 12) sponge.lineTo(x, Math.min(LOWER_FOOT - 4, roofAt(x) + depth(x)));
  sponge.closePath();
  art.solid(sponge, '#a42c42', 2);
  // The pockets: many small hollows, packed in, biggest towards the open middle.
  for (let i = 0; i < 260; i++) {
    const x = x0 + 10 + rand() * (x1 - x0 - 20);
    const inner = Math.min(LOWER_FOOT - 10, roofAt(x) + depth(x));
    const y = roofAt(x) + 14 + rand() * (inner - roofAt(x) - 22);
    const toward = (y - roofAt(x)) / (inner - roofAt(x));
    const r = 7 + toward * 14 + rand() * 6;
    art.solid(lumpyPath(x, y, r, r * 0.75, rand, 7), '#3a0814', 1.2);
  }
  // A few big columns of muscle, roof to floor, holding it all together.
  for (const cx of [1720, 2240]) {
    const column = new Path2D();
    column.moveTo(cx, roofAt(cx) + 120);
    column.quadraticCurveTo(cx + 26, (roofAt(cx) + LOWER_FOOT) / 2 + 40, cx - 8, LOWER_FOOT - 6);
    art.outline(column, 40, '#2a0610');
    art.outline(column, 32, '#a42c42');
  }
}

/**
 * The bulbus arteriosus: pale and elastic (mostly stretchy fibres, not muscle), ridged
 * along its length, its far end opening onto the way out to the gills.
 */
function drawBulbus(art: Art): void {
  const { fill: ctx } = art;
  for (let k = 0; k < 7; k++) {
    const x = 2600 + k * 60;
    const ridge = new Path2D();
    ridge.moveTo(x, roofAt(x) + 10);
    ridge.quadraticCurveTo(x + 18, (roofAt(x) + UPPER_FOOT) / 2, x + 4, UPPER_FOOT - 10);
    art.outline(ridge, 6, 'rgba(250, 228, 226, 0.7)');
  }
  // The way out: the sea-green of the gills, glowing at the end.
  const out = ctx.createRadialGradient(2960, 420, 10, 2960, 420, 160);
  out.addColorStop(0, 'rgba(190, 245, 235, 0.95)');
  out.addColorStop(1, 'rgba(90, 170, 170, 0)');
  ctx.fillStyle = out;
  ctx.fill(ellipsePath(2960, 420, 150, 220));
}

/** The drop from the upper levels down to the ventricle: muscle, with a dark lip. */
function drawLedges(art: Art): void {
  const { rand } = art;
  for (const [x0, x1] of [
    [-40, 1480],
    [2480, 3040],
  ] as const) {
    const ledge = new Path2D();
    ledge.moveTo(x0, 790);
    for (let x = x0; x <= x1; x += 40) ledge.lineTo(x, 790 + Math.sin(x / 90) * 6);
    ledge.lineTo(x1, 1100);
    ledge.lineTo(x0, 1100);
    ledge.closePath();
    art.solid(ledge, '#6a1424', 3);
    for (let i = 0; i < 16; i++) {
      const x = x0 + rand() * (x1 - x0);
      const fibre = new Path2D();
      fibre.moveTo(x - 80, 860 + rand() * 180);
      fibre.quadraticCurveTo(x, 840 + rand() * 180, x + 80, 870 + rand() * 180);
      art.outline(fibre, 2.4, 'rgba(30, 4, 12, 0.35)');
    }
  }
}

/**
 * The heartstrings: thin cords from the top of each big column up to the rim where the
 * ventricle meets the next chamber (in a heart, cords like these hold the valves).
 */
function drawCords(art: Art): void {
  for (const [cx, rimX] of [
    [1720, 1500],
    [2240, 2460],
  ] as const) {
    const top = roofAt(cx) + 120;
    for (let k = 0; k < 4; k++) {
      const cord = new Path2D();
      cord.moveTo(cx + (k - 1.5) * 8, top + 6);
      const ex = rimX + (k - 1.5) * 14;
      cord.quadraticCurveTo((cx + ex) / 2, top - 30 - k * 6, ex, roofAt(ex) + 18);
      art.outline(cord, 2.6, 'rgba(250, 226, 216, 0.9)');
    }
  }
}

