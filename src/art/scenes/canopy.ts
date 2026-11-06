import {
  createArt,
  drawLanes,
  drawVignette,
  ellipsePath,
  GRAPHITE,
  type Art,
  type Layout,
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
  sign(art, 1300, 600, 'EXECUTIVES ONLY BEYOND THIS POINT', 26);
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
