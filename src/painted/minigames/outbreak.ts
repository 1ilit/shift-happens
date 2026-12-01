import { audio } from '../../audio/audio';
import { decalCanvas, type DecalPen } from '../../render/blob/blob-decals';
import { BLOB_DRAWINGS } from '../../render/blob/drawn-cast';
import type { CloseUpSpec } from '../close-up';
import { plate, rect, write } from './draw';

/**
 * Scaling down, in the infected spot in the heart wall. The consultant does what
 * bacteria do: binary fission. Every few seconds each one stretches, pinches in the
 * middle and splits into two. Tap them before they scale. One verb: tap. Clear them all
 * and he's gone; let them get to a crowd and he's "scaled" (start again).
 */

const SIZE = [2.0, 1.36] as const;
const INK = '#241d2c';
const RED = '#c84c5a';
/** Where they can wander. */
const BOUNDS = { x: 0.84, top: 0.36, bottom: -0.46 } as const;
/** How many it takes to lose. */
const CROWD = 12;
/** Seconds of reinforcements wriggling in at the start (so it isn't over in a tap). */
const ARRIVALS = 14;
/** Close-up units tall, per bacterium. */
const SCALE = 0.27;
/** Canvas pixels per close-up unit, for the pencilled sprite. */
const SPRITE_PX = 720;

interface Bug {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds alive, and when it splits. */
  age: number;
  splitAt: number;
  /** Seconds since it got tapped (squashing, fading), or -1. */
  hit: number;
}

interface Pop {
  text: string;
  x: number;
  y: number;
  age: number;
  bad: boolean;
}

let sprite: HTMLCanvasElement | null = null;
/** The consultant, exactly as he looks everywhere else, pencilled once. */
function bugSprite(): HTMLCanvasElement {
  sprite ??= decalCanvas(1.6, BLOB_DRAWINGS.bacterium, 'shapes', SPRITE_PX * SCALE);
  return sprite;
}

export function outbreakCloseUp(): { spec: CloseUpSpec; done: () => boolean } {
  let bugs: Bug[] = [];
  let pops: Pop[] = [];
  let t = 0;
  let started = false;
  let nextIn = 0;
  let shake = 0;
  let result: 'win' | 'scaled' | null = null;
  let resultAt = 0;
  let won = false;
  let close: () => void = () => undefined;

  const make = (x: number, y: number, first = false): Bug => {
    const a = Math.random() * Math.PI * 2;
    const speed = 0.12 + Math.random() * 0.14;
    return {
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      age: 0,
      // The first one waits for you; after that, every 1.5 to 2.2 seconds.
      splitAt: first ? 999 : 1.5 + Math.random() * 0.7,
      hit: -1,
    };
  };

  const reset = (): void => {
    bugs = [make(0, -0.05, true)];
    pops = [];
    t = 0;
    started = false;
    nextIn = 0;
    result = null;
  };
  reset();

  const pop = (text: string, x: number, y: number, bad = false): void => {
    pops.push({ text, x, y, age: 0, bad });
  };

  const start = (): void => {
    if (started) return;
    started = true;
    // Caught him: he's already split while you were looking.
    for (const b of bugs) b.splitAt = 0.2;
  };

  const tap = (x: number, y: number): void => {
    if (result) return;
    const live = bugs.filter((b) => b.hit < 0);
    let best: Bug | null = null;
    let bestD = 0.13;
    for (const b of live) {
      const d = Math.hypot(x - b.x, (y - b.y) * 0.8);
      if (d < bestD) {
        best = b;
        bestD = d;
      }
    }
    if (!best) {
      audio.play('click', { pitch: 0.5, volume: 0.4 });
      return;
    }
    if (!started) {
      // The first tap: he splits.
      start();
      audio.play('boing', { pitch: 1.3 });
      pop('I SCALE!', best.x, best.y + 0.16, true);
      return;
    }
    best.hit = 0;
    audio.play('squelch', { pitch: 1.2 + Math.random() * 0.3, volume: 0.8 });
    audio.play('pop', { pitch: 1.4, volume: 0.5 });
    pop(['POP!', 'let go!', 'downsized!', 'POP!'][Math.floor(Math.random() * 4)] ?? 'POP!', best.x, best.y + 0.16);
  };

  const step = (dt: number, time: number): void => {
    if (result) {
      if (result === 'scaled' && time - resultAt > 2.6) reset();
      return;
    }
    if (started) t += dt;
    // Reinforcements, wriggling in from the edges, for a while.
    if (started && t < ARRIVALS) {
      nextIn -= dt;
      if (nextIn <= 0) {
        const side = Math.random() < 0.5 ? -1 : 1;
        bugs.push(make(side * BOUNDS.x, BOUNDS.bottom + Math.random() * 0.7));
        nextIn = 2.2 + Math.random() * 1.2;
      }
    }
    const born: Bug[] = [];
    for (const b of bugs) {
      if (b.hit >= 0) {
        b.hit += dt;
        continue;
      }
      // The first one stands there, smug, until you go for him.
      if (!started) continue;
      b.age += dt;
      // Slows right down while it's splitting.
      const busy = b.splitAt - b.age < 0.35 ? 0.2 : 1;
      b.x += b.vx * dt * busy;
      b.y += b.vy * dt * busy;
      if (Math.abs(b.x) > BOUNDS.x) {
        b.x = Math.sign(b.x) * BOUNDS.x;
        b.vx = -b.vx;
      }
      if (b.y > BOUNDS.top || b.y < BOUNDS.bottom) {
        b.y = Math.max(BOUNDS.bottom, Math.min(BOUNDS.top, b.y));
        b.vy = -b.vy;
      }
      if (b.age >= b.splitAt) {
        // Binary fission: two, side by side, off in different directions.
        const twin = make(b.x + 0.06, b.y);
        twin.vx = Math.abs(twin.vx);
        Object.assign(b, make(b.x - 0.06, b.y));
        b.vx = -Math.abs(b.vx);
        born.push(twin);
        audio.play('plop', { pitch: 1.3 + Math.random() * 0.3, volume: 0.5 });
        if (Math.random() < 0.3) pop('I SCALE.', b.x + 0.03, b.y + 0.16, true);
      }
    }
    bugs = bugs.concat(born).filter((b) => b.hit < 0.35);
    const live = bugs.filter((b) => b.hit < 0).length;
    if (started && live === 0 && t >= ARRIVALS) {
      result = 'win';
      won = true;
      resultAt = time;
      audio.play('solve');
      window.setTimeout(() => close(), 2200);
    } else if (live >= CROWD) {
      result = 'scaled';
      resultAt = time;
      shake = 0.4;
      audio.play('bonk', { pitch: 0.7 });
    }
  };

  const spec: CloseUpSpec = {
    title: 'The infected spot',
    size: SIZE,
    drawing: spotRoom,
    animate: (ctx, dt, time) => {
      step(dt, time);
      shake = Math.max(0, shake - dt);
      for (const p of pops) p.age += dt;
      pops = pops.filter((p) => p.age < 0.9);

      ctx.save();
      if (shake > 0) ctx.translate(Math.sin(time * 70) * shake * 0.03, 0);
      // Back ones first.
      for (const b of [...bugs].sort((a, c) => c.y - a.y)) drawBug(ctx, b, time);
      for (const p of pops) {
        ctx.globalAlpha = 1 - p.age / 0.9;
        write(ctx, p.text, p.x, p.y + p.age * 0.1, 0.05, p.bad ? '#3a2a10' : '#fff6c0');
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      const live = bugs.filter((b) => b.hit < 0).length;
      const label = `Consultants: ${live}`;
      ctx.save();
      ctx.font = `700 0.048px 'Gaegu', 'Comic Sans MS', cursive`;
      const w = ctx.measureText(label).width + 0.07;
      ctx.restore();
      plate(ctx, -0.96 + w / 2, 0.6, w, 0.1);
      write(ctx, label, -0.96 + 0.035, 0.597, 0.048, live >= CROWD - 3 ? RED : INK, 'left');
      plate(ctx, 0, -0.6, 1.5, 0.1);
      write(
        ctx,
        result === 'win'
          ? 'All gone. The swelling goes down. Consultancy: concluded.'
          : result === 'scaled'
            ? 'He scaled. There are a dozen of him now. Try again...'
            : started
              ? t < ARRIVALS
                ? 'tap them before they split!'
                : 'get the last of them!'
              : 'tap the consultant.',
        0,
        -0.603,
        0.048,
        result === 'scaled' ? RED : INK,
      );
    },
    onOpen: (view) => (close = () => view.close()),
    drag: {
      canGrab: () => null,
      down: (x, y) => {
        tap(x, y);
        return false;
      },
      move: () => undefined,
      up: () => undefined,
    },
    items: [],
  };
  if (import.meta.env.DEV) {
    Object.assign(window, {
      __outbreak: {
        /** Taps every live one. */
        tapAll: () => {
          for (const b of bugs.filter((k) => k.hit < 0)) tap(b.x, b.y);
        },
        state: () => ({ t, result, live: bugs.filter((b) => b.hit < 0).length }),
      },
    });
  }
  return { spec, done: () => won };
}

/** One consultant: wobbling as he walks, stretching as he splits, squashed when tapped. */
function drawBug(ctx: CanvasRenderingContext2D, b: Bug, time: number): void {
  const image = bugSprite();
  const left = b.splitAt - b.age;
  // Splitting: he stretches out sideways and pinches.
  const stretch = b.hit < 0 && left < 0.5 ? 1 + (1 - left / 0.5) * 0.55 : 1;
  const squash = b.hit >= 0 ? Math.max(0.15, 1 - b.hit * 2.6) : 1;
  const wob = b.hit < 0 ? Math.sin(time * 9 + b.x * 13) * 0.05 : 0;
  ctx.save();
  if (b.hit >= 0) ctx.globalAlpha = Math.max(0, 1 - b.hit / 0.35);
  ctx.translate(b.x, b.y - 0.1);
  ctx.rotate(wob);
  const s = SCALE / (SPRITE_PX * SCALE);
  ctx.scale(s * stretch * (b.hit >= 0 ? 1.3 : 1), -s * squash);
  // The drawing's ground is 0.56 below its origin: stand him on (b.x, b.y - 0.1).
  ctx.drawImage(image, -image.width / 2, -image.height / 2 - 0.56 * SPRITE_PX * SCALE);
  ctx.restore();
}

/** Inside the swelling: hot pink tissue, puffy cells, flecks of pus. */
function spotRoom(pen: DecalPen): void {
  pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#c4525f', false);
  // A few big soft swollen cells, no fuss.
  for (const [x, y, rx, ry] of [
    [-0.62, 0.3, 0.34, 0.22],
    [0.1, 0.42, 0.4, 0.2],
    [0.72, 0.22, 0.3, 0.24],
    [-0.3, -0.18, 0.38, 0.22],
    [0.48, -0.32, 0.36, 0.2],
  ] as const) {
    const p = new Path2D();
    p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    pen.solid(p, '#d4646f', false);
  }
  for (const [x, y] of [
    [-0.7, 0.3],
    [0.55, 0.42],
    [0.2, -0.3],
    [-0.35, -0.42],
    [0.82, -0.12],
  ] as const) {
    const p = new Path2D();
    p.ellipse(x, y, 0.035, 0.03, 0, 0, Math.PI * 2);
    pen.solid(p, '#e8d27a');
  }
}
