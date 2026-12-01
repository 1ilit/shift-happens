import {
  createArt,
  drawLanes,
  drawVignette,
  ellipsePath,
  type Art,
  type Layout,
  fitFont,
  signText,
} from './kit';
import { lane, type Lane, type Vec } from './paths';

/**
 * Up the xylem: the very top of the leaf, just under its skin. The back wall is the
 * cuticle, a sheet of clear wax, and right through it, huge and blurry and gold, is the
 * sun. You can see it. You can press right up against it. You can't get out. The glass
 * ceiling. (Side area of the leaf; the phloem chute back down is at the left.)
 */

export const CANOPY_SIZE = { width: 2200, height: 1080 } as const;

export const CANOPY_LANES: readonly Lane[] = [
  lane(
    [
      [0, 860],
      [600, 830],
      [1200, 850],
      [1800, 820],
      [2200, 830],
    ],
    120,
  ),
];

/** Arriving up the xylem, at the left. */
export const CANOPY_ENTRY: { from: Vec; to: Vec } = { from: [-40, 850], to: [260, 840] };
/** Right up against the glass ceiling, under the sun. */
export const CEILING_SPOT: Vec = [1300, 760];
export const CANOPY_SUN: Vec = [1300, 280];

export function drawCanopyLayout(): Layout {
  const art = createArt(CANOPY_SIZE, 71);
  const { fill: ctx } = art;
  const { width: w, height: h } = CANOPY_SIZE;

  // The cuticle: a wall of clear wax, the sky behind it, and the sun.
  const sky = ctx.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, '#fff4c8');
  sky.addColorStop(1, '#d6f0e0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const [sx, sy] = CANOPY_SUN;
  const sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, 640);
  sun.addColorStop(0, 'rgba(255, 252, 228, 1)');
  sun.addColorStop(0.18, 'rgba(255, 226, 110, 1)');
  sun.addColorStop(0.42, 'rgba(255, 196, 80, 0.85)');
  sun.addColorStop(0.72, 'rgba(255, 186, 90, 0.35)');
  sun.addColorStop(1, 'rgba(255, 186, 90, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(sx - 700, 0, 1400, 700);
  drawWaxWall(art);

  // The floor: the top of the leaf's inside, pale and glassy.
  const floor = new Path2D();
  floor.rect(-20, 640, w + 40, h - 620);
  const g = ctx.createLinearGradient(0, 640, 0, h);
  g.addColorStop(0, '#dff0b8');
  g.addColorStop(1, '#b8d890');
  art.solid(floor, g, 0);
  drawLanes(art, CANOPY_LANES, {
    bands: ['#d4e8a8', '#e0f0b8', '#eaf6c8', '#f2fad8'],
    border: '#7a9a58',
    ripple: 'rgba(120, 150, 90, 0.25)',
    ripples: 60,
  });
  // The phloem chute back down, at the left.
  const chute = new Path2D();
  chute.roundRect(60, 560, 110, 150, 30);
  art.solid(chute, '#e8c27a', 3);
  sign(art, 115, 530, 'PHLOEM ↓', 24);
  drawExecSign(art, 1300, 772);
  drawVignette(art, 0.5, 0.3, 0.15);
  return art.layout;
}

/**
 * The cuticle: clear wax across the whole back, faintly streaked and bubbled, so the sun
 * behind it is a soft gold blur. A pencil line marks where it meets the floor.
 */
function drawWaxWall(art: Art): void {
  const { fill: ctx, rand } = art;
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 250, 0.1)';
  ctx.fillRect(0, 0, art.width, 640);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 26; i++) {
    const x = rand() * art.width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 30 - rand() * 60, 320, x + (rand() - 0.5) * 60, 640);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  for (let i = 0; i < 40; i++) {
    ctx.fill(ellipsePath(rand() * art.width, rand() * 620, 4 + rand() * 10, 4 + rand() * 10));
  }
  ctx.restore();
  const foot = new Path2D();
  foot.moveTo(-20, 640);
  foot.lineTo(art.width + 20, 640);
  art.outline(foot, 3);
}

/** A path turned by `angle` about (cx, cy). */
function turned(path: Path2D, angle: number, cx: number, cy: number): Path2D {
  const out = new Path2D();
  out.addPath(
    path,
    new DOMMatrix()
      .translate(cx, cy)
      .rotate((angle * 180) / Math.PI)
      .translate(-cx, -cy),
  );
  return out;
}

/** Lettering turned with its board. */
function boardText(
  art: Art,
  x: number,
  y: number,
  angle: number,
  text: string,
  size: number,
  fit: number,
  color = '#3a2c30',
): void {
  const ctx = art.line;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  fitFont(ctx, text, size, fit);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/**
 * EXECUTIVES ONLY: a proper signpost, planted at (x, groundY). A wooden post with a gold
 * knob, a gold arrow board pointing on (to the sun), a cream board under it, a star
 * sticker, and a little red velvet rope on brass posts. Very exclusive. Goes nowhere.
 */
function drawExecSign(art: Art, x: number, groundY: number): void {
  art.group(groundY, () => {
    // The velvet rope first, so the post covers its end.
    const stanX = x + 230;
    const stan = new Path2D();
    stan.roundRect(stanX - 6, groundY - 120, 12, 118, 5);
    art.solid(ellipsePath(stanX, groundY - 2, 30, 9), '#d9a640', 2.5);
    art.solid(stan, '#e8bc52', 2.5);
    art.solid(ellipsePath(stanX, groundY - 126, 14, 14), '#f6d36a', 2.5);
    const rope = new Path2D();
    rope.moveTo(x + 10, groundY - 112);
    rope.quadraticCurveTo((x + stanX) / 2, groundY - 40, stanX - 8, groundY - 112);
    art.line.save();
    art.line.lineCap = 'round';
    art.line.strokeStyle = '#3a2c30';
    art.line.lineWidth = 16;
    art.line.stroke(rope);
    art.line.strokeStyle = '#d04a5e';
    art.line.lineWidth = 10;
    art.line.stroke(rope);
    art.line.strokeStyle = 'rgba(255, 220, 225, 0.6)';
    art.line.lineWidth = 3;
    art.line.translate(0, -2);
    art.line.stroke(rope);
    art.line.restore();

    // The post, with a gold knob on top, and a tuft at its foot.
    const top = groundY - 270;
    const post = new Path2D();
    post.roundRect(x - 13, top, 26, groundY - top, 6);
    art.solid(post, '#c49264', 3);
    art.line.save();
    art.line.strokeStyle = 'rgba(110, 70, 40, 0.45)';
    art.line.lineWidth = 2;
    for (const dx of [-5, 4]) {
      art.line.beginPath();
      art.line.moveTo(x + dx, top + 20);
      art.line.bezierCurveTo(
        x + dx + 3,
        top + 90,
        x + dx - 3,
        groundY - 90,
        x + dx + 1,
        groundY - 12,
      );
      art.line.stroke();
    }
    art.line.restore();
    art.solid(ellipsePath(x, top - 6, 18, 16), '#f6d36a', 3);
    art.solid(ellipsePath(x - 5, top - 11, 5, 4), '#fff6c8', 0);
    for (const [dx, h] of [
      [-30, 26],
      [-18, 36],
      [-6, 22],
      [10, 30],
      [24, 24],
      [34, 16],
    ] as const) {
      const blade = new Path2D();
      blade.moveTo(x + dx - 6, groundY + 2);
      blade.quadraticCurveTo(x + dx, groundY - h * 0.6, x + dx + (dx < 0 ? -6 : 6), groundY - h);
      blade.quadraticCurveTo(x + dx + 2, groundY - h * 0.5, x + dx + 6, groundY + 2);
      art.solid(blade, '#8fbf5a', 2);
    }

    // The gold arrow board, pointing on, a little jaunty.
    const tilt = -0.04;
    const by = top + 58;
    const arrow = new Path2D();
    arrow.moveTo(x - 220, by - 44);
    arrow.lineTo(x + 190, by - 44);
    arrow.lineTo(x + 240, by);
    arrow.lineTo(x + 190, by + 44);
    arrow.lineTo(x - 220, by + 44);
    arrow.closePath();
    art.solid(turned(arrow, tilt, x, by), '#ffd86a', 3.5);
    const trim = new Path2D();
    trim.moveTo(x - 208, by - 33);
    trim.lineTo(x + 184, by - 33);
    trim.lineTo(x + 224, by);
    trim.lineTo(x + 184, by + 33);
    trim.lineTo(x - 208, by + 33);
    trim.closePath();
    art.outline(turned(trim, tilt, x, by), 2, '#c9902e');
    boardText(art, x + 6, by + 2, tilt, 'EXECUTIVES ONLY', 40, 360);
    // Nails.
    for (const nx of [x - 196, x + 170]) {
      const ny = by + (nx - x) * Math.tan(tilt);
      art.solid(ellipsePath(nx, ny, 4.5, 4.5), '#7a6a70', 0);
    }

    // The cream board under it, hung a touch crooked the other way.
    const tilt2 = 0.05;
    const cy = by + 82;
    const small = new Path2D();
    small.roundRect(x - 150, cy - 26, 300, 52, 10);
    art.solid(turned(small, tilt2, x, cy), '#fff3dc', 3);
    boardText(art, x, cy + 1, tilt2, 'beyond this point', 26, 260, '#6a5560');

    // A gold star sticker, slapped on the corner.
    const star = new Path2D();
    const [sx, sy] = [x - 200, by - 40];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const r = k % 2 === 0 ? 24 : 10;
      if (k === 0) star.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
      else star.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
    }
    star.closePath();
    art.solid(turned(star, -0.3, sx, sy), '#ffb547', 2.5);
  });
}

function sign(art: Art, x: number, y: number, text: string, size: number, fit?: number): void {
  signText(art, x, y, text, size, fit);
}
