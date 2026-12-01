import { audio } from '../../audio/audio';
import { circle, decalCanvas, ellipse, type DecalPen } from '../../render/blob/blob-decals';
import { BLOB_DRAWINGS } from '../../render/blob/drawn-cast';
import type { CloseUpSpec } from '../close-up';
import { plate, rect, write } from './draw';

/**
 * One small step: Tik's first crawl up onto land. Tap, tap, tap: every tap heaves him a
 * little way up the beach on his fins. Stop and he slowly slides back down the wet slope.
 * And the waves keep rolling in behind him: if one catches him, the backwash drags him
 * back. Get him up past the wet sand to the dry, to the first little plants. One verb: tap.
 */

const SIZE = [2.0, 1.36] as const;
const INK = '#241d2c';
/** Where he starts (in the shallows), and the dry sand he's heading for. */
const START = -0.62;
const GOAL = 0.6;
/** How far one tap heaves him. */
const HEAVE = 0.034;
/** How fast he slides back down when you stop (units a second), on the wet sand. */
const SLIDE = 0.07;
/** Where the sand dries out (no more sliding back past here). */
const DRY = 0.18;
/** How far a wave drags him back. */
const DRAG = 0.14;
/** Close-up units tall per drawing unit, and the sprite's resolution. */
const SCALE = 0.38;
const SPRITE_PX = 520;
/** Where the drawing's ground line sits in the sprite (drawing units below centre). */
const FEET = 0.46;

/** The ground: a gentle slope up from the water on the left to the dunes on the right. */
const ground = (x: number): number => -0.36 + (x + 1) * 0.07;
/** Where the water sits between waves (a water line, as a height on the slope). */
const SEA = -0.36 + (1 - 0.72) * 0.07;

let sprite: HTMLCanvasElement | null = null;
function tikSprite(): HTMLCanvasElement {
  sprite ??= decalCanvas(
    [1.6, 1.3],
    (pen) => pen.at(0, 0.1, () => BLOB_DRAWINGS.tik(pen)),
    'shapes',
    SPRITE_PX * SCALE,
  );
  return sprite;
}

interface Pop {
  text: string;
  x: number;
  y: number;
  age: number;
}

export function firstStepsCloseUp(): { spec: CloseUpSpec; done: () => boolean } {
  let x = START;
  let heave = 0;
  /** Seconds since the last tap (he only slides back once you stop). */
  let idle = 9;
  let taps = 0;
  let won = false;
  let close: () => void = () => undefined;
  let pops: Pop[] = [];
  // The waves: wait, rush up, wash back.
  let wave: 'wait' | 'up' | 'down' = 'wait';
  let waveT = 2.4;
  let reach = SEA;
  let edge = SEA;
  let caught = false;

  const pop = (text: string): void => {
    pops.push({ text, x, y: ground(x) + 0.3, age: 0 });
  };

  const tap = (): void => {
    if (won) return;
    x = Math.min(GOAL, x + HEAVE);
    heave = 1;
    idle = 0;
    taps++;
    audio.play('hop', { pitch: 0.75 + Math.random() * 0.25, volume: 0.45 });
    if (taps % 9 === 0)
      pop(['heave!', 'nearly legs!', 'look at me!', 'EXPANSION!'][(taps / 9 - 1) % 4] ?? 'heave!');
    if (x >= GOAL) {
      won = true;
      pop('one small step...');
      audio.play('solve');
      window.setTimeout(() => close(), 2400);
    }
  };

  const step = (dt: number): void => {
    for (const p of pops) p.age += dt;
    pops = pops.filter((p) => p.age < 1.2);
    heave = Math.max(0, heave - dt * 6);
    idle += dt;
    // Stop tapping and he slides back down the wet slope.
    if (!won && idle > 0.35 && x < DRY) x = Math.max(START, x - SLIDE * dt);
    // Waves, rolling up behind him, a little further each time.
    waveT -= dt;
    if (wave === 'wait' && waveT <= 0 && !won) {
      wave = 'up';
      waveT = 0.9;
      reach = ground(-0.3 + Math.random() * 0.45);
      caught = false;
      audio.play('slurp', { pitch: 0.5, volume: 0.35 });
    } else if (wave === 'up' && waveT <= 0) {
      wave = 'down';
      waveT = 1.1;
      if (caught) {
        // The backwash takes him with it.
        x = Math.max(START, x - DRAG);
        audio.play('squelch', { pitch: 0.6, volume: 0.6 });
        pop(['glub!', 'nooo', 'the sea misses me'][Math.floor(Math.random() * 3)] ?? 'glub!');
      }
    } else if (wave === 'down' && waveT <= 0) {
      wave = 'wait';
      waveT = 1.4 + Math.random() * 1.2;
    }
    const f = wave === 'up' ? 1 - waveT / 0.9 : wave === 'down' ? waveT / 1.1 : 0;
    const eased = wave === 'up' ? 1 - (1 - f) ** 3 : f * f * (3 - 2 * f);
    edge = SEA + (reach - SEA) * eased;
    if (wave === 'up' && waterX(edge) > x) caught = true;
  };

  const spec: CloseUpSpec = {
    title: 'One small step',
    size: SIZE,
    drawing: shore,
    animate: (ctx, dt, time) => {
      step(dt);
      drawSea(ctx, edge, time);
      drawTik(ctx, x, time);
      for (const p of pops) {
        ctx.globalAlpha = Math.min(1, 2.5 * (1 - p.age / 1.2));
        const w = Math.max(0.24, p.text.length * 0.028);
        plate(ctx, p.x, p.y + p.age * 0.06, w, 0.085);
        write(ctx, p.text, p.x, p.y + p.age * 0.06 - 0.003, 0.044, INK);
        ctx.globalAlpha = 1;
      }
      // How far: a little track along the top, sea to plants.
      const along = (x - START) / (GOAL - START);
      plate(ctx, 0, 0.6, 0.9, 0.08);
      ctx.save();
      ctx.fillStyle = '#9ad86a';
      ctx.fillRect(-0.4, 0.585, 0.8 * along, 0.03);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.005;
      ctx.strokeRect(-0.4, 0.585, 0.8, 0.03);
      ctx.restore();
      plate(ctx, 0, -0.6, 1.5, 0.1);
      write(
        ctx,
        won
          ? 'Tik is on dry land. Wheezing. Beaming.'
          : 'Tap fast to help Tik crawl up the beach! Stay ahead of the waves.',
        0,
        -0.603,
        0.044,
        INK,
      );
    },
    onOpen: (view) => (close = () => view.close()),
    drag: {
      canGrab: () => null,
      down: () => {
        tap();
        return false;
      },
      move: () => undefined,
      up: () => undefined,
    },
    items: [],
  };
  if (import.meta.env.DEV) {
    Object.assign(window, {
      __steps: {
        /** Taps about seven times a second until he's there. */
        auto: () => {
          const id = window.setInterval(() => {
            if (won) window.clearInterval(id);
            else tap();
          }, 140);
        },
        state: () => ({ x, won, taps }),
      },
    });
  }
  return { spec, done: () => won };

  function drawTik(ctx: CanvasRenderingContext2D, at: number, time: number): void {
    const image = tikSprite();
    const gy = ground(at);
    // Each tap: a heave up and forward, nose first. Idle: a tired little breath.
    const lift = Math.sin(heave * Math.PI) * 0.035;
    const tilt = Math.sin(heave * Math.PI) * 0.08 + 0.07 + Math.sin(time * 3) * 0.01;
    const breathe = 1 + Math.sin(time * 4) * 0.015;
    ctx.save();
    ctx.translate(at, gy + lift);
    ctx.rotate(tilt);
    const k = 1 / SPRITE_PX;
    ctx.scale(k * (1 + heave * 0.05), -k * breathe * (1 - heave * 0.04));
    ctx.drawImage(image, -image.width / 2, -image.height / 2 - FEET * SPRITE_PX * SCALE);
    ctx.restore();
  }
}

/** The x where the water's edge crosses the slope, for a water line at `edge`. */
function waterX(edge: number): number {
  return (edge + 0.36) / 0.07 - 1;
}

/** The sea, washing up the slope to `edge`, with a frill of foam on the front. */
function drawSea(ctx: CanvasRenderingContext2D, edge: number, time: number): void {
  const left = -SIZE[0] / 2;
  const bottom = -SIZE[1] / 2;
  const front = Math.min(SIZE[0] / 2, waterX(edge));
  const surface = (x: number): number => edge + 0.012 + Math.sin(x * 9 + time * 2.4) * 0.006;
  const water = new Path2D();
  water.moveTo(left, bottom);
  for (let x = left; x < front - 0.06; x += 0.04) water.lineTo(x, surface(x));
  water.quadraticCurveTo(front - 0.01, surface(front), front + 0.03, edge - 0.004);
  water.lineTo(front + 0.03, bottom);
  water.closePath();
  const g = ctx.createLinearGradient(0, edge, 0, bottom);
  g.addColorStop(0, 'rgba(110, 210, 215, 0.78)');
  g.addColorStop(1, 'rgba(24, 130, 170, 0.95)');
  ctx.fillStyle = g;
  ctx.fill(water);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 0.018;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(left, surface(left));
  for (let x = left; x < front - 0.06; x += 0.04) ctx.lineTo(x, surface(x));
  ctx.quadraticCurveTo(front - 0.01, surface(front), front + 0.03, edge - 0.004);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let k = 0; k < 8; k++) {
    const bx = front - 0.05 - k * 0.05;
    ctx.beginPath();
    ctx.arc(bx, surface(bx) - 0.02 - (k % 3) * 0.012, 0.006, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The shore, side on: sky, the sea's horizon, and the beach sloping up to the first plants. */
function shore(pen: DecalPen): void {
  const [w, h] = SIZE;
  // Sky.
  pen.solid(rect(0, h / 4, w, h / 2), '#a8dcf6', false);
  pen.solid(rect(0, 0.04, w, 0.08), '#d4eef8', false);
  cloud(pen, 0.62, 0.4, 1);
  cloud(pen, -0.55, 0.47, 0.75);
  cloud(pen, 0.05, 0.3, 0.5);
  // The open sea out to the horizon.
  pen.solid(rect(0, -0.25, w, 0.5), '#3aa8c8', false);
  pen.solid(rect(0, -0.005, w, 0.01), '#2a88a8', false);
  // The beach: wet sand low down, dry and golden up the slope.
  const sand = new Path2D();
  sand.moveTo(-w / 2, ground(-w / 2));
  sand.lineTo(w / 2, ground(w / 2));
  sand.lineTo(w / 2, -h / 2);
  sand.lineTo(-w / 2, -h / 2);
  sand.closePath();
  pen.solid(sand, '#f6d898');
  const wet = new Path2D();
  wet.moveTo(-w / 2, ground(-w / 2));
  wet.lineTo(0.18, ground(0.18));
  wet.quadraticCurveTo(0.05, -0.45, 0.1, -h / 2);
  wet.lineTo(-w / 2, -h / 2);
  wet.closePath();
  pen.solid(wet, '#e2b878', false);
  // Little ripples and pebbles.
  for (const [x, dy] of [
    [-0.4, -0.08],
    [0.0, -0.14],
    [0.35, -0.1],
    [0.7, -0.16],
  ] as const) {
    const p = new Path2D();
    p.moveTo(x - 0.06, ground(x) + dy);
    p.quadraticCurveTo(x, ground(x) + dy + 0.02, x + 0.06, ground(x) + dy);
    pen.line(p, 1.2);
  }
  pen.solid(circle(0.25, ground(0.25) - 0.2, 0.018), '#a8c8cc');
  pen.solid(circle(-0.1, ground(-0.1) - 0.24, 0.014), '#e8b890');
  // The goal: a tuft of the first little plants on the dry sand.
  for (const [dx, tall] of [
    [-0.04, 0.16],
    [0, 0.22],
    [0.045, 0.18],
    [0.08, 0.13],
  ] as const) {
    const gx = GOAL + 0.12 + dx;
    const stalk = new Path2D();
    stalk.moveTo(gx - 0.006, ground(gx));
    stalk.lineTo(gx - 0.006, ground(gx) + tall);
    stalk.lineTo(gx + 0.006, ground(gx) + tall);
    stalk.lineTo(gx + 0.006, ground(gx));
    stalk.closePath();
    pen.solid(stalk, '#7ac860');
    pen.solid(ellipse(gx, ground(gx) + tall + 0.012, 0.014, 0.02), '#e8a84a');
  }
}

/**
 * A puffy cloud: a heap of round puffs on a flat bottom, white, a pale lilac shade along
 * its base, and one clean outline round the whole heap (no seams between the puffs).
 */
function cloud(pen: DecalPen, x: number, y: number, s: number): void {
  const puffs: [number, number, number][] = [
    [-0.13, 0.0, 0.06],
    [-0.06, 0.04, 0.08],
    [0.04, 0.055, 0.09],
    [0.12, 0.02, 0.065],
    [0.18, -0.005, 0.045],
  ];
  const body = new Path2D();
  for (const [dx, dy, r] of puffs) body.addPath(circlePath(x + dx * s, y + dy * s, r * s));
  body.addPath(flatBottom(x + 0.02 * s, y - 0.02 * s, 0.2 * s, 0.035 * s));
  // Pencil the outline thick, then fill over it: the fill hides the inside half, and
  // every seam between the puffs, leaving one line round the outside.
  pen.line(body, 5);
  pen.solid(body, '#ffffff', false);
  pen.solid(ellipse(x + 0.02 * s, y - 0.025 * s, 0.17 * s, 0.022 * s), '#e4e4f6', false);
}

function circlePath(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  p.arc(x, y, r, 0, Math.PI * 2);
  return p;
}

function flatBottom(x: number, y: number, rx: number, ry: number): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  return p;
}
