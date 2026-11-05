import { seeded } from '../rng';

/**
 * Scene 1, "The Vent": the layout the pencil renderer draws from. It's two layers:
 * flat colour fills, and line art (the outlines an artist would draw first). Seen from a
 * high angle, the seafloor fills the frame, a sandy path winds from the birth rock (left)
 * toward the exit (right), and a few crusty mineral chimneys glow warm in the dark.
 */

export const VENT_SIZE = { width: 3200, height: 1080 } as const;

type Vec = [number, number];

export interface Layout {
  fill: HTMLCanvasElement;
  lines: HTMLCanvasElement;
  /**
   * Which object each pixel belongs to, as a colour-coded id (blue channel 255 marks a
   * real id; black is the open floor). Lets the renderer colour each object separately.
   */
  regions: HTMLCanvasElement;
  /**
   * Standing objects that can hide the player: the range of region ids they were drawn
   * with, and where they meet the ground (y). Cut out of the finished drawing as layers.
   */
  occluders: Occluder[];
}

export interface Occluder {
  /** Ground line of the object, in painting pixels; nearer the camera = larger. */
  baseY: number;
  /** Region ids [idStart, idEnd) that make up this object. */
  idStart: number;
  idEnd: number;
}

/** Control points of the walking path, left (birth) to right (exit). */
const PATH_CONTROL: readonly Vec[] = [
  [140, 810],
  [700, 760],
  [1150, 845],
  [1650, 720],
  [2150, 765],
  [2650, 650],
  [3200, 610],
];

/** Half-width of the walkable sand, in painting pixels. */
export const PATH_HALF_WIDTH = 105;

/** Where the blob is born, beside the bubble rock. */
export const BIRTH_POINT: Vec = [300, 800];

export interface Chimney {
  x: number;
  y: number;
  height: number;
  width: number;
}

export const CHIMNEYS: readonly Chimney[] = [
  { x: 980, y: 565, height: 270, width: 120 },
  { x: 1420, y: 470, height: 350, width: 145 },
  { x: 2380, y: 520, height: 300, width: 130 },
  { x: 2060, y: 1000, height: 210, width: 120 },
];

/** Centre of each chimney's glowing mouth (for lights and overlays). */
export function chimneyMouth(c: Chimney): Vec {
  return [c.x, c.y - c.height];
}

/**
 * The path as a dense polyline: quadratic curves through the midpoints of the control
 * points. Both the drawing and the walking code use this, so they always agree.
 */
export const VENT_PATH: readonly Vec[] = samplePath(PATH_CONTROL, 16);

function samplePath(control: readonly Vec[], steps: number): Vec[] {
  const out: Vec[] = [];
  const first = control[0];
  if (!first) return out;
  let start: Vec = first;
  for (let i = 1; i < control.length - 1; i++) {
    const p = control[i];
    const n = control[i + 1];
    if (!p || !n) continue;
    const end: Vec = i === control.length - 2 ? n : [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      out.push([
        u * u * start[0] + 2 * u * t * p[0] + t * t * end[0],
        u * u * start[1] + 2 * u * t * p[1] + t * t * end[1],
      ]);
    }
    start = end;
  }
  out.push(start);
  return out;
}

/** Distance from a point to the path centreline, in painting pixels. */
export function distanceToPath(x: number, y: number): number {
  const [px, py] = nearestOnPath(x, y);
  return Math.hypot(x - px, y - py);
}

/** Closest point on the path centreline. */
export function nearestOnPath(x: number, y: number): Vec {
  let best: Vec = VENT_PATH[0] ?? [0, 0];
  let bestD = Infinity;
  for (let i = 0; i < VENT_PATH.length - 1; i++) {
    const a = VENT_PATH[i];
    const b = VENT_PATH[i + 1];
    if (!a || !b) continue;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = Math.max(
      0,
      Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)),
    );
    const p: Vec = [a[0] + dx * t, a[1] + dy * t];
    const d = Math.hypot(x - p[0], y - p[1]);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * Drawing surface with two layers. `solid` fills a shape, erases any outlines it covers
 * (so far-off lines never show through near things), then draws its own outline the way
 * an artist would: a firm line, gone over twice with a slightly unsteady hand.
 */
class Art {
  readonly fill: CanvasRenderingContext2D;
  readonly line: CanvasRenderingContext2D;
  readonly region: CanvasRenderingContext2D;
  private nextRegion = 1;

  constructor(
    readonly layout: Layout,
    readonly rand: () => number,
  ) {
    const f = layout.fill.getContext('2d');
    const l = layout.lines.getContext('2d');
    const r = layout.regions.getContext('2d');
    if (!f || !l || !r) throw new Error('2D canvas unavailable');
    this.fill = f;
    this.line = l;
    this.region = r;
    this.region.fillStyle = '#000';
    this.region.fillRect(0, 0, layout.regions.width, layout.regions.height);
    this.line.lineCap = 'round';
    this.line.lineJoin = 'round';
  }

  solid(path: Path2D, fillStyle: string | CanvasGradient, outline = 3): void {
    this.fill.fillStyle = fillStyle;
    this.fill.fill(path);
    // Outlined shapes are separate objects the artist colours on their own.
    if (outline > 0) this.claimRegion((ctx) => ctx.fill(path));
    this.line.globalCompositeOperation = 'destination-out';
    this.line.fill(path);
    this.line.globalCompositeOperation = 'source-over';
    if (outline > 0) this.outline(path, outline);
  }

  /** Records everything drawn in `draw` as one standing object that can hide the player. */
  group(baseY: number, draw: () => void): void {
    const idStart = this.nextRegion;
    draw();
    if (this.nextRegion > idStart) {
      this.layout.occluders.push({ baseY, idStart, idEnd: this.nextRegion });
    }
  }

  /** Marks the pixels drawn by `paint` as a new object in the region map. */
  claimRegion(paint: (ctx: CanvasRenderingContext2D) => void): void {
    const id = this.nextRegion++;
    this.region.fillStyle = `rgb(${id & 255}, ${(id >> 8) & 255}, 255)`;
    this.region.strokeStyle = this.region.fillStyle;
    paint(this.region);
  }

  /** A pencil line along a path: two passes, each nudged a pixel or so. */
  outline(path: Path2D, width: number, color = '#241d2c'): void {
    this.line.strokeStyle = color;
    for (let pass = 0; pass < 2; pass++) {
      this.line.save();
      this.line.translate((this.rand() - 0.5) * 2.2, (this.rand() - 0.5) * 2.2);
      this.line.lineWidth = width * (pass === 0 ? 1 : 0.7);
      this.line.globalAlpha = pass === 0 ? 0.9 : 0.55;
      this.line.stroke(path);
      this.line.restore();
    }
    this.line.globalAlpha = 1;
  }
}

export function drawVentLayout(): Layout {
  const { width: w, height: h } = VENT_SIZE;
  const make = () => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const art = new Art({ fill: make(), lines: make(), regions: make(), occluders: [] }, seeded(11));
  const { fill: ctx, rand } = art;

  // Seafloor, fading into dark water at the top.
  const floor = ctx.createLinearGradient(0, 0, 0, h);
  floor.addColorStop(0, '#0b0917');
  floor.addColorStop(0.2, '#201930');
  floor.addColorStop(1, '#30243c');
  ctx.fillStyle = floor;
  ctx.fillRect(0, 0, w, h);

  drawSediment(art);
  drawFloorPatches(art);
  drawCracks(art);
  drawPath(art);
  drawVentGlow(ctx);

  // Back row of rocks, then everything else sorted by depth so near things overlap far ones.
  for (let i = 0; i < 16; i++) drawRock(art, rand() * w, 165 + rand() * 120, 45 + rand() * 95);
  const things: { y: number; draw: () => void }[] = [
    ...CHIMNEYS.map((c) => ({ y: c.y, draw: () => drawChimney(art, c) })),
    { y: 835, draw: () => drawBirthRock(art, 210, 835) },
  ];
  for (let i = 0; i < 26; i++) {
    const x = rand() * w;
    const y = 250 + rand() * (h - 250);
    if (distanceToPath(x, y) < PATH_HALF_WIDTH + 90) continue;
    const r = 30 + rand() * 120;
    things.push({ y, draw: () => drawRock(art, x, y, r) });
  }
  for (const c of CHIMNEYS) {
    for (let k = 0; k < 4; k++) {
      const x = c.x + (rand() - 0.5) * 420;
      const y = c.y + 30 + rand() * 140;
      if (distanceToPath(x, y) < PATH_HALF_WIDTH + 30) continue;
      things.push({ y, draw: () => drawTubeWorms(art, x, y) });
    }
    for (let k = 0; k < 6; k++) {
      const x = c.x + (rand() - 0.5) * 300;
      const y = c.y + rand() * 90;
      things.push({ y, draw: () => drawRubble(art, x, y, 8 + rand() * 18) });
    }
  }
  for (let i = 0; i < 40; i++) {
    const x = rand() * w;
    const y = 220 + rand() * (h - 220);
    if (distanceToPath(x, y) < PATH_HALF_WIDTH + 20) continue;
    things.push({ y, draw: () => drawNubs(art, x, y) });
  }
  things.sort((a, b) => a.y - b.y);
  for (const t of things) art.group(t.y, t.draw);

  drawPathEdgeStones(art);
  drawForeground(art);

  // Loneliness: heavy darkness away from the lights.
  const vignette = ctx.createRadialGradient(
    w * 0.45,
    h * 0.62,
    h * 0.3,
    w * 0.45,
    h * 0.62,
    w * 0.62,
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(6, 4, 14, 0.72)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
  return art.layout;
}

function pathPath(): Path2D {
  const p = new Path2D();
  VENT_PATH.forEach(([x, y], i) => (i === 0 ? p.moveTo(x, y) : p.lineTo(x, y)));
  return p;
}

/** Mottled sediment and soft ripples (fill only: an artist wouldn't outline these). */
function drawSediment(art: Art): void {
  const { fill: ctx, rand } = art;
  const patches = ['#3b2c48', '#2a2840', '#43314e', '#282134', '#31304a', '#3a3046'];
  for (let i = 0; i < 420; i++) {
    const x = rand() * ctx.canvas.width;
    const y = 170 + rand() * (ctx.canvas.height - 170);
    const rx = 30 + rand() * 170;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = patches[Math.floor(rand() * patches.length)] ?? '#30243c';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.4, (rand() - 0.5) * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * Splits the open floor into irregular patches the artist colours one at a time, each
 * with its own stroke angle and pressure. Region map only: the colours stay as they are.
 */
function drawFloorPatches(art: Art): void {
  // Its own random sequence, so adding patches never moves anything else in the scene.
  const rand = seeded(23);
  const { width: w, height: h } = art.fill.canvas;
  for (let i = 0; i < 70; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rx = 140 + rand() * 220;
    const path = lumpyPath(x, y, rx, rx * (0.45 + rand() * 0.25), rand, 9);
    art.claimRegion((r) => r.fill(path));
  }
}

/** Fissures in the seafloor: line art only. */
function drawCracks(art: Art): void {
  const { rand } = art;
  for (let i = 0; i < 22; i++) {
    let x = rand() * art.fill.canvas.width;
    let y = 260 + rand() * (art.fill.canvas.height - 300);
    const crack = new Path2D();
    crack.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += 20 + rand() * 40;
      y += (rand() - 0.5) * 22;
      crack.lineTo(x, y);
    }
    art.outline(crack, 2 + rand() * 1.5, '#1a1422');
  }
}

/** The sandy trail: warm pale middle and a pencil border on each side. */
function drawPath(art: Art): void {
  const { fill: ctx, rand } = art;
  const path = pathPath();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, color] of [
    [270, '#5e4a5c'],
    [210, '#7a6470'],
    [140, '#93797c'],
    [70, '#a58b84'],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
  // The path is one object to colour in.
  art.claimRegion((r) => {
    r.lineCap = 'round';
    r.lineJoin = 'round';
    r.lineWidth = PATH_HALF_WIDTH * 2 + 20;
    r.stroke(path);
  });
  // Border lines: stroke wide, then erase the middle, leaving one line per side.
  const l = art.line;
  l.save();
  l.strokeStyle = '#2a2131';
  l.lineWidth = PATH_HALF_WIDTH * 2 + 26;
  l.globalAlpha = 0.85;
  l.stroke(path);
  l.globalCompositeOperation = 'destination-out';
  l.globalAlpha = 1;
  l.lineWidth = PATH_HALF_WIDTH * 2 + 20;
  l.stroke(path);
  l.restore();
  // Sand ripples across the path.
  ctx.strokeStyle = 'rgba(70, 52, 70, 0.45)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 120; i++) {
    const p = VENT_PATH[Math.floor(rand() * VENT_PATH.length)];
    if (!p) continue;
    const x = p[0] + (rand() - 0.5) * 160;
    const y = p[1] + (rand() - 0.5) * 120;
    if (distanceToPath(x, y) > PATH_HALF_WIDTH) continue;
    ctx.beginPath();
    ctx.ellipse(x, y, 26 + rand() * 20, 6, 0, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  }
}

/** Warm light pooling around each vent. */
function drawVentGlow(ctx: CanvasRenderingContext2D): void {
  ctx.globalCompositeOperation = 'screen';
  for (const c of CHIMNEYS) {
    const glow = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 470);
    glow.addColorStop(0, 'rgba(255, 150, 90, 0.42)');
    glow.addColorStop(0.5, 'rgba(200, 90, 70, 0.14)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 470, 310, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

/** A closed blob outline with a lumpy edge, used for rocks and rubble. */
function lumpyPath(
  x: number,
  y: number,
  rx: number,
  ry: number,
  rand: () => number,
  lumps = 12,
): Path2D {
  const p = new Path2D();
  const offsets = Array.from({ length: lumps }, () => 0.78 + rand() * 0.38);
  for (let k = 0; k <= lumps; k++) {
    const a = (k / lumps) * Math.PI * 2;
    const o = offsets[k % lumps] ?? 1;
    const px = x + Math.cos(a) * rx * o;
    const py = y + Math.sin(a) * ry * o;
    if (k === 0) p.moveTo(px, py);
    else {
      const pa = ((k - 0.5) / lumps) * Math.PI * 2;
      p.quadraticCurveTo(x + Math.cos(pa) * rx * 1.05, y + Math.sin(pa) * ry * 1.05, px, py);
    }
  }
  p.closePath();
  return p;
}

function ellipsePath(x: number, y: number, rx: number, ry: number, rotation = 0): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  return p;
}

/** Crusty, lumpy chimneys that lean a little and glow at the mouth. */
function drawChimney(art: Art, c: Chimney): void {
  const { fill: ctx, rand } = art;
  const { x, y, height, width } = c;
  const top = y - height;
  const topW = width * 0.5;
  const lean = (rand() - 0.5) * 40;
  art.solid(
    ellipsePath(x + width * 0.45, y + 16, width * 1.2, width * 0.36, 0.1),
    'rgba(10, 6, 18, 0.55)',
    0,
  );

  const tiers = 7;
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1);
    const ty = y - t * height;
    const tw = width - (width - topW) * t + (rand() - 0.5) * 18;
    const tx = x + lean * t + (rand() - 0.5) * 10;
    const g = ctx.createLinearGradient(tx - tw, 0, tx + tw, 0);
    g.addColorStop(0, '#c0704a');
    g.addColorStop(0.4, '#93492f');
    g.addColorStop(1, '#3a1b1e');
    art.solid(lumpyPath(tx, ty - height / tiers / 2, tw, height / tiers, rand, 10), g, 2.6);
    ctx.fillStyle = 'rgba(230, 190, 150, 0.35)';
    for (let s = 0; s < 4; s++) {
      ctx.beginPath();
      ctx.ellipse(
        tx - tw * (0.2 + rand() * 0.6),
        ty - rand() * (height / tiers),
        5 + rand() * 7,
        3 + rand() * 4,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  const mx = x + lean;
  art.solid(lumpyPath(mx, top, topW * 1.15, topW * 0.42, rand, 9), '#c97a52', 2.6);
  const mouth = ctx.createRadialGradient(mx, top, 0, mx, top, topW);
  mouth.addColorStop(0, '#ffe0a0');
  mouth.addColorStop(0.45, '#ff8a4a');
  mouth.addColorStop(1, '#3a1418');
  art.solid(ellipsePath(mx, top, topW * 0.8, topW * 0.28), mouth, 2);

  // Shimmering warm water rising from the mouth (fill only).
  const shimmer = ctx.createLinearGradient(0, top, 0, top - 280);
  shimmer.addColorStop(0, 'rgba(255, 170, 110, 0.35)');
  shimmer.addColorStop(1, 'rgba(255, 170, 110, 0)');
  ctx.fillStyle = shimmer;
  ctx.beginPath();
  ctx.moveTo(mx - topW * 0.7, top);
  ctx.quadraticCurveTo(mx - topW * 1.5, top - 150, mx - topW * 0.5, top - 280);
  ctx.lineTo(mx + topW * 0.7, top - 280);
  ctx.quadraticCurveTo(mx + topW * 1.5, top - 150, mx + topW * 0.7, top);
  ctx.fill();
}

const ROCK_PALETTES: readonly [string, string, string][] = [
  ['#7a6390', '#4a3a5e', '#221a30'],
  ['#5f7a86', '#3a4c5c', '#1c2430'],
  ['#8a6a74', '#56404e', '#271b26'],
  ['#6d6a90', '#403f60', '#1e1c32'],
];

/** Rocks of varied shape and colour: a few lumpy masses with a lit top-left. */
function drawRock(art: Art, x: number, y: number, r: number): void {
  const { fill: ctx, rand } = art;
  const palette = ROCK_PALETTES[Math.floor(rand() * ROCK_PALETTES.length)] ?? ROCK_PALETTES[0];
  const [light, mid, dark] = palette ?? ['#777', '#444', '#222'];
  art.solid(ellipsePath(x + r * 0.25, y + r * 0.2, r * 1.15, r * 0.38), 'rgba(10, 6, 18, 0.5)', 0);
  const parts = 1 + Math.floor(rand() * 3);
  for (let k = 0; k < parts; k++) {
    const ox = (rand() - 0.5) * r * 0.9;
    const oy = -rand() * r * 0.3;
    const rx = r * (0.55 + rand() * 0.45);
    const ry = rx * (0.55 + rand() * 0.3);
    const g = ctx.createRadialGradient(
      x + ox - rx * 0.4,
      y + oy - ry * 0.6,
      rx * 0.1,
      x + ox,
      y + oy,
      rx * 1.1,
    );
    g.addColorStop(0, light);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, dark);
    art.solid(lumpyPath(x + ox, y + oy, rx, ry, rand), g, Math.max(2, r / 40));
  }
}

/** Small broken chunks around chimney bases. */
function drawRubble(art: Art, x: number, y: number, r: number): void {
  const { rand } = art;
  art.solid(lumpyPath(x, y, r, r * 0.6, rand, 7), rand() > 0.5 ? '#7a3c2c' : '#5a3a46', 1.8);
}

/** Little mineral nubs and shells dotted across the floor. */
function drawNubs(art: Art, x: number, y: number): void {
  const { rand } = art;
  const n = 2 + Math.floor(rand() * 4);
  for (let k = 0; k < n; k++) {
    const r = 4 + rand() * 7;
    art.solid(
      ellipsePath(x + (rand() - 0.5) * 50, y + (rand() - 0.5) * 18, r, r * 0.7),
      rand() > 0.7 ? '#b9a48f' : '#5d4a6c',
      1.4,
    );
  }
}

/** Tube worms: white stalks with red plumes, huddled near the warmth. */
function drawTubeWorms(art: Art, x: number, y: number): void {
  const { rand } = art;
  const n = 5 + Math.floor(rand() * 7);
  for (let k = 0; k < n; k++) {
    const bx = x + (rand() - 0.5) * 70;
    const by = y + (rand() - 0.5) * 24;
    const len = 35 + rand() * 60;
    const lean = (rand() - 0.5) * 22;
    // The stalk as a thin closed shape, so it gets a fill and an outline.
    const tipX = bx + lean * 1.3;
    const tipY = by - len;
    const stalk = new Path2D();
    stalk.moveTo(bx - 4, by);
    stalk.quadraticCurveTo(bx + lean - 4, by - len * 0.6, tipX - 3.5, tipY);
    stalk.lineTo(tipX + 3.5, tipY);
    stalk.quadraticCurveTo(bx + lean + 4, by - len * 0.6, bx + 4, by);
    stalk.closePath();
    art.solid(stalk, '#e6dccf', 1.6);
    art.solid(ellipsePath(tipX, tipY - 6, 11, 9), rand() > 0.3 ? '#d9545e' : '#ff8a7a', 1.6);
  }
}

/** Where the blob is born: a rock with a cluster of tiny bubbles stuck to it. */
function drawBirthRock(art: Art, x: number, y: number): void {
  drawRock(art, x, y, 115);
  const { rand } = art;
  for (let k = 0; k < 10; k++) {
    const bx = x - 60 + rand() * 130;
    const by = y - 95 + rand() * 60;
    const r = 8 + rand() * 16;
    art.solid(ellipsePath(bx, by, r, r), 'rgba(160, 210, 230, 0.35)', 2);
  }
}

/** A row of small stones lining both edges of the path. */
function drawPathEdgeStones(art: Art): void {
  const { rand } = art;
  for (let i = 0; i < VENT_PATH.length; i += 2) {
    const p = VENT_PATH[i];
    const q = VENT_PATH[Math.min(VENT_PATH.length - 1, i + 1)];
    if (!p || !q) continue;
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    for (const side of [-1, 1]) {
      if (rand() > 0.6) continue;
      const off = PATH_HALF_WIDTH + 25 + rand() * 25;
      const x = p[0] + nx * off * side + (rand() - 0.5) * 20;
      const y = p[1] + ny * off * side * 0.8;
      const r = 7 + rand() * 12;
      art.group(y + r * 0.65, () => art.solid(ellipsePath(x, y, r, r * 0.65), '#5a4868', 1.6));
    }
  }
}

/** Dark rocks looming in the foreground corners. */
function drawForeground(art: Art): void {
  for (const [x, y, r] of [
    [60, 1090, 250],
    [430, 1130, 190],
    [1250, 1160, 160],
    [3020, 1100, 290],
    [2720, 1150, 210],
  ] as const) {
    // Always in front: nothing walks past the camera.
    art.group(Infinity, () => art.solid(ellipsePath(x, y, r * 1.3, r), '#110c1b', 4));
  }
}
