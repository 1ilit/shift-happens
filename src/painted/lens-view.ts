import { circle, cristae, decalCanvas, type Drawing } from '../render/blob/blob-decals';
import { cursor } from '../ui/cursors';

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
const SPAN = 2.75;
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

/** What's under a click in the lens. */
export type LensPart =
  'nucleus' | 'pump' | 'food' | 'rock' | 'empty' | 'mito' | 'membrane' | 'cytoplasm' | 'outside';

export class LensView {
  private readonly element: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly knob: HTMLInputElement;
  /** Focus 0..1, and where it's sharp (for the exam; null: always sharp). */
  private focus = 0.5;
  private sharpAt: number | null = null;
  private onFocused: (() => void) | null = null;
  private onPick: ((part: LensPart) => void) | null = null;
  /** Where things were last drawn (model units), to tell what a click hit. */
  private hits: { part: LensPart; x: number; y: number; r: number }[] = [];
  private time = 0;
  private readonly glass: HTMLElement;
  private readonly prompt: HTMLElement;
  private readonly textures: Record<Texture, HTMLCanvasElement>;
  private readonly floaters: Floater[] = [];
  private readonly nucleus: HTMLCanvasElement;
  private readonly pump: HTMLCanvasElement;
  private readonly mito: HTMLCanvasElement | null;
  private readonly foodSprite: HTMLCanvasElement;
  private readonly rockSprite: HTMLCanvasElement;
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
    this.canvas = canvas;
    this.ctx = ctx;
    glass.append(canvas);
    // The focus knob (only shown for the exam).
    const focus = document.createElement('label');
    focus.className = 'lens-focus';
    focus.hidden = true;
    const knobLabel = document.createElement('span');
    knobLabel.textContent = 'focus';
    this.knob = document.createElement('input');
    this.knob.type = 'range';
    this.knob.min = '0';
    this.knob.max = '1000';
    this.knob.value = '500';
    this.knob.addEventListener('input', () => this.setFocus(Number(this.knob.value) / 1000));
    focus.append(this.knob, knobLabel);
    this.glass = glass;
    this.prompt = document.createElement('div');
    this.prompt.className = 'lens-prompt';
    this.prompt.hidden = true;
    this.element.append(glass, focus, this.prompt);
    overlay.prepend(this.element);
    glass.addEventListener(
      'wheel',
      (e) => {
        if (this.sharpAt === null) return;
        e.preventDefault();
        this.setFocus(this.focus - e.deltaY * 0.0006);
      },
      { passive: false },
    );
    canvas.addEventListener('click', (e) => {
      if (!this.onPick) return;
      e.stopPropagation();
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width - 0.5) * SPAN;
      const y = (0.5 - (e.clientY - rect.top) / rect.height) * SPAN;
      const pick = this.onPick;
      this.onPick = null;
      canvas.style.cursor = '';
      this.glass.style.pointerEvents = '';
      this.prompt.hidden = true;
      pick(this.partAt(x, y));
    });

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
    this.foodSprite = food;
    this.rockSprite = rock;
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
    this.sharpAt = null;
    this.canvas.style.filter = '';
    this.glass.style.pointerEvents = '';
    this.prompt.hidden = true;
    const knob = this.knob.parentElement;
    if (knob) knob.hidden = true;
  }

  /**
   * The exam: the picture starts out of focus, with a knob beside it; resolves once
   * it's been turned until it's sharp.
   */
  blurred(): Promise<void> {
    this.sharpAt = 0.18 + Math.random() * 0.25;
    this.focus = 0.92;
    this.knob.value = String(this.focus * 1000);
    const knob = this.knob.parentElement;
    if (knob) knob.hidden = false;
    this.glass.style.pointerEvents = 'auto';
    this.setFocus(this.focus);
    return new Promise((resolve) => (this.onFocused = resolve));
  }

  /** Waits for a click in the lens (with a reminder of what to click); resolves with what was clicked. */
  pick(prompt: string): Promise<LensPart> {
    this.canvas.style.cursor = cursor('aim');
    this.glass.style.pointerEvents = 'auto';
    this.prompt.textContent = prompt;
    this.prompt.hidden = false;
    return new Promise((resolve) => (this.onPick = resolve));
  }

  private setFocus(focus: number): void {
    this.focus = Math.max(0, Math.min(1, focus));
    if (this.sharpAt === null) return;
    const off = Math.abs(this.focus - this.sharpAt);
    const sharp = off < 0.035;
    this.canvas.style.filter = sharp ? '' : `blur(${Math.min(26, off * 70).toFixed(1)}px)`;
    if (sharp && this.onFocused) {
      const done = this.onFocused;
      this.onFocused = null;
      this.sharpAt = null;
      this.canvas.style.filter = '';
      this.glass.style.pointerEvents = '';
      const knob = this.knob.parentElement;
      if (knob) knob.hidden = true;
      done();
    }
  }

  /** What's at a point in the lens (model units), from the last frame drawn. */
  private partAt(x: number, y: number): LensPart {
    // Smallest first, so a vacuole on top of the cytoplasm wins.
    const sorted = [...this.hits].sort((a, b) => a.r - b.r);
    for (const h of sorted) if (Math.hypot(x - h.x, y - h.y) < h.r) return h.part;
    const a = Math.atan2(y, x);
    const r = Math.hypot(x, y);
    const edge = cellEdge(a, this.time);
    if (r > edge * 1.06) return 'outside';
    if (r > edge * 0.88) return 'membrane';
    return 'cytoplasm';
  }

  dispose(): void {
    this.hide();
    this.element.remove();
  }

  /** One frame of the living cell, `t` seconds in. */
  private draw(t: number): void {
    const { ctx } = this;
    this.time = t;
    this.hits = [];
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
      const part =
        f.sprite === this.rockSprite ? 'rock' : f.sprite === this.foodSprite ? 'food' : null;
      if (part) this.hits.push({ part, x, y, r: 0.12 });
    }

    // The contractile vacuole slowly fills, then pumps out in a quick squeeze.
    const cycle = (t % 4) / 4;
    const fill = cycle < 0.85 ? 0.55 + (cycle / 0.85) * 0.5 : 1.05 - ((cycle - 0.85) / 0.15) * 0.5;
    this.place(this.pump, 0.36, 0.14, 0.36 * fill);
    this.hits.push({ part: 'pump', x: 0.36, y: 0.14, r: 0.16 * fill });

    // The nucleus, bobbing gently.
    const nx = -0.04 + Math.sin(t * 0.7) * 0.015;
    const ny = -0.06 + Math.cos(t * 0.9) * 0.015;
    this.place(this.nucleus, nx, ny, 0.44);
    this.hits.push({ part: 'nucleus', x: nx, y: ny, r: 0.2 });
    this.hits.push({ part: this.mito ? 'mito' : 'empty', x: 0.2, y: 0.42, r: 0.17 });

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

/** A food vacuole: green, with a chicken leg inside (lunch), or the swallowed pebble. */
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
    // A chicken leg, engulfed whole: the bone sticking out one end, two knobs on it.
    pen.at(
      0,
      0,
      () => {
        const bone = new Path2D();
        bone.rect(0.01, -0.011, 0.05, 0.022);
        pen.solid(bone, '#f6efe2');
        pen.solid(circle(0.064, 0.014, 0.014), '#f6efe2');
        pen.solid(circle(0.064, -0.014, 0.014), '#f6efe2');
        const meat = new Path2D();
        meat.moveTo(0.02, -0.016);
        meat.bezierCurveTo(-0.01, -0.05, -0.07, -0.045, -0.072, 0);
        meat.bezierCurveTo(-0.07, 0.045, -0.01, 0.05, 0.02, 0.016);
        meat.closePath();
        pen.solid(meat, '#c98a4a');
        const crisp = new Path2D();
        crisp.moveTo(-0.05, 0.022);
        crisp.quadraticCurveTo(-0.03, 0.034, -0.008, 0.026);
        pen.line(crisp, 1.6);
      },
      0.5,
    );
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
