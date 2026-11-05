import { circle, cristae, decalCanvas, type Drawing } from '../render/blob/blob-decals';

/**
 * Looking down the microscope: a big round lens filling the screen, showing the blob's
 * insides like a textbook amoeba, alive. The membrane wobbles, the cytoplasm streams,
 * food vacuoles and water globules drift, the specks jiggle, the nucleus bobs, and the
 * contractile vacuole slowly fills and then pumps. In the corner, an empty spot where
 * something should be (or, later, Mito).
 *
 * Everything is coloured in pencil once up front: big patches of crayon texture, and
 * each organelle on its own. Each frame, the cell's wobbling shape is cut out of the
 * textures and the organelles are placed on top, so it moves without being redrawn.
 */

/** Model units across the lens, and its drawing resolution. */
const SPAN = 2.1;
const PX = 720;
const PX_PER_UNIT = PX / SPAN;

const COLORS = {
  water: '#e2ebf0',
  membrane: '#5d6fc0',
  ectoplasm: '#d6e6f6',
  endoplasm: '#bcd4ef',
  speck: '#34428c',
  graphite: '#241d2c',
};

interface Floater {
  sprite: HTMLCanvasElement;
  /** Resting position (model units) and how far it drifts. */
  x: number;
  y: number;
  drift: number;
  phase: number;
}

type Texture = 'water' | 'membrane' | 'ectoplasm' | 'endoplasm';

/** The crayon textures take a moment to colour in, so they're made once and shared. */
let sharedTextures: Record<Texture, HTMLCanvasElement> | null = null;

function crayonTextures(): Record<Texture, HTMLCanvasElement> {
  const patch = (color: string): HTMLCanvasElement =>
    decalCanvas(SPAN, (pen) => pen.solid(circle(0, 0, SPAN), color, false), 'shapes', PX_PER_UNIT);
  sharedTextures ??= {
    water: patch(COLORS.water),
    membrane: patch(COLORS.membrane),
    ectoplasm: patch(COLORS.ectoplasm),
    endoplasm: patch(COLORS.endoplasm),
  };
  return sharedTextures;
}

export class LensView {
  private readonly element: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly textures: Record<Texture, HTMLCanvasElement>;
  private readonly floaters: Floater[] = [];
  private readonly nucleus: HTMLCanvasElement;
  private readonly pump: HTMLCanvasElement;
  private readonly mito: HTMLCanvasElement | null;
  /** Specks in the endoplasm: angle, fraction of the way to the edge, radius in pixels. */
  private readonly specks: [number, number, number][] = [];
  private frame = 0;
  private start = 0;

  constructor(overlay: HTMLElement, options: { withMito?: boolean } = {}) {
    this.element = document.createElement('div');
    this.element.className = 'lens';
    this.element.hidden = true;
    const glass = document.createElement('div');
    glass.className = 'lens-glass';
    const canvas = document.createElement('canvas');
    canvas.width = PX;
    canvas.height = PX;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
    glass.append(canvas);
    this.element.append(glass);
    overlay.prepend(this.element);

    const rand = seeded(9);
    // Crayon textures: the whole lens coloured in each fill, cut to shape every frame.
    this.textures = crayonTextures();
    for (let k = 0; k < 420; k++) {
      this.specks.push([rand() * Math.PI * 2, Math.sqrt(rand()) * 0.86, 1.4 + rand() * 1.6]);
    }

    this.nucleus = sprite(0.44, (pen) => {
      pen.solid(circle(0, 0, 0.19), '#9246d8');
      pen.solid(circle(0.02, 0.01, 0.12), '#a85ce6', false);
      pen.solid(circle(-0.03, 0.03, 0.045), '#e56fcc');
    });
    this.pump = sprite(0.36, (pen) => {
      pen.solid(circle(0, 0, 0.15), '#9fa9ee');
      pen.solid(circle(-0.05, 0.05, 0.04), '#d4d9fa', false);
    });
    const food = sprite(0.26, foodVacuole(false));
    const rock = sprite(0.26, foodVacuole(true));
    const globule = sprite(0.07, (pen) => {
      pen.solid(circle(0, 0, 0.024), '#e58c7d');
      pen.solid(circle(-0.006, 0.006, 0.009), '#f8d3c8', false);
    });
    this.mito = options.withMito
      ? sprite(0.42, (pen) => {
          pen.solid(bean(0.17, 0.09), '#ffb27a');
          cristae(0.11, '#c85a30')(pen);
          for (const side of [-1, 1]) pen.solid(circle(side * 0.04, 0.045, 0.016), '#1c1b22');
        })
      : null;

    this.floaters.push(
      { sprite: food, x: -0.44, y: 0.1, drift: 0.06, phase: 0 },
      { sprite: food, x: -0.1, y: 0.46, drift: 0.05, phase: 2 },
      { sprite: rock, x: 0.26, y: -0.36, drift: 0.05, phase: 4 },
    );
    for (let k = 0; k < 12; k++) {
      const a = rand() * Math.PI * 2;
      const r = 0.25 + rand() * 0.45;
      this.floaters.push({
        sprite: globule,
        x: Math.cos(a) * r,
        y: Math.sin(a) * r,
        drift: 0.05 + rand() * 0.06,
        phase: rand() * 10,
      });
    }
  }

  show(): void {
    this.element.hidden = false;
    this.start = performance.now();
    const tick = (now: number): void => {
      this.draw((now - this.start) / 1000);
      this.frame = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(tick);
  }

  hide(): void {
    this.element.hidden = true;
    cancelAnimationFrame(this.frame);
  }

  dispose(): void {
    this.hide();
    this.element.remove();
  }

  /** One frame of the living cell, `t` seconds in. */
  private draw(t: number): void {
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.textures.water, 0, 0);
    // Model units, centred, y up.
    ctx.setTransform(PX_PER_UNIT, 0, 0, -PX_PER_UNIT, PX / 2, PX / 2);

    const edge = (a: number): number => cellEdge(a, t);
    // Membrane (a blue double line), then the clear ectoplasm, then the grainy endoplasm.
    this.fillShape(outline(edge, 1.04), this.textures.membrane);
    this.fillShape(outline(edge, 1), this.textures.ectoplasm);
    this.fillShape(outline(edge, 0.9), this.textures.endoplasm);
    this.stroke(outline(edge, 1.04), 3.4);
    this.stroke(outline(edge, 1), 2.6);
    this.stroke(outline(edge, 0.9), 1.6);

    // Specks jiggling in the streaming cytoplasm.
    ctx.fillStyle = COLORS.speck;
    for (const [a, f, size] of this.specks) {
      const swirl = a + t * 0.05 * (1 - f);
      const r = f * edge(swirl) * 0.88;
      const x = Math.cos(swirl) * r + Math.sin(t * 3 + a * 40) * 0.006;
      const y = Math.sin(swirl) * r + Math.cos(t * 2.6 + a * 31) * 0.006;
      ctx.beginPath();
      ctx.arc(x, y, size / PX_PER_UNIT, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting vacuoles and globules, circling slowly with the flow.
    for (const f of this.floaters) {
      const x = f.x + Math.sin(t * 0.5 + f.phase) * f.drift;
      const y = f.y + Math.cos(t * 0.4 + f.phase * 1.3) * f.drift;
      this.place(f.sprite, x, y, f.sprite.width / PX_PER_UNIT);
    }

    // The contractile vacuole slowly fills, then pumps out in a quick squeeze.
    const cycle = (t % 4) / 4;
    const fill = cycle < 0.85 ? 0.55 + (cycle / 0.85) * 0.5 : 1.05 - ((cycle - 0.85) / 0.15) * 0.5;
    this.place(this.pump, 0.36, 0.14, 0.36 * fill);

    // The nucleus, bobbing gently.
    this.place(
      this.nucleus,
      -0.04 + Math.sin(t * 0.7) * 0.015,
      -0.06 + Math.cos(t * 0.9) * 0.015,
      0.44,
    );

    // The empty spot (dashed, its dashes creeping round), or Mito settled into it.
    ctx.save();
    ctx.translate(0.2, 0.42);
    ctx.rotate(0.3);
    if (this.mito) {
      this.place(this.mito, 0, Math.sin(t * 1.6) * 0.012, 0.42);
    } else {
      ctx.setLineDash([0.035, 0.03]);
      ctx.lineDashOffset = -t * 0.02;
      ctx.strokeStyle = COLORS.graphite;
      ctx.lineWidth = 3 / PX_PER_UNIT;
      ctx.beginPath();
      ctx.ellipse(0, 0, 0.16, 0.08, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  /** Fills a shape with a crayon texture (textures are drawn the right way up). */
  private fillShape(path: Path2D, texture: HTMLCanvasElement): void {
    const { ctx } = this;
    ctx.save();
    ctx.clip(path);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(texture, 0, 0);
    ctx.restore();
  }

  /** A graphite line, gone over twice like the background's outlines. */
  private stroke(path: Path2D, width: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.strokeStyle = COLORS.graphite;
    ctx.lineJoin = 'round';
    ctx.lineWidth = width / PX_PER_UNIT;
    ctx.stroke(path);
    ctx.globalAlpha = 0.45;
    ctx.translate(1 / PX_PER_UNIT, -1 / PX_PER_UNIT);
    ctx.lineWidth = (width * 0.6) / PX_PER_UNIT;
    ctx.stroke(path);
    ctx.restore();
  }

  /** Draws a pencilled sprite centred at (x, y), `size` model units across. */
  private place(image: HTMLCanvasElement, x: number, y: number, size: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    // Sprites are images (y down); the lens space is y up.
    ctx.scale(1, -1);
    ctx.drawImage(image, -size / 2, -size / 2, size, size);
    ctx.restore();
  }
}

/** The cell's edge at angle `a`: a body reaching out in a few pseudopods, always moving. */
function cellEdge(a: number, t: number): number {
  return (
    0.68 +
    0.26 * Math.max(0, Math.sin(3 * a + 1 + Math.sin(t * 0.35) * 0.25)) ** 2.5 +
    0.12 * Math.max(0, Math.sin(2 * a - 0.6 - t * 0.12)) ** 3 +
    0.04 * Math.sin(5 * a + 2.3 + t * 0.8) +
    0.02 * Math.sin(11 * a - t * 1.7)
  );
}

function outline(edge: (a: number) => number, scale: number): Path2D {
  const p = new Path2D();
  const steps = 140;
  for (let k = 0; k <= steps; k++) {
    const a = (k / steps) * Math.PI * 2;
    const r = edge(a) * scale;
    if (k === 0) p.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else p.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  p.closePath();
  return p;
}

/** A small pencilled drawing, `size` model units square. */
function sprite(size: number, draw: Drawing): HTMLCanvasElement {
  return decalCanvas(size, draw, 'shapes', PX_PER_UNIT);
}

/** A food vacuole: green, with food curled up inside, or the swallowed pebble. */
function foodVacuole(rock: boolean): Drawing {
  return (pen) => {
    pen.solid(circle(0, 0, 0.11), '#61c56b');
    pen.solid(circle(0, 0, 0.085), '#7fd885', false);
    if (rock) {
      const pebble = new Path2D();
      pebble.moveTo(-0.05, -0.035);
      pebble.quadraticCurveTo(-0.065, 0.03, -0.005, 0.045);
      pebble.quadraticCurveTo(0.06, 0.045, 0.055, -0.01);
      pebble.quadraticCurveTo(0.04, -0.06, -0.05, -0.035);
      pebble.closePath();
      pen.solid(pebble, '#8a7f88');
      return;
    }
    for (let k = 0; k < 2; k++) {
      const curl = new Path2D();
      curl.moveTo(-0.05, 0.03 - k * 0.05);
      curl.bezierCurveTo(-0.01, 0.07 - k * 0.05, 0.02, -0.01 - k * 0.05, 0.05, 0.03 - k * 0.05);
      pen.line(curl, 2.6);
    }
  };
}

function bean(rx: number, ry: number): Path2D {
  const p = new Path2D();
  p.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  return p;
}

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
