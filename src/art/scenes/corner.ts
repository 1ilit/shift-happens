import {
  createArt,
  drawLanes,
  drawVignette,
  ellipsePath,
  lumpyPath,
  signText,
  type Art,
  type Layout,
} from './kit';
import { lane, type Lane, type Vec } from './paths';

/**
 * Inside the corner office (a side area of Scene 7, through the stromatolite's door): a
 * snug round room, its walls three and a half billion years of stripes, one layer a year.
 * The only real light comes down through the top, green-gold, through the living mat of
 * cyanobacteria still building the place. The Founder's big stone desk, its tall layered
 * chair, shelves of quarterly reports going back to the Archean, a little potted plant.
 * And on the back wall: the window. Blue sky, a big yellow sun. Painted on.
 */

export const CORNER_SIZE = { width: 2240, height: 1080 } as const;

export const CORNER_LANES: readonly Lane[] = [
  lane(
    [
      [0, 850],
      [600, 842],
      [1300, 848],
      [1900, 840],
      [2240, 846],
    ],
    120,
  ),
];

/** The door, in the back wall on the left (the middle of its sill). */
export const DOOR: Vec = [170, 700];
/** In through the door, and down into the room. */
export const CORNER_ENTRY: { from: Vec; to: Vec } = {
  from: [DOOR[0], DOOR[1] + 20],
  to: [300, 846],
};

/** The painted window on the back wall. */
export const WINDOW: Vec = [700, 390];
/** The Founder's desk (the middle of its front, at the floor). */
export const DESK: Vec = [1320, 700];
/** Where the Founder sits: on its tall chair, behind the desk. */
export const FOUNDER_SEAT: Vec = [1320, 600];
/** Where HR stands, and where you stand for the review. */
export const CORNER_HR: Vec = [1000, 820];
export const CORNER_REVIEW: Vec = [1180, 880];
/** Where you stand at the window. */
export const AT_WINDOW: Vec = [700, 830];

const RUST = '#b8683e';
const OCHRE = '#e0a464';
const CREAM = '#f4d8a8';

export function drawCornerLayout(): Layout {
  const art = createArt(CORNER_SIZE, 211);
  const { fill: ctx } = art;
  const { width: w, height: h } = CORNER_SIZE;

  // The walls: a dome of stripes, one layer a year, curving round overhead.
  ctx.fillStyle = '#c88050';
  ctx.fillRect(0, 0, w, h);
  for (let k = 0; k < 26; k++) {
    const band = new Path2D();
    const ry = 980 - k * 36;
    band.ellipse(w / 2, 1000, 1420 - k * 30, Math.max(40, ry), 0, Math.PI, Math.PI * 2);
    band.closePath();
    ctx.fillStyle = [OCHRE, '#d48c58', CREAM, RUST, '#e8b47a'][k % 5] ?? OCHRE;
    ctx.fill(band);
  }
  // The skylight: green-gold light coming down through the living mat at the top.
  const light = ctx.createRadialGradient(w / 2, 0, 20, w / 2, 0, 700);
  light.addColorStop(0, 'rgba(200, 255, 200, 0.9)');
  light.addColorStop(0.35, 'rgba(140, 220, 170, 0.45)');
  light.addColorStop(1, 'rgba(140, 220, 170, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
  art.solid(ellipsePath(w / 2, -10, 260, 70), '#6cc8b0', 3);
  art.solid(ellipsePath(w / 2, -18, 200, 44), '#c8f4d8', 0);
  // A soft beam of it falling onto the floor.
  const beam = new Path2D();
  beam.moveTo(w / 2 - 200, 40);
  beam.lineTo(w / 2 + 200, 40);
  beam.lineTo(w / 2 + 420, 900);
  beam.lineTo(w / 2 - 420, 900);
  beam.closePath();
  ctx.fillStyle = 'rgba(220, 255, 220, 0.12)';
  ctx.fill(beam);

  // The doorway, in the wall at the back left: an arch with a glimpse of sand and sky
  // outside, a step down into the room.
  const [dx, dw] = [DOOR[0], 90];
  const frame = new Path2D();
  frame.moveTo(dx - dw - 18, DOOR[1] + 10);
  frame.lineTo(dx - dw - 18, DOOR[1] - 210);
  frame.quadraticCurveTo(dx, DOOR[1] - 340, dx + dw + 18, DOOR[1] - 210);
  frame.lineTo(dx + dw + 18, DOOR[1] + 10);
  frame.closePath();
  art.solid(frame, '#8a5634', 3);
  const opening = new Path2D();
  opening.moveTo(dx - dw, DOOR[1] + 10);
  opening.lineTo(dx - dw, DOOR[1] - 200);
  opening.quadraticCurveTo(dx, DOOR[1] - 316, dx + dw, DOOR[1] - 200);
  opening.lineTo(dx + dw, DOOR[1] + 10);
  opening.closePath();
  const outside = ctx.createLinearGradient(0, DOOR[1] - 300, 0, DOOR[1]);
  outside.addColorStop(0, '#9ad4f2');
  outside.addColorStop(0.6, '#ffe8c0');
  outside.addColorStop(0.61, '#f6dc9c');
  outside.addColorStop(1, '#f0c890');
  art.solid(opening, outside, 2.4);

  // The floor: smooth sandstone, worn into a path from the door to the desk.
  const floor = new Path2D();
  floor.moveTo(-20, 700);
  floor.quadraticCurveTo(w / 2, 650, w + 20, 700);
  floor.lineTo(w + 20, h + 20);
  floor.lineTo(-20, h + 20);
  floor.closePath();
  const fg = ctx.createLinearGradient(0, 660, 0, h);
  fg.addColorStop(0, '#d8a070');
  fg.addColorStop(1, '#ecc08c');
  art.solid(floor, fg, 2.4);
  drawLanes(art, CORNER_LANES, {
    bands: ['#e2ae7c', '#eab988', '#f0c698', '#f6d4aa'],
    border: '#a8683e',
    ripple: 'rgba(150, 90, 50, 0.22)',
    ripples: 40,
  });
  // A round rug in front of the desk.
  art.solid(ellipsePath(1250, 900, 300, 60), '#5aa898', 2.4);
  art.solid(ellipsePath(1250, 900, 240, 44), '#7cc8b4', 0);
  art.solid(ellipsePath(1250, 900, 160, 28), '#f4d8a8', 0);

  const things: { y: number; draw: () => void }[] = [
    { y: 600, draw: () => drawWindow(art) },
    { y: 690, draw: () => drawShelves(art) },
    { y: 600, draw: () => drawPlaque(art) },
    // Sorted just behind the Founder sitting on it (so it never hides him).
    { y: FOUNDER_SEAT[1] - 20, draw: () => drawChair(art) },
    { y: 760, draw: () => drawDesk(art) },
    { y: 720, draw: () => drawPlant(art) },
  ];
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);
  drawVignette(art, 0.5, 0.45, 0.35);
  return art.layout;
}

/**
 * The window: a big one, in a proper frame with curtains. A blue sky, fluffy clouds, a
 * huge yellow sun with a smiley face. Painted straight onto the rock. (Look closely and
 * there are brush marks.)
 */
function drawWindow(art: Art): void {
  const [x, y] = WINDOW;
  const [ww, wh] = [360, 300];
  const frame = new Path2D();
  frame.roundRect(x - ww / 2 - 22, y - wh / 2 - 22, ww + 44, wh + 44, 14);
  art.solid(frame, '#8a5634', 3);
  const glass = new Path2D();
  glass.rect(x - ww / 2, y - wh / 2, ww, wh);
  const sky = art.fill.createLinearGradient(0, y - wh / 2, 0, y + wh / 2);
  sky.addColorStop(0, '#4aa8f0');
  sky.addColorStop(1, '#a8dcff');
  art.solid(glass, sky, 2.4);
  // A little too perfect: a round sun with a smile, two neat clouds, a green hill.
  art.solid(ellipsePath(x + 70, y - 50, 58, 58), '#ffd84a', 2.4);
  const smile = new Path2D();
  smile.arc(x + 70, y - 46, 26, 0.3, Math.PI - 0.3);
  art.outline(smile, 2.4);
  art.solid(ellipsePath(x + 52, y - 62, 5, 7), '#241d2c', 0);
  art.solid(ellipsePath(x + 88, y - 62, 5, 7), '#241d2c', 0);
  art.solid(ellipsePath(x - 90, y - 70, 50, 20), '#ffffff', 2);
  art.solid(ellipsePath(x - 110, y + 10, 40, 16), '#ffffff', 2);
  const hill = new Path2D();
  hill.moveTo(x - ww / 2, y + wh / 2);
  hill.quadraticCurveTo(x - 40, y + 40, x + ww / 2, y + wh / 2 - 30);
  hill.lineTo(x + ww / 2, y + wh / 2);
  hill.closePath();
  art.solid(hill, '#7ac860', 2);
  // Brush marks: it's paint.
  for (let k = 0; k < 6; k++) {
    const m = new Path2D();
    const bx = x - ww / 2 + 30 + k * 55;
    m.moveTo(bx, y - wh / 2 + 30 + (k % 2) * 40);
    m.lineTo(bx + 30, y - wh / 2 + 26 + (k % 2) * 40);
    art.outline(m, 1.2, 'rgba(40, 90, 150, 0.5)');
  }
  // The crossbars, and the curtains (also painted on).
  const bars = new Path2D();
  bars.moveTo(x, y - wh / 2);
  bars.lineTo(x, y + wh / 2);
  bars.moveTo(x - ww / 2, y);
  bars.lineTo(x + ww / 2, y);
  art.outline(bars, 7, '#8a5634');
  for (const side of [-1, 1]) {
    const c = new Path2D();
    const cx = x + side * (ww / 2 + 10);
    c.moveTo(cx, y - wh / 2 - 30);
    c.quadraticCurveTo(cx - side * 70, y - wh / 2 + 40, cx - side * 40, y + wh / 2 + 30);
    c.lineTo(cx + side * 30, y + wh / 2 + 30);
    c.lineTo(cx + side * 30, y - wh / 2 - 30);
    c.closePath();
    art.solid(c, '#d8506a', 2.6);
  }
  const rail = new Path2D();
  rail.rect(x - ww / 2 - 60, y - wh / 2 - 44, ww + 120, 14);
  art.solid(rail, '#e8c27e', 2.4);
}

/** Shelves of quarterly reports, going back to the Archean, one binder a quarter. */
function drawShelves(art: Art): void {
  const { rand } = art;
  const x0 = 1660;
  const x1 = 1920;
  for (const sy of [440, 560, 680]) {
    const plank = new Path2D();
    plank.rect(x0, sy, x1 - x0, 16);
    art.solid(plank, '#8a5634', 2.4);
    let bx = x0 + 10;
    while (bx < x1 - 30) {
      const bw = 20 + rand() * 10;
      const bh = 70 + rand() * 25;
      const binder = new Path2D();
      binder.rect(bx, sy - bh, bw, bh);
      art.solid(
        binder,
        ['#5a8ac8', '#d8506a', '#e8c27e', '#5aa898', '#f6efe0'][Math.floor(rand() * 5)] ??
          '#5a8ac8',
        2,
      );
      bx += bw + 3;
    }
  }
  signText(art, (x0 + x1) / 2, 712, 'Q1-Q4, 3.5 bn yrs', 18, 240);
}

/** A plaque on the wall: EMPLOYEE OF THE EON. */
function drawPlaque(art: Art): void {
  const [x, y] = [1060, 330];
  const plate = new Path2D();
  plate.roundRect(x - 110, y - 70, 220, 140, 12);
  art.solid(plate, '#8a5634', 3);
  const inner = new Path2D();
  inner.roundRect(x - 92, y - 54, 184, 108, 8);
  art.solid(inner, '#e8c27e', 2);
  signText(art, x, y - 26, 'EMPLOYEE', 20, 170);
  signText(art, x, y - 2, 'OF THE EON', 20, 170);
  signText(art, x, y + 26, 'every eon: the Founder', 13, 170);
}

/** The Founder's chair: a tall stack of stripy stone, like a little stromatolite of its own. */
function drawChair(art: Art): void {
  const [x, y] = FOUNDER_SEAT;
  for (let k = 0; k < 7; k++) {
    const layer = new Path2D();
    const half = 70 - k * 4;
    layer.roundRect(x - half, y - 40 - k * 34, half * 2, 36, 12);
    art.solid(layer, k % 2 ? OCHRE : RUST, 2.4);
  }
  art.solid(ellipsePath(x, y - 252, 54, 20), '#5aa898', 2.4);
}

/** The desk: a great slab of stone, with the Founder's things on it. */
function drawDesk(art: Art): void {
  const { rand } = art;
  const [x, y] = DESK;
  art.solid(ellipsePath(x + 20, y + 14, 320, 34), 'rgba(60, 30, 20, 0.3)', 0);
  // The front, and the top.
  const front = new Path2D();
  front.moveTo(x - 280, y - 140);
  front.lineTo(x + 280, y - 140);
  front.lineTo(x + 262, y);
  front.lineTo(x - 262, y);
  front.closePath();
  art.solid(front, '#a86a44', 3);
  const top = new Path2D();
  top.moveTo(x - 300, y - 140);
  top.lineTo(x - 270, y - 176);
  top.lineTo(x + 270, y - 176);
  top.lineTo(x + 300, y - 140);
  top.closePath();
  art.solid(top, '#d8a070', 3);
  for (let k = 0; k < 3; k++) {
    const stripe = new Path2D();
    stripe.moveTo(x - 270, y - 104 + k * 36);
    stripe.lineTo(x + 270, y - 104 + k * 36);
    art.outline(stripe, 1.4, '#7a4a2e');
  }
  // The nameplate.
  const plate = new Path2D();
  plate.roundRect(x - 110, y - 112, 220, 50, 8);
  art.solid(plate, '#e8c27e', 2.4);
  signText(art, x, y - 87, 'THE FOUNDER', 26, 200);
  // On top: an in-tray, a trophy, a photo of a puddle, a little stromatolite paperweight.
  const tray = new Path2D();
  tray.rect(x - 250, y - 200, 90, 30);
  art.solid(tray, '#5a8ac8', 2);
  for (let k = 0; k < 3; k++) {
    const paper = new Path2D();
    paper.rect(x - 244 + k * 2, y - 212 - k * 6, 78, 10);
    art.solid(paper, '#f6efe0', 1.4);
  }
  const cup = new Path2D();
  cup.moveTo(x + 150, y - 230);
  cup.lineTo(x + 196, y - 230);
  cup.quadraticCurveTo(x + 192, y - 196, x + 178, y - 192);
  cup.lineTo(x + 168, y - 192);
  cup.quadraticCurveTo(x + 154, y - 196, x + 150, y - 230);
  cup.closePath();
  art.solid(cup, '#ffd24a', 2.4);
  const stem = new Path2D();
  stem.rect(x + 166, y - 192, 14, 12);
  art.solid(stem, '#ffd24a', 2);
  const base = new Path2D();
  base.rect(x + 154, y - 182, 38, 10);
  art.solid(base, '#8a5634', 2);
  signText(art, x + 173, y - 214, 'O2', 14, 30);
  const photo = new Path2D();
  photo.rect(x + 210, y - 236, 56, 50);
  art.solid(photo, '#e8c27e', 2.4);
  const puddle = new Path2D();
  puddle.rect(x + 218, y - 228, 40, 34);
  art.solid(puddle, '#9ad0e0', 1.4);
  art.solid(lumpyPath(x + 238, y - 206, 14, 6, rand, 6), '#5aa898', 0);
  const weight = new Path2D();
  weight.moveTo(x - 120, y - 178);
  weight.quadraticCurveTo(x - 100, y - 228, x - 80, y - 178);
  weight.closePath();
  art.solid(weight, OCHRE, 2);
}

/** A little potted plant by the window: one of the first green sticks, brought indoors. */
function drawPlant(art: Art): void {
  const [x, y] = [460, 700];
  const pot = new Path2D();
  pot.moveTo(x - 40, y - 70);
  pot.lineTo(x + 40, y - 70);
  pot.lineTo(x + 30, y);
  pot.lineTo(x - 30, y);
  pot.closePath();
  art.solid(pot, '#d8506a', 2.4);
  for (const [dx, tall] of [
    [-14, 90],
    [0, 120],
    [14, 100],
  ] as const) {
    const stalk = new Path2D();
    stalk.moveTo(x + dx, y - 70);
    stalk.lineTo(x + dx * 1.6, y - 70 - tall);
    art.outline(stalk, 7, '#5aa858');
    art.solid(ellipsePath(x + dx * 1.6, y - 74 - tall, 9, 12), '#e8a84a', 1.8);
  }
}
