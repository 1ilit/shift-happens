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
import { lane, type Lane, type Vec } from './paths';
import { barnacles, corallineSprig, giantAnemone, mussels } from './tidepool-env';

/**
 * Shell Realty (a side area of the tide pool, through the hollow behind the sea lettuce):
 * a cave office, lit green by daylight through the lettuce at the door. A listings board
 * of shells for lease, rock shelves of display shells, the realtor's desk, a queue of
 * hermit crabs, and in the far corner, under a shaft of light from a crack in the roof,
 * the corner unit.
 */

export const REALTY_SIZE = { width: 2200, height: 1080 } as const;

export const REALTY_LANES: readonly Lane[] = [
  lane(
    [
      [0, 850],
      [600, 830],
      [1200, 845],
      [1800, 830],
      [2200, 840],
    ],
    120,
  ),
];

/** In through the lettuce, from the left edge. */
export const REALTY_ENTRY: { from: Vec; to: Vec } = { from: [-60, 850], to: [260, 840] };

/** Where things are. */
export const LISTINGS: Vec = [620, 470];
export const SHELVES: Vec = [1060, 560];
export const DESK: Vec = [1400, 700];
export const SHELLY: Vec = [1195, 712];
/** The queue's shells, biggest (the empty corner unit) first, in the far right corner. */
export const REALTY_SLOTS: readonly { at: Vec; size: number }[] = [
  { at: [2010, 700], size: 1.9 },
  { at: [1880, 704], size: 1.5 },
  { at: [1775, 707], size: 1.25 },
  { at: [1690, 706], size: 1.05 },
  { at: [1620, 704], size: 0.88 },
];
export const SKYLIGHT: Vec = [2010, 160];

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

function seeded(seed: number): () => number {
  let v = seed;
  return () => {
    v = (v * 16807) % 2147483647;
    return v / 2147483647;
  };
}

export function drawRealtyLayout(): Layout {
  const art = createArt(REALTY_SIZE, 131);
  const { fill: ctx } = art;
  const { width: w, height: h } = REALTY_SIZE;

  // The cave: dark violet rock all round.
  ctx.fillStyle = '#2a2a4c';
  ctx.fillRect(0, 0, w, h);
  art.withRand(seeded(1), () => drawWalls(art));
  art.withRand(seeded(2), () => drawDoorLight(art));
  art.withRand(seeded(3), () => drawSkylight(art));
  art.withRand(seeded(4), () => drawFloor(art));
  drawLanes(art, REALTY_LANES, {
    bands: ['#6c6888', '#8e86a0', '#a094a6', '#aea2ae'],
    border: '#3a3660',
    ripple: 'rgba(80, 70, 100, 0.35)',
    ripples: 60,
  });
  const things: { y: number; draw: () => void }[] = [
    { y: LISTINGS[1] + 160, draw: () => drawListings(art) },
    { y: SHELVES[1] + 20, draw: () => art.withRand(seeded(5), () => drawShelves(art)) },
    { y: DESK[1], draw: () => drawDesk(art) },
  ];
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);
  drawLaneEdgeStones(art, REALTY_LANES, '#4a4670');
  art.withRand(seeded(6), () => drawFront(art));
  drawVignette(art, 0.55, 0.4, 0.45);
  return art.layout;
}

/** The back wall: rounded rock, hazy, with a little life on it. */
function drawWalls(art: Art): void {
  const { rand } = art;
  const { width: w } = REALTY_SIZE;
  art.lineColor = '#22244a';
  for (let x = -40; x < w + 80; x += 140 + rand() * 80) {
    const r = 120 + rand() * 60;
    art.solid(
      lumpyPath(x, 330 + rand() * 60, r, 260, rand, 20),
      rand() > 0.5 ? '#45426e' : '#4b4876',
      2.2,
    );
  }
  // A low roof, darker.
  const roof = new Path2D();
  roof.moveTo(-20, -20);
  roof.lineTo(w + 20, -20);
  for (let x = w + 20; x >= -20; x -= 50) roof.lineTo(x, 90 + Math.sin(x / 130) * 30 + rand() * 12);
  roof.closePath();
  art.solid(roof, '#22223e', 3);
  for (let x = 80; x < w; x += 200 + rand() * 120) mussels(art, x, 620 + rand() * 20, 100, 24, 8);
  barnacles(art, 860, 330, 80, 10);
  barnacles(art, 1640, 300, 70, 8);
  art.lineColor = GRAPHITE;
}

/** The doorway on the left: daylight through the sea lettuce, everything near it green. */
function drawDoorLight(art: Art): void {
  const { fill: ctx, rand } = art;
  const glow = ctx.createRadialGradient(60, 620, 20, 60, 620, 560);
  glow.addColorStop(0, 'rgba(170, 240, 170, 0.75)');
  glow.addColorStop(0.5, 'rgba(110, 200, 140, 0.25)');
  glow.addColorStop(1, 'rgba(110, 200, 140, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 100, 640, 900);
  // The lettuce, seen from inside: backlit sheets across the opening.
  for (let k = 0; k < 5; k++) {
    const bx = 30 + k * 40 + (rand() - 0.5) * 10;
    const hgt = 260 + rand() * 120;
    const p = new Path2D();
    for (let i = 0; i <= 24; i++) {
      const t = (i / 24) * Math.PI * 2;
      const ruffle = 1 + Math.sin(t * 9 + k) * 0.08;
      const px = bx + Math.sin(t) * 46 * ruffle;
      const py = 760 - hgt * (0.5 - 0.5 * Math.cos(t)) * ruffle;
      if (i === 0) p.moveTo(px, py);
      else p.lineTo(px, py);
    }
    p.closePath();
    art.solid(p, k % 2 ? 'rgba(130, 220, 140, 0.8)' : 'rgba(160, 235, 160, 0.8)', 2);
  }
}

/** A crack in the roof over the far corner, and the shaft of light through it. */
function drawSkylight(art: Art): void {
  const { fill: ctx } = art;
  const [x, y] = SKYLIGHT;
  const crack = new Path2D();
  crack.moveTo(x - 60, y - 70);
  crack.lineTo(x - 20, y - 40);
  crack.lineTo(x + 30, y - 60);
  crack.lineTo(x + 70, y - 80);
  crack.lineTo(x + 40, y - 100);
  crack.lineTo(x - 10, y - 80);
  crack.closePath();
  art.solid(crack, '#e6f8f0', 2.4);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const beam = ctx.createLinearGradient(0, y - 60, 0, 760);
  beam.addColorStop(0, 'rgba(255, 250, 220, 0.6)');
  beam.addColorStop(1, 'rgba(255, 250, 220, 0.05)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - 50, y - 60);
  ctx.lineTo(x + 60, y - 70);
  ctx.lineTo(x + 170, 760);
  ctx.lineTo(x - 150, 760);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** The floor: dark gravel, a little life at the edges. */
function drawFloor(art: Art): void {
  const { fill: ctx, rand } = art;
  const { width: w, height: h } = REALTY_SIZE;
  const g = ctx.createLinearGradient(0, 600, 0, h);
  g.addColorStop(0, '#36385e');
  g.addColorStop(1, '#25264a');
  const floor = new Path2D();
  floor.moveTo(-20, 640);
  for (let x = -20; x <= w + 20; x += 60) floor.lineTo(x, 640 + Math.sin(x / 140) * 10);
  floor.lineTo(w + 20, h + 20);
  floor.lineTo(-20, h + 20);
  floor.closePath();
  art.solid(floor, g, 0);
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = rand() < 0.7 ? '#40446e' : '#4c507c';
    ctx.beginPath();
    ctx.ellipse(
      rand() * w,
      640 + rand() * (h - 640),
      2 + rand() * 4,
      1.5 + rand() * 2.5,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
}

/** The listings board: shells for lease, each with a little price tag. */
function drawListings(art: Art): void {
  const [x, y] = LISTINGS;
  const board = new Path2D();
  board.roundRect(x - 190, y - 120, 380, 240, 12);
  art.solid(board, '#c89a62', 3);
  const head = new Path2D();
  head.roundRect(x - 190, y - 120, 380, 44, 12);
  art.solid(head, '#e8c860', 3);
  sign(art, x, y - 98, 'SHELL REALTY · LISTINGS', 22);
  const cards: [number, number, string, string, number][] = [
    [-120, -20, '1 whorl, cosy', 'NEEDS WORK', 0.7],
    [0, -20, '3 whorls, spiral', 'SEA VIEW', 1],
    [120, -20, 'studio, no door', 'HOLE', 0.6],
    [-60, 70, 'conch, 4 rooms', 'SOLD', 1.2],
    [60, 70, 'corner unit', 'AVAILABLE', 1.4],
  ];
  for (const [dx, dy, line1, line2, s] of cards) {
    const cx = x + dx;
    const cy = y + dy;
    const card = new Path2D();
    card.rect(cx - 52, cy - 38, 104, 76);
    art.solid(card, '#f4ead2', 1.8);
    art.solid(ellipsePath(cx, cy - 14, 14 * s, 11 * s), '#e8c49a', 1.4);
    sign(art, cx, cy + 12, line1, 12);
    sign(art, cx, cy + 27, line2, 12);
    if (line2 === 'SOLD') {
      const slash = new Path2D();
      slash.moveTo(cx - 48, cy + 34);
      slash.lineTo(cx + 48, cy - 34);
      art.outline(slash, 3, '#d0505a');
    }
  }
  const post = new Path2D();
  post.rect(x - 8, y + 120, 16, 40);
  art.solid(post, '#a77d55', 2.4);
}

/** Rock shelves, with empty shells on show. */
function drawShelves(art: Art): void {
  const { rand } = art;
  const [x, y] = SHELVES;
  for (let row = 0; row < 3; row++) {
    const sy = y - row * 110;
    const ledge = new Path2D();
    ledge.moveTo(x - 160, sy);
    ledge.quadraticCurveTo(x, sy - 16, x + 160, sy);
    ledge.lineTo(x + 150, sy + 22);
    ledge.quadraticCurveTo(x, sy + 8, x - 150, sy + 22);
    ledge.closePath();
    art.solid(ledge, '#5a5888', 2.4);
    for (let k = 0; k < 3; k++) {
      const sx = x - 100 + k * 100 + (rand() - 0.5) * 20;
      const s = 0.6 + rand() * 0.6;
      const shell = new Path2D();
      shell.moveTo(sx - 26 * s, sy - 4);
      shell.quadraticCurveTo(sx - 30 * s, sy - 44 * s, sx - 4 * s, sy - 50 * s);
      shell.quadraticCurveTo(sx + 26 * s, sy - 50 * s, sx + 28 * s, sy - 20 * s);
      shell.quadraticCurveTo(sx + 28 * s, sy - 4, sx, sy - 4);
      shell.closePath();
      art.solid(shell, rand() > 0.5 ? '#efe0c8' : '#e8c49a', 2);
      const spiral = new Path2D();
      spiral.arc(sx - 4 * s, sy - 26 * s, 10 * s, 0, Math.PI * 1.6);
      art.outline(spiral, 1.4);
      // A little price tag on a string.
      const tag = new Path2D();
      tag.rect(sx + 12 * s, sy - 22, 18, 12);
      art.solid(tag, '#f4ead2', 1.2);
    }
  }
  corallineSprig(art, x + 180, y + 10, 70);
}

/** The realtor's desk: a flat rock, a shell phone, a stack of contracts, a nameplate. */
function drawDesk(art: Art): void {
  const { rand } = art;
  const [x, y] = DESK;
  art.solid(ellipsePath(x + 20, y + 10, 170, 26), 'rgba(10, 14, 30, 0.35)', 0);
  const side = new Path2D();
  side.moveTo(x - 150, y);
  side.lineTo(x - 140, y - 70);
  side.quadraticCurveTo(x, y - 88, x + 140, y - 70);
  side.lineTo(x + 150, y);
  side.quadraticCurveTo(x, y + 14, x - 150, y);
  side.closePath();
  art.solid(side, '#5e5a8c', 3);
  art.solid(lumpyPath(x, y - 74, 136, 18, rand, 10), '#7a76a8', 2.4);
  // Contracts, a shell phone, a nameplate.
  const stack = new Path2D();
  stack.rect(x - 110, y - 98, 50, 22);
  art.solid(stack, '#f4ead2', 1.6);
  art.solid(ellipsePath(x + 90, y - 84, 22, 12), '#e8c49a', 1.6);
  const plate = new Path2D();
  plate.rect(x - 60, y - 54, 120, 26);
  art.solid(plate, '#e8c860', 2);
  sign(art, x, y - 41, 'SHELLY · REALTOR', 13);
}

/** A couple of anemone colonies along the front edge, and dark rocks framing it. */
function drawFront(art: Art): void {
  const { rand } = art;
  for (const [x, y, r] of [
    [140, 1150, 200],
    [1100, 1180, 160],
    [2100, 1150, 200],
  ] as const) {
    art.group(1e6, () => {
      art.solid(lumpyPath(x, y, r * 1.2, r * 0.6, rand, 20), '#1e2040', 3);
      giantAnemone(art, x + r * 0.1, y - r * 0.5, 36, 'jade');
    });
  }
}
