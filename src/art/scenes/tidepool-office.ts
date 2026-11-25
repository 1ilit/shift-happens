import { DRAWN, drawnPortrait } from '../../render/blob/drawn-cast';
import { ellipsePath, GRAPHITE, lumpyPath, type Art } from './kit';
import { giantAnemone, seaStar } from './tidepool-env';
import type { Vec } from './paths';

/**
 * The office, built out of the tide pool: floor tape down the corridor, a lobby
 * directory, potted anemones, a water cooler, posters on the wall, filing drawers in the
 * sediment. All in one house style: cream paper, graphite lettering, brass-brown posts.
 */

const PAPER = '#f4ead2';
const POST = '#a77d55';
const TAPE = '#e8c860';

function letter(
  art: Art,
  x: number,
  y: number,
  text: string,
  size: number,
  color = GRAPHITE,
): void {
  const ctx = art.line;
  ctx.save();
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px 'Gaegu', 'Comic Sans MS', cursive`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Yellow office floor tape: a dashed line down the middle of a path, with arrows. */
export function floorTape(
  art: Art,
  points: readonly Vec[],
  arrows: readonly { at: number; text: string }[],
): void {
  const ctx = art.fill;
  ctx.save();
  ctx.strokeStyle = TAPE;
  ctx.lineWidth = 7;
  ctx.setLineDash([34, 22]);
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
  ctx.restore();
  for (const { at, text } of arrows) {
    const [x, y] = pointAlong(points, at);
    letter(art, x, y + 34, text, 20, '#8a6a20');
  }
}

function pointAlong(points: readonly Vec[], x: number): Vec {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b && x >= a[0] && x <= b[0]) {
      const t = (x - a[0]) / (b[0] - a[0] || 1);
      return [x, a[1] + (b[1] - a[1]) * t];
    }
  }
  return points[0] ?? [x, 0];
}

/** The lobby directory: a tall board listing where everything is. */
export function directory(art: Art, [x, y]: Vec): void {
  const post = new Path2D();
  post.rect(x - 7, y - 90, 14, 90);
  art.solid(post, POST, 2.4);
  const board = new Path2D();
  board.roundRect(x - 95, y - 290, 190, 210, 12);
  art.solid(board, PAPER, 3);
  const head = new Path2D();
  head.roundRect(x - 95, y - 290, 190, 40, 12);
  art.solid(head, '#e58fa6', 3);
  letter(art, x, y - 270, 'DIRECTORY', 22);
  const rows = ['Reception  →', 'Realty  ↖', 'Open Plan  →', 'Archives  ↓', 'Shuttle  →', 'IT  ↓↓'];
  rows.forEach((r, i) => letter(art, x, y - 232 + i * 25, r, 17));
}

/** An anemone, potted in a big shell: an office plant. */
export function pottedAnemone(art: Art, [x, y]: Vec): void {
  const pot = new Path2D();
  pot.moveTo(x - 34, y - 46);
  pot.lineTo(x - 26, y);
  pot.lineTo(x + 26, y);
  pot.lineTo(x + 34, y - 46);
  pot.closePath();
  art.solid(ellipsePath(x + 8, y + 2, 40, 9), 'rgba(10, 14, 30, 0.3)', 0);
  art.solid(pot, '#c8885a', 2.4);
  art.solid(ellipsePath(x, y - 46, 34, 8), '#a86a44', 2);
  for (const dx of [-14, 0, 14]) {
    const ridge = new Path2D();
    ridge.moveTo(x + dx, y - 40);
    ridge.lineTo(x + dx * 0.8, y - 4);
    art.outline(ridge, 1.2, 'rgba(90, 50, 30, 0.6)');
  }
  giantAnemone(art, x, y - 44, 30, 'jade');
}

/** The water cooler. Underwater. A bubble in a jug on a stand, with a stack of cups. */
export function waterCooler(art: Art, [x, y]: Vec): void {
  art.solid(ellipsePath(x + 6, y + 2, 40, 9), 'rgba(10, 14, 30, 0.3)', 0);
  const stand = new Path2D();
  stand.roundRect(x - 28, y - 90, 56, 90, 6);
  art.solid(stand, '#e8e2d6', 2.4);
  art.solid(ellipsePath(x + 10, y - 60, 5, 5), '#4a8ad8', 1.4);
  art.solid(ellipsePath(x - 10, y - 60, 5, 5), '#d0505a', 1.4);
  // The jug: just a big bubble, upside down.
  art.solid(ellipsePath(x, y - 135, 38, 46), 'rgba(190, 235, 245, 0.85)', 2.4);
  art.solid(ellipsePath(x - 12, y - 152, 9, 14, -0.4), 'rgba(255, 255, 255, 0.9)', 0);
  // Cups, stacked on the side.
  const cups = new Path2D();
  cups.rect(x + 32, y - 70, 14, 40);
  art.solid(cups, '#f6f2ec', 1.6);
  letter(art, x, y - 30, 'H₂O', 14);
}

/** A framed poster on the wall. */
function poster(
  art: Art,
  [x, y]: Vec,
  w: number,
  h: number,
  caption: string,
  draw: () => void,
): void {
  const frame = new Path2D();
  frame.rect(x - w / 2 - 8, y - h / 2 - 8, w + 16, h + 16);
  art.solid(frame, '#3a2c34', 2.4);
  const card = new Path2D();
  card.rect(x - w / 2, y - h / 2, w, h);
  art.solid(card, PAPER, 1.6);
  draw();
  letter(art, x, y + h / 2 - 16, caption, Math.min(17, (w / caption.length) * 1.25));
}

/** HANG IN THERE: a sea star clinging to a rock, the classic. */
export function hangInThere(art: Art, at: Vec): void {
  const [x, y] = at;
  poster(art, at, 150, 170, 'HANG IN THERE', () => {
    const sky = new Path2D();
    sky.rect(x - 52, y - 62, 104, 86);
    art.solid(sky, '#a6e4dc', 0);
    art.solid(lumpyPath(x + 10, y - 40, 40, 18, art.rand, 6), '#5a5888', 1.6);
    seaStar(art, x - 2, y - 14, 22, -1.4, 0, { squash: 1, droop: 1.6 });
  });
}

/**
 * Employee of the Month: Barb, again. Her portrait (the same drawing as in the game) on
 * a sunny backdrop, a winner's rosette, and a gold star sticker.
 */
export function employeeOfTheMonth(art: Art, at: Vec): void {
  const [x, y] = at;
  poster(art, at, 150, 160, 'EMPLOYEE OF THE MONTH', () => {
    const bg = new Path2D();
    bg.rect(x - 50, y - 60, 100, 88);
    art.solid(bg, '#f6dc9a', 0);
    // Sunburst rays behind her, very motivational.
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const ray = new Path2D();
      ray.moveTo(x, y - 18);
      ray.lineTo(x + Math.cos(a - 0.12) * 80, y - 18 + Math.sin(a - 0.12) * 80);
      ray.lineTo(x + Math.cos(a + 0.12) * 80, y - 18 + Math.sin(a + 0.12) * 80);
      ray.closePath();
      art.fill.save();
      art.fill.clip(bg);
      art.fill.fillStyle = k % 2 ? '#f2cc78' : '#f8e4b0';
      art.fill.fill(ray);
      art.fill.restore();
    }
    // Her portrait.
    const face = drawnPortrait(DRAWN.barb, 1.3, 120);
    art.fill.drawImage(face, x - 44, y - 64, 88, 88);
    // A winner's rosette in the corner, and a gold star sticker.
    for (const dx of [-5, 5]) {
      const tail = new Path2D();
      tail.moveTo(x + 36 + dx, y + 6);
      tail.lineTo(x + 36 + dx * 2.2, y + 26);
      tail.lineTo(x + 36 + dx * 0.6, y + 22);
      tail.closePath();
      art.solid(tail, '#3a6ac8', 1.4);
    }
    art.solid(ellipsePath(x + 36, y + 2, 13, 13), '#4a7ad8', 1.6);
    art.solid(ellipsePath(x + 36, y + 2, 7, 7), '#f6dc9a', 1.2);
    seaStar(art, x - 40, y - 50, 10, 0, 3, { squash: 1 });
  });
}

/** A whiteboard on legs: Q3 goals, a tide chart that only goes up and down. */
export function whiteboard(art: Art, [x, y]: Vec): void {
  for (const dx of [-70, 70]) {
    const leg = new Path2D();
    leg.rect(x + dx - 4, y - 80, 8, 80);
    art.solid(leg, '#8a8478', 2);
  }
  const board = new Path2D();
  board.rect(x - 95, y - 210, 190, 130);
  art.solid(board, '#f6f6f2', 3);
  letter(art, x - 30, y - 190, 'Q3 GOALS', 18, '#3a5ac8');
  letter(art, x - 22, y - 166, '1. survive low tide', 14, '#3a5ac8');
  letter(art, x - 26, y - 148, '2. filter more', 14, '#3a5ac8');
  const chart = new Path2D();
  chart.moveTo(x - 80, y - 110);
  for (let k = 0; k <= 8; k++) chart.lineTo(x - 80 + k * 20, y - 110 + (k % 2 ? -22 : 0));
  art.outline(chart, 2.4, '#d0505a');
  letter(art, x + 52, y - 140, 'growth?', 13, '#d0505a');
}

/** Filing drawers in the sediment: a handle and a dated label on a layer. */
export function archiveDrawer(art: Art, [x, y]: Vec, label: string): void {
  const card = new Path2D();
  card.rect(x - 30, y - 12, 60, 22);
  art.solid(card, PAPER, 1.6);
  letter(art, x, y - 1, label, 13);
  const handle = new Path2D();
  handle.roundRect(x - 16, y + 16, 32, 9, 4);
  art.solid(handle, '#b89a6a', 1.6);
}
