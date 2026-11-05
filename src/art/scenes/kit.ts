import { seeded } from '../rng';
import { distanceOutsideLanes, type Lane, type Vec } from './paths';

/**
 * Shared tools for drawing a scene's layout: the two-layer drawing surface (flat colour
 * fills plus the line art an artist would draw first), a region map so each object is
 * coloured on its own, and the props several scenes share (rocks, nubs, sandy lanes).
 */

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

export interface Size {
  width: number;
  height: number;
}

/** The graphite every outline is drawn in. */
export const GRAPHITE = '#241d2c';

/**
 * Drawing surface with three layers. `solid` fills a shape, erases any outlines it covers
 * (so far-off lines never show through near things), then draws its own outline the way
 * an artist would: a firm line, gone over twice with a slightly unsteady hand.
 */
export class Art {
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

  get width(): number {
    return this.layout.fill.width;
  }

  get height(): number {
    return this.layout.fill.height;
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
  outline(path: Path2D, width: number, color = GRAPHITE): void {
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

/** A blank layout of the given size, ready to draw on. */
export function createArt(size: Size, seed: number): Art {
  const make = () => {
    const c = document.createElement('canvas');
    c.width = size.width;
    c.height = size.height;
    return c;
  };
  return new Art({ fill: make(), lines: make(), regions: make(), occluders: [] }, seeded(seed));
}

// ---- Shapes ----

/** A closed blob outline with a lumpy edge, used for rocks and rubble. */
export function lumpyPath(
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

export function ellipsePath(x: number, y: number, rx: number, ry: number, rotation = 0): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  return p;
}

export function polylinePath(points: readonly Vec[]): Path2D {
  const p = new Path2D();
  points.forEach(([x, y], i) => (i === 0 ? p.moveTo(x, y) : p.lineTo(x, y)));
  return p;
}

// ---- Ground ----

/** Mottled sediment (fill only: an artist wouldn't outline these). */
export function drawSediment(art: Art, colors: readonly string[], top = 170, count = 420): void {
  const { fill: ctx, rand } = art;
  for (let i = 0; i < count; i++) {
    const x = rand() * art.width;
    const y = top + rand() * (art.height - top);
    const rx = 30 + rand() * 170;
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)] ?? '#30243c';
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
export function drawFloorPatches(art: Art, seed: number, count = 70): void {
  // Its own random sequence, so adding patches never moves anything else in the scene.
  const rand = seeded(seed);
  for (let i = 0; i < count; i++) {
    const x = rand() * art.width;
    const y = rand() * art.height;
    const rx = 140 + rand() * 220;
    const path = lumpyPath(x, y, rx, rx * (0.45 + rand() * 0.25), rand, 9);
    art.claimRegion((r) => r.fill(path));
  }
}

/** Fissures in the floor: line art only. */
export function drawCracks(art: Art, count: number, color: string, top = 260): void {
  const { rand } = art;
  for (let i = 0; i < count; i++) {
    let x = rand() * art.width;
    let y = top + rand() * (art.height - top - 40);
    const crack = new Path2D();
    crack.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += 20 + rand() * 40;
      y += (rand() - 0.5) * 22;
      crack.lineTo(x, y);
    }
    art.outline(crack, 2 + rand() * 1.5, color);
  }
}

export interface LaneStyle {
  /** Bands from the outer edge to the middle. */
  bands: readonly [string, string, string, string];
  border: string;
  ripple: string;
  /** How many sand ripples to draw on each lane. */
  ripples: number;
}

/**
 * Sandy lanes: banded colour lighter toward the middle, a pencil border on each side and
 * ripples across. Several lanes (a path and its branches) merge into one coloured object.
 */
export function drawLanes(art: Art, lanes: readonly Lane[], style: LaneStyle): void {
  const { fill: ctx, rand } = art;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const widths = (hw: number) => [hw * 2 + 60, hw * 2, (hw * 4) / 3, (hw * 2) / 3];
  style.bands.forEach((color, band) => {
    ctx.strokeStyle = color;
    for (const l of lanes) {
      ctx.lineWidth = widths(l.halfWidth)[band] ?? 0;
      ctx.stroke(polylinePath(l.points));
    }
  });
  // The sand is one object to colour in.
  art.claimRegion((r) => {
    r.lineCap = 'round';
    r.lineJoin = 'round';
    for (const l of lanes) {
      r.lineWidth = l.halfWidth * 2 + 20;
      r.stroke(polylinePath(l.points));
    }
  });
  // Border lines: stroke wide, then erase the middle, leaving one line per side.
  const line = art.line;
  line.save();
  line.strokeStyle = style.border;
  line.globalAlpha = 0.85;
  for (const l of lanes) {
    line.lineWidth = l.halfWidth * 2 + 26;
    line.stroke(polylinePath(l.points));
  }
  line.globalCompositeOperation = 'destination-out';
  line.globalAlpha = 1;
  for (const l of lanes) {
    line.lineWidth = l.halfWidth * 2 + 20;
    line.stroke(polylinePath(l.points));
  }
  line.restore();
  // Sand ripples across the path.
  ctx.strokeStyle = style.ripple;
  ctx.lineWidth = 4;
  for (const l of lanes) {
    for (let i = 0; i < style.ripples; i++) {
      const p = l.points[Math.floor(rand() * l.points.length)];
      if (!p) continue;
      const x = p[0] + (rand() - 0.5) * 160;
      const y = p[1] + (rand() - 0.5) * 120;
      if (distanceOutsideLanes(lanes, x, y) > 0) continue;
      ctx.beginPath();
      ctx.ellipse(x, y, 26 + rand() * 20, 6, 0, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  }
}

/** A row of small stones lining both edges of each lane. */
export function drawLaneEdgeStones(art: Art, lanes: readonly Lane[], color: string): void {
  const { rand } = art;
  for (const l of lanes) {
    for (let i = 0; i < l.points.length; i += 2) {
      const p = l.points[i];
      const q = l.points[Math.min(l.points.length - 1, i + 1)];
      if (!p || !q) continue;
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      for (const side of [-1, 1]) {
        if (rand() > 0.6) continue;
        const off = l.halfWidth + 25 + rand() * 25;
        const x = p[0] + nx * off * side + (rand() - 0.5) * 20;
        const y = p[1] + ny * off * side * 0.8;
        const r = 7 + rand() * 12;
        // Not on another lane's sand (where a branch joins).
        if (distanceOutsideLanes(lanes, x, y) < 10) continue;
        // Stones on the far (upper) border sit behind the sand: anyone standing on the
        // lane is in front of them, even right at its edge.
        const far = y < p[1];
        const baseY = far ? Math.min(y + r * 0.65, p[1] - l.halfWidth - 1) : y + r * 0.65;
        art.group(baseY, () => art.solid(ellipsePath(x, y, r, r * 0.65), color, 1.6));
      }
    }
  }
}

// ---- Props ----

export type RockPalette = readonly [light: string, mid: string, dark: string];

/** Rocks of varied shape and colour: a few lumpy masses with a lit top-left. */
export function drawRock(
  art: Art,
  x: number,
  y: number,
  r: number,
  palettes: readonly RockPalette[],
): void {
  const { fill: ctx, rand } = art;
  const palette = palettes[Math.floor(rand() * palettes.length)] ?? palettes[0];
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

/** Little mineral nubs and shells dotted across the floor. */
export function drawNubs(
  art: Art,
  x: number,
  y: number,
  colors: readonly [common: string, rare: string],
): void {
  const { rand } = art;
  const n = 2 + Math.floor(rand() * 4);
  for (let k = 0; k < n; k++) {
    const r = 4 + rand() * 7;
    art.solid(
      ellipsePath(x + (rand() - 0.5) * 50, y + (rand() - 0.5) * 18, r, r * 0.7),
      rand() > 0.7 ? colors[1] : colors[0],
      1.4,
    );
  }
}

/** Dark shapes looming in the foreground, always in front of the player. */
export function drawForeground(
  art: Art,
  rocks: readonly (readonly [x: number, y: number, r: number])[],
  color: string,
): void {
  for (const [x, y, r] of rocks) {
    art.group(Infinity, () => art.solid(ellipsePath(x, y, r * 1.3, r), color, 4));
  }
}

/** Darkness gathering toward the edges, centred on (cx, cy) as fractions of the scene. */
export function drawVignette(art: Art, cx: number, cy: number, strength: number): void {
  const ctx = art.fill;
  const { width: w, height: h } = art;
  const g = ctx.createRadialGradient(w * cx, h * cy, h * 0.3, w * cx, h * cy, w * 0.62);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, `rgba(6, 4, 14, ${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
