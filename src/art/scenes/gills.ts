import {
  createArt,
  drawForeground,
  drawLaneEdgeStones,
  drawLanes,
  drawVignette,
  ellipsePath,
  type Art,
  type Layout,
} from './kit';
import { lane, type Lane, type Vec } from './paths';

/**
 * Inside the gills (side area of the bloodstream): walking along a gill arch, the blood
 * vessel that runs along its top. Rising off it all the way along, the filaments: tall
 * red strands, each fringed both sides with lamellae, thin plates where the blood is one
 * cell away from the sea. Behind them, the sea itself, cool and lit from above, water
 * drifting the other way from the blood (countercurrent). At the near end, the gill
 * rakers: a comb of pale spikes that keeps food out of the gills.
 */

export const GILLS_SIZE = { width: 2600, height: 1080 } as const;

export const GILLS_LANES: readonly Lane[] = [
  lane(
    [
      [0, 845],
      [500, 815],
      [1000, 860],
      [1500, 820],
      [2000, 855],
      [2600, 830],
    ],
    112,
  ),
];

/** In from the vein (or from the heart), at the left. */
export const GILLS_ENTRY: { from: Vec; to: Vec } = { from: [-60, 845], to: [240, 835] };

/** The gill rakers, near the way in. */
export const RAKERS: Vec = [520, 640];
/** Where the oxygen is picked up: the thickest stand of filaments. */
export const LAMELLAE: Vec = [1500, 560];
/** Where the water drifts by most visibly. */
export const CURRENT: Vec = [2150, 330];

/** The top of the gill arch (the back of the walkway). */
const ARCH = 660;

export function drawGillsLayout(): Layout {
  const art = createArt(GILLS_SIZE, 157);
  const { fill: ctx } = art;
  const { width: w, height: h } = GILLS_SIZE;

  // The sea, lit from above, and the floor of the vessel below.
  const sea = ctx.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#b8e8e0');
  sea.addColorStop(0.4, '#6ab4b4');
  sea.addColorStop(0.62, '#3e7e8a');
  sea.addColorStop(0.64, '#e8a490');
  sea.addColorStop(1, '#f4c4a4');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, w, h);
  drawLight(art);
  drawCurrent(art);
  drawFilaments(art);
  drawArch(art);
  drawRakers(art);

  drawLanes(art, GILLS_LANES, {
    bands: ['#eea488', '#f4b896', '#f8c8a4', '#fcd8b8'],
    border: '#9a3e48',
    ripple: 'rgba(160, 60, 70, 0.3)',
    ripples: 80,
  });
  drawLaneEdgeStones(art, GILLS_LANES, '#b0606a');
  drawForeground(
    art,
    [
      [100, 1140, 210],
      [1300, 1170, 150],
      [2500, 1130, 220],
    ],
    '#6a2236',
  );
  drawVignette(art, 0.5, 0.4, 0.3);
  return art.layout;
}

/** Shafts of light coming down through the water. */
function drawLight(art: Art): void {
  const { fill: ctx, rand } = art;
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const x = rand() * art.width;
    const wide = 60 + rand() * 120;
    const ray = new Path2D();
    ray.moveTo(x, -20);
    ray.lineTo(x + wide, -20);
    ray.lineTo(x + wide - 160, ARCH);
    ray.lineTo(x - 160, ARCH);
    ray.closePath();
    ctx.fillStyle = `rgba(255, 255, 236, ${0.08 + rand() * 0.08})`;
    ctx.fill(ray);
  }
  ctx.restore();
}

/** The water drifting through, right to left (the blood goes left to right): soft streaks. */
function drawCurrent(art: Art): void {
  const { fill: ctx, rand } = art;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const x = rand() * art.width;
    const y = 40 + rand() * (ARCH - 120);
    const len = 80 + rand() * 120;
    ctx.strokeStyle = `rgba(240, 255, 252, ${0.25 + rand() * 0.2})`;
    ctx.lineWidth = 2 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - len / 2, y - 8, x - len, y + (rand() - 0.5) * 8);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * The filaments: tall red strands rising off the arch, leaning a little, each fringed
 * both sides with lamellae (thin pale plates, close together). Thickest in the middle.
 */
function drawFilaments(art: Art): void {
  const { rand } = art;
  for (let x = 70; x < art.width; x += 112 + rand() * 30) {
    // A gap near the rakers, so they show.
    if (Math.abs(x - RAKERS[0]) < 120) continue;
    const top = 90 + rand() * 120 + (Math.abs(x - LAMELLAE[0]) < 300 ? -40 : 0);
    const lean = -50 + rand() * 100;
    const stalk = new Path2D();
    stalk.moveTo(x, ARCH);
    stalk.quadraticCurveTo(x + lean, (ARCH + top) / 2, x + lean * 0.5, top);
    // Lamellae first, so the stalk sits over their roots.
    const n = Math.floor((ARCH - top) / 13);
    for (let j = 1; j < n; j++) {
      const f = j / n;
      const sx = x + lean * 2 * f * (1 - f) + lean * 0.5 * f * f;
      const sy = ARCH + (top - ARCH) * f;
      const reach = 48 * (1 - f * 0.55) + 6;
      for (const side of [-1, 1]) {
        const plate = new Path2D();
        plate.moveTo(sx, sy);
        plate.quadraticCurveTo(sx + side * reach * 0.5, sy - 6, sx + side * reach, sy - 14);
        plate.quadraticCurveTo(sx + side * reach * 0.7, sy + 2, sx, sy + 7);
        plate.closePath();
        art.solid(plate, j % 2 ? '#f29aa0' : '#ec8a92', 1);
      }
    }
    art.outline(stalk, 20, '#6a1a2c');
    art.outline(stalk, 14, '#d0485a');
    art.outline(stalk, 4, 'rgba(255, 190, 190, 0.6)');
    art.solid(ellipsePath(x + lean * 0.5, top, 9, 9), '#d0485a', 2);
  }
}

/** The gill arch: a thick pale bar of cartilage along the back, its blood vessel on top. */
function drawArch(art: Art): void {
  const w = art.width;
  const bar = new Path2D();
  bar.moveTo(-20, ARCH - 16);
  for (let x = -20; x <= w + 20; x += 60) bar.lineTo(x, ARCH - 16 + Math.sin(x / 400) * 6);
  bar.lineTo(w + 20, ARCH + 60);
  bar.lineTo(-20, ARCH + 60);
  bar.closePath();
  art.solid(bar, '#f0d8c4', 3);
  const vessel = new Path2D();
  vessel.moveTo(-20, ARCH - 6);
  for (let x = -20; x <= w + 20; x += 60) vessel.lineTo(x, ARCH - 6 + Math.sin(x / 400) * 6);
  art.outline(vessel, 22, '#6a1a2c');
  art.outline(vessel, 15, '#c8404e');
}

/** The gill rakers: a comb of pale spikes on the arch, pointing out at the water. */
function drawRakers(art: Art): void {
  const [x, y] = RAKERS;
  for (let k = 0; k < 9; k++) {
    const bx = x - 100 + k * 25;
    const spike = new Path2D();
    spike.moveTo(bx - 8, y + 20);
    spike.quadraticCurveTo(bx - 4, y - 60, bx + 6, y - 110 - (k % 3) * 18);
    spike.quadraticCurveTo(bx + 4, y - 40, bx + 9, y + 20);
    spike.closePath();
    art.solid(spike, '#f6eadc', 2);
  }
  // A few bits of food it has caught.
  for (const [dx, dy, r] of [
    [-40, -70, 9],
    [30, -95, 7],
    [70, -50, 8],
  ] as const)
    art.solid(ellipsePath(x + dx, y + dy, r, r * 0.8), '#b89a60', 1.4);
}
