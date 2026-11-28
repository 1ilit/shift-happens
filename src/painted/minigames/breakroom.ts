import { audio } from '../../audio/audio';
import { circle, type DecalPen } from '../../render/blob/blob-decals';
import { COUCH_FACE, COUCH_PORES, couchPaths } from '../../art/couch';
import type { CloseUpSpec } from '../close-up';
import { drawMeter, plate, rect, write } from './draw';

/** The break room's minigames: pumping the ATP brewer, and watering the sponge couch. */

const SIZE = [2.0, 1.36] as const;
const INK = '#241d2c';
const LINE = 3 / 360;

// ---- The ATP brewer ----

/** The pot under the spout (centre, width, height). */
const POT = { x: -0.28, y: -0.32, w: 0.46, h: 0.44 } as const;
/** The band on the pot you have to stop in (as a fraction of full). */
const FILL = [0.76, 0.92] as const;
/** The pump handle's travel (y of the grip, top and bottom). */
const PUMP = { x: 0.56, top: 0.36, bottom: -0.2 } as const;
/** How long a squirt takes to get down the pipe, then to drop into the pot. */
const PIPE_TIME = 0.9;
const DROP_TIME = 0.28;

interface Squirt {
  amount: number;
  t: number;
}

/**
 * Refilling the ATP brewer: Mito (inside you) makes it, you pump it. Push the handle all
 * the way down and back up for each squirt; each one takes a moment to come down the pipe,
 * and they're not all the same size, so stop before the line, not at it. Over the top and
 * it all slops out, and you start again with a fresh pot.
 */
export function brewerCloseUp(): { spec: CloseUpSpec; filled: () => boolean } {
  let level = 0;
  let grip: number = PUMP.top;
  let grabbed = false;
  /** Pushed all the way down, waiting to come back up before the next squirt. */
  let primed = true;
  let squirts: Squirt[] = [];
  let spill = 0;
  let still = 0;
  let filled = false;
  let spills = 0;
  let close: () => void = () => undefined;

  const pump = (): void => {
    squirts.push({ amount: 0.08 + Math.random() * 0.07, t: 0 });
    audio.play('squelch', { pitch: 1.2 + Math.random() * 0.3, volume: 0.6 });
  };

  const finish = (): void => {
    filled = true;
    grabbed = false;
    audio.play('solve');
    window.setTimeout(() => close(), 1100);
  };

  const spec: CloseUpSpec = {
    title: 'The ATP brewer',
    size: SIZE,
    drawing: drawBrewer,
    onOpen: (view) => (close = () => view.close()),
    animate: (ctx, dt, t) => {
      // Squirts travel down the pipe, then drop into the pot.
      for (const s of squirts) {
        s.t += dt;
        if (s.t >= PIPE_TIME + DROP_TIME && s.amount > 0) {
          level += s.amount;
          s.amount = 0;
          audio.play('plop', { pitch: 0.8 + level * 0.6, volume: 0.5 });
        }
      }
      squirts = squirts.filter((s) => s.amount > 0);
      if (level > 1 && spill <= 0) {
        spill = 1.6;
        spills++;
        squirts = [];
        audio.play('erupt', { volume: 0.6 });
      }
      if (spill > 0) {
        spill -= dt;
        if (spill <= 0) level = 0;
      }
      // Done once it's sat in the band, with nothing more on its way.
      const inBand = level >= FILL[0] && level <= FILL[1];
      still = inBand && squirts.length === 0 && spill <= 0 ? still + dt : 0;
      if (!filled && still > 0.7) finish();

      drawFeedPipe(ctx);
      drawPipe(ctx, squirts, t);
      drawGauge(ctx, spill > 0 ? 1.1 : level);
      drawPot(ctx, spill > 0 ? 1.06 : level, t, spill);
      drawPump(ctx, grip);
      plate(ctx, 0, -0.6, 1.5, 0.1);
      write(
        ctx,
        filled
          ? 'FULL. Mito is very smug about it.'
          : spill > 0
            ? spills > 1
              ? '(muffled) AGAIN?! fresh pot...'
              : '(muffled) OVER THE LINE. fresh pot...'
            : level > 0 || squirts.length > 0
              ? 'stop at the line: it takes a moment to come down'
              : 'pump the handle up and down, to the line',
        0,
        -0.603,
        0.05,
        spill > 0 ? '#c84c5a' : INK,
      );
    },
    drag: {
      canGrab: (x, y) =>
        !filled && Math.abs(x - PUMP.x) < 0.16 && Math.abs(y - grip) < 0.12 ? 'Pump' : null,
      down: (x, y) => {
        if (filled || spill > 0) return false;
        if (Math.abs(x - PUMP.x) > 0.16 || Math.abs(y - grip) > 0.14) return false;
        grabbed = true;
        return true;
      },
      move: (_x, y) => {
        if (!grabbed || filled) return;
        grip = Math.min(PUMP.top, Math.max(PUMP.bottom, y));
        if (primed && grip <= PUMP.bottom + 0.03 && spill <= 0) {
          primed = false;
          pump();
        }
        if (!primed && grip >= PUMP.top - 0.06) {
          primed = true;
          audio.play('click', { pitch: 1.4, volume: 0.4 });
        }
      },
      up: () => {
        grabbed = false;
        // It springs back up on its own.
        grip = PUMP.top;
        primed = true;
      },
    },
    items: [],
  };
  if (import.meta.env.DEV) {
    Object.assign(window, { __brew: { level: () => level, pump, busy: () => squirts.length } });
  }
  return { spec, filled: () => filled };
}

/** Brass, copper and glass: the brewer's palette (matching the leaf's plumbing). */
const BRASS = '#d9b25e';
const BRASS_LIGHT = '#ecd08a';
const COPPER = '#c98a5a';
const COPPER_DARK = '#a86c44';
/** Where the pipe from the pump runs into the machine, and the gauge on its front. */
const FEED_Y = 0.26;
const GAUGE = { x: -0.5, y: 0.5, r: 0.07 } as const;

/**
 * The brewer, pencilled: a copper espresso-ish machine with brass trim and rivets, a
 * glass window onto its pipe, a spout over the pot, and the pump's brass post.
 */
function drawBrewer(pen: DecalPen): void {
  pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#eadcc4', false);
  // Tiles along the wall behind the counter.
  for (let k = 0; k < 9; k++) pen.solid(rect(-0.88 + k * 0.22, -0.4, 0.2, 0.14), '#e2d2b6', false);
  // The counter: wood, with a lighter top edge.
  pen.solid(rect(0, -0.62, SIZE[0], 0.16), '#b88a62');
  pen.solid(rect(0, -0.545, SIZE[0], 0.025), '#cfa47a', false);
  // The machine: copper, on little brass feet.
  for (const fx of [-0.54, -0.02]) pen.solid(rect(fx, -0.07, 0.07, 0.05), BRASS);
  const body = new Path2D();
  body.roundRect(-0.62, -0.05, 0.68, 0.67, 0.09);
  pen.solid(body, COPPER);
  // A darker band round its middle, and rivets.
  pen.solid(rect(-0.28, 0.06, 0.68, 0.04), COPPER_DARK, false);
  for (const [rx, ry] of [
    [-0.57, 0.57],
    [0.01, 0.57],
    [-0.57, 0.0],
    [0.01, 0.0],
  ] as const)
    pen.solid(circle(rx, ry, 0.012), BRASS_LIGHT);
  // The name plate.
  const plaque = new Path2D();
  plaque.roundRect(-0.38, 0.46, 0.38, 0.09, 0.03);
  pen.solid(plaque, BRASS_LIGHT);
  pen.text('ATP BREWER', -0.19, 0.505, 0.05);
  // The pressure gauge's face (its needle moves).
  pen.solid(circle(GAUGE.x, GAUGE.y, GAUGE.r + 0.015), BRASS);
  pen.solid(circle(GAUGE.x, GAUGE.y, GAUGE.r), '#fbf7ec');
  // The window onto the pipe, rimmed in brass.
  const rim = new Path2D();
  rim.roundRect(-0.54, 0.13, 0.52, 0.26, 0.07);
  pen.solid(rim, BRASS);
  const window_ = new Path2D();
  window_.roundRect(-0.52, 0.15, 0.48, 0.22, 0.06);
  pen.solid(window_, '#f0f6f4');
  // The spout over the pot: a brass nozzle.
  const spout = new Path2D();
  spout.moveTo(-0.34, -0.05);
  spout.lineTo(-0.22, -0.05);
  spout.lineTo(-0.25, -0.12);
  spout.lineTo(-0.31, -0.12);
  spout.closePath();
  pen.solid(spout, BRASS);
  // The note.
  pen.at(
    -0.82,
    0.24,
    () => {
      pen.solid(rect(0, 0, 0.28, 0.24), '#f5e27a');
      pen.text('OUT AGAIN.', 0, 0.05, 0.04);
      pen.text('ask Energy', 0, -0.04, 0.04);
    },
    0.08,
  );
  // The pump's post: brass, on a round copper base.
  pen.solid(ellipseOf(PUMP.x, PUMP.bottom - 0.2, 0.12, 0.035), COPPER_DARK);
  pen.solid(rect(PUMP.x, (PUMP.top + PUMP.bottom) / 2 - 0.1, 0.05, PUMP.top - PUMP.bottom + 0.2), BRASS);
  // The brass plaque.
  const tag = new Path2D();
  tag.roundRect(0.7, -0.46, 0.26, 0.18, 0.03);
  pen.solid(tag, BRASS_LIGHT);
  pen.text('ENERGY', 0.83, -0.335, 0.04);
  pen.text('DEPT.', 0.83, -0.41, 0.04);
}

function ellipseOf(x: number, y: number, rx: number, ry: number): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  return p;
}

/** The brass pipe from the pump into the machine, like the leaf's plumbing. */
function drawFeedPipe(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.lineCap = 'butt';
  for (const [width, color] of [
    [0.062, INK],
    [0.048, BRASS],
    [0.026, '#9c7838'],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(PUMP.x, FEED_Y);
    ctx.lineTo(0.06, FEED_Y);
    ctx.stroke();
  }
  // Couplings at each end, and one in the middle.
  for (const cx of [0.08, 0.3, PUMP.x - 0.04]) {
    ctx.fillStyle = BRASS_LIGHT;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.005;
    ctx.beginPath();
    ctx.roundRect(cx - 0.011, FEED_Y - 0.04, 0.022, 0.08, 0.006);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** The pressure gauge: its needle swings up as the pot fills. */
function drawGauge(ctx: CanvasRenderingContext2D, level: number): void {
  const { x, y, r } = GAUGE;
  ctx.save();
  // Ticks, and a green band where the fill line is.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.004;
  const at = (k: number): number => Math.PI * (1.2 - k * 1.4);
  ctx.strokeStyle = 'rgba(90, 163, 70, 0.8)';
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.72, at(FILL[1]), at(FILL[0]));
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.004;
  for (let k = 0; k <= 4; k++) {
    const a = at(k / 4);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82);
    ctx.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
    ctx.stroke();
  }
  const a = at(Math.min(1.1, level));
  ctx.strokeStyle = '#c84c5a';
  ctx.lineWidth = 0.007;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, 0.01, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Squirts of ATP sliding along the pipe window, then dropping from the spout. */
function drawPipe(ctx: CanvasRenderingContext2D, squirts: readonly Squirt[], t: number): void {
  for (const s of squirts) {
    ctx.save();
    ctx.fillStyle = '#f2c84a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = LINE;
    const r = 0.03 + s.amount * 0.25;
    let x: number;
    let y: number;
    if (s.t < PIPE_TIME) {
      // Right to left along the window.
      const k = s.t / PIPE_TIME;
      x = -0.08 - k * 0.38;
      y = 0.26 + Math.sin(t * 9 + s.amount * 40) * 0.015;
    } else {
      const k = (s.t - PIPE_TIME) / DROP_TIME;
      x = POT.x;
      y = -0.1 - k * k * 0.3;
    }
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 250, 220, 0.9)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.35, y + r * 0.3, r * 0.3, r * 0.2, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** The glass pot, filling with fizzy gold ATP, the fill line marked on it. */
function drawPot(ctx: CanvasRenderingContext2D, level: number, t: number, spill: number): void {
  const { x, y, w, h } = POT;
  const left = x - w / 2;
  const bottom = y - h / 2;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, bottom, w, h, [0.02, 0.02, 0.08, 0.08]);
  ctx.fillStyle = 'rgba(244, 248, 250, 0.75)';
  ctx.fill();
  ctx.save();
  ctx.clip();
  const top = bottom + h * Math.min(level, 1.06);
  ctx.fillStyle = '#f2c84a';
  ctx.beginPath();
  ctx.moveTo(left, bottom);
  for (let k = 0; k <= 12; k++) {
    const px = left + (w * k) / 12;
    ctx.lineTo(px, top + Math.sin(t * 4 + k) * 0.008);
  }
  ctx.lineTo(left + w, bottom);
  ctx.fill();
  // Fizz.
  ctx.fillStyle = 'rgba(255, 250, 220, 0.9)';
  for (let k = 0; k < 6; k++) {
    const fy = bottom + ((t * 0.3 + k * 0.17) % 1) * (top - bottom);
    ctx.beginPath();
    ctx.arc(left + w * (0.15 + ((k * 0.37) % 0.7)), fy, 0.012, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // The fill band.
  const b0 = bottom + h * FILL[0];
  const b1 = bottom + h * FILL[1];
  ctx.fillStyle = 'rgba(90, 163, 70, 0.22)';
  ctx.fillRect(left, b0, w, b1 - b0);
  ctx.strokeStyle = '#5aa346';
  ctx.lineWidth = LINE;
  ctx.setLineDash([0.025, 0.018]);
  for (const by of [b0, b1]) {
    ctx.beginPath();
    ctx.moveTo(left, by);
    ctx.lineTo(left + w, by);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // A shine down the glass.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 0.012;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(left + 0.035, bottom + h - 0.06);
  ctx.lineTo(left + 0.035, bottom + 0.08);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = LINE;
  ctx.beginPath();
  ctx.roundRect(left, bottom, w, h, [0.02, 0.02, 0.08, 0.08]);
  ctx.stroke();
  // Level marks up the right side.
  ctx.lineWidth = 0.004;
  for (let k = 1; k < 5; k++) {
    const my = bottom + (h * k) / 5;
    ctx.beginPath();
    ctx.moveTo(left + w - 0.04, my);
    ctx.lineTo(left + w - 0.014, my);
    ctx.stroke();
  }
  // The handle: a brass loop.
  ctx.lineWidth = 0.03;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.ellipse(left - 0.02, y, 0.07, 0.12, 0, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.lineWidth = 0.018;
  ctx.strokeStyle = BRASS;
  ctx.stroke();
  // Brass bands, top and bottom.
  ctx.fillStyle = BRASS;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.006;
  for (const by of [bottom + h, bottom + 0.012]) {
    ctx.beginPath();
    ctx.roundRect(left - 0.012, by - 0.016, w + 0.024, 0.032, 0.01);
    ctx.fill();
    ctx.stroke();
  }
  // Overflow: gold slopping down the sides and puddling on the counter.
  if (spill > 0) {
    ctx.fillStyle = '#f2c84a';
    const k = Math.min(1, (1.6 - spill) * 2);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(
        x + (side * w) / 2,
        bottom + h * (1 - k * 0.5),
        0.03,
        h * k * 0.5,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(x, bottom - 0.02, w * (0.6 + k * 0.4), 0.04, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  write(ctx, 'FILL', left + w + 0.07, (b0 + b1) / 2, 0.045, '#3f7a32');
  write(ctx, 'ATP', x, bottom + 0.09, 0.06, level > 0.3 ? '#8a5a10' : '#b0a070');
}

/** The pump handle: a wooden T-bar on a brass collar, wherever it's been pushed to. */
function drawPump(ctx: CanvasRenderingContext2D, grip: number): void {
  ctx.save();
  ctx.lineWidth = LINE;
  ctx.strokeStyle = INK;
  // The collar round the post.
  ctx.fillStyle = BRASS_LIGHT;
  ctx.beginPath();
  ctx.roundRect(PUMP.x - 0.045, grip - 0.09, 0.09, 0.07, 0.015);
  ctx.fill();
  ctx.stroke();
  // The bar.
  const wood = ctx.createLinearGradient(0, grip + 0.05, 0, grip - 0.05);
  wood.addColorStop(0, '#c08a5c');
  wood.addColorStop(1, '#8e5e3a');
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.roundRect(PUMP.x - 0.17, grip - 0.045, 0.34, 0.09, 0.045);
  ctx.fill();
  ctx.stroke();
  // Brass caps on its ends, and a glint.
  ctx.fillStyle = BRASS;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(PUMP.x + side * 0.15, grip, 0.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 0.008;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(PUMP.x - 0.1, grip + 0.022);
  ctx.lineTo(PUMP.x + 0.1, grip + 0.022);
  ctx.stroke();
  ctx.restore();
}

// ---- Watering the sponge couch: a rhythm game ----

const BPM = 120;
/** Seconds per beat. */
const BEAT = 60 / BPM;
/** Timing windows, in seconds either side of the beat. */
const PERFECT = 0.06;
const GOOD = 0.12;
/** Twinkle Twinkle Little Star, a phrase at a time (semitones above C; the last is held). */
const TUNE: readonly (readonly number[])[] = [
  [0, 0, 7, 7, 9, 9, 7],
  [5, 5, 4, 4, 2, 2, 0],
  [7, 7, 5, 5, 4, 4, 2],
  [7, 7, 5, 5, 4, 4, 2],
  [0, 0, 7, 7, 9, 9, 7],
  [5, 5, 4, 4, 2, 2, 0],
];
/** The chords under it, one every two beats (C, F or G, as roots in semitones). */
// prettier-ignore
const CHORDS: readonly number[] = [
  0, 0, -7, 0,  -7, 0, -5, 0,
  0, -7, 0, -5,  0, -7, 0, -5,
  0, 0, -7, 0,  -7, 0, -5, 0,
];

/**
 * The drops: the tune, getting harder as it goes. First plain (with a pickup into each
 * phrase), then with syncopated doubles, then doubled all through, every phrase ending
 * with a little run into the next.
 */
function chart(): (readonly [number, number])[] {
  const out: [number, number][] = [];
  TUNE.forEach((phrase, p) => {
    const at = p * 8;
    const level = Math.floor(p / 2);
    phrase.forEach((note, i) => {
      out.push([at + i, note]);
      const double = i < 6 && (level === 2 || (level === 1 && i % 2 === 1));
      if (double) out.push([at + i + 0.5, note]);
    });
    const next = TUNE[p + 1]?.[0];
    if (next === undefined) return;
    if (level >= 1) out.push([at + 7, phrase[6] ?? 0]);
    out.push([at + 7.5, next]);
  });
  return out;
}
const CHART = chart();
/** Gulps it takes to water her (out of the whole song). */
const NEED = Math.ceil(CHART.length * 0.8);
/** The song's over (in beats). */
const END = 48;
/** Beats a drop takes to fall from the cup to her mouth. */
const FALL = 2;

/** The couch in the close-up: centre, floor, half-width and height. */
const COUCH = { x: -0.2, floor: -0.48, w: 0.5, h: 0.5 } as const;
const MOUTH: readonly [number, number] = [COUCH.x, COUCH.floor + COUCH_FACE.mouth * COUCH.h];
const CUP: readonly [number, number] = [COUCH.x + 0.08, 0.5];

interface Drop {
  beat: number;
  note: number;
  judged: 'hit' | 'miss' | null;
}

interface Popup {
  text: string;
  color: string;
  t: number;
}

/**
 * Watering the couch, a rhythm game: the couch is a sponge, and sponges drink in rhythm,
 * pumping water in through their pores with every beat of their little flagella. She
 * hums a groove; drops fall from the cup, and you click (or press space) as each one
 * reaches her mouth. Gulp enough of the song and she's watered; otherwise, from the top.
 */
export function spongeCloseUp(): { spec: CloseUpSpec; watered: () => boolean } {
  let drops: Drop[] = [];
  /** Song position, in beats (negative during the count-in). */
  let s = 0;
  let lastHalf = 0;
  let hits = 0;
  let combo = 0;
  let result: 'win' | 'again' | null = null;
  let resultAt = 0;
  let gulp = 0;
  let splash = 0;
  let popups: Popup[] = [];
  let watered = false;
  let track = audio.current;
  let close: () => void = () => undefined;

  const start = (): void => {
    drops = CHART.map(([beat, note]) => ({ beat, note, judged: null }));
    s = -4;
    lastHalf = -9;
    hits = 0;
    combo = 0;
    result = null;
    popups = [];
  };
  start();

  const popup = (text: string, color = INK): void => {
    popups = [{ text, color, t: 0 }];
  };

  const miss = (d: Drop, text: string): void => {
    d.judged = 'miss';
    combo = 0;
    splash = 0.4;
    audio.play('plop', { pitch: 0.7, volume: 0.6 });
    popup(text, '#c84c5a');
  };

  const press = (): void => {
    if (result || s < -0.5) return;
    let best: Drop | null = null;
    let off = Infinity;
    for (const d of drops) {
      if (d.judged) continue;
      const o = (s - d.beat) * BEAT;
      if (Math.abs(o) < Math.abs(off)) {
        best = d;
        off = o;
      }
    }
    if (!best) return;
    if (Math.abs(off) <= GOOD) {
      best.judged = 'hit';
      hits++;
      combo++;
      gulp = 0.3;
      audio.play('gulp', { pitch: 2 ** (best.note / 12) });
      popup(Math.abs(off) <= PERFECT ? 'perfect!' : 'nice', '#3d8a5a');
    } else if (off < 0 && -off < 0.4) {
      // Mashing: pressing just before a drop spills it.
      miss(best, 'too soon!');
    }
  };

  /** The band, every eighth note: count-in, then drums, bass and off-beat keys. */
  const onHalf = (h: number): void => {
    if (result === 'win') return;
    if (h < 0) {
      if (h % 2 === 0) audio.play('click', { pitch: h === -2 ? 1.5 : 1.1, volume: 3 });
      return;
    }
    const semi = (n: number): number => 2 ** (n / 12);
    if (h === END * 2) {
      // The last chord.
      audio.play('thump');
      audio.play('bass', { pitch: semi(0) });
      for (const n of [0, 4, 7, 12]) audio.play('keys', { pitch: semi(n), volume: 1.6 });
      return;
    }
    if (h > END * 2) return;
    const bar = Math.floor(h / 8);
    const e = h % 8;
    const root = CHORDS[Math.floor(h / 4)] ?? 0;
    const late = bar >= 8;
    // Drums, with a fill at the end of every phrase.
    if (e === 0 || e === 4 || (late && e === 3)) {
      audio.play('thump', { pitch: e === 0 ? 1 : 0.9 });
    }
    const fill = bar % 2 === 1 && e >= 5;
    if (bar >= 1 && (e === 2 || e === 6 || fill)) {
      audio.play('snare', { pitch: fill ? 1 + (e - 5) * 0.12 : 1 });
    }
    if (bar >= 1 || e % 2 === 0) audio.play('hat', { volume: e % 2 ? 1 : 0.6 });
    // Bass: root, then fifth (and a bounce on the off-beat later on).
    const q = h % 4;
    if (q === 0) audio.play('bass', { pitch: semi(root) });
    else if (q === 2 && bar >= 1) audio.play('bass', { pitch: semi(root + 7) });
    else if (q === 3 && bar >= 4) audio.play('bass', { pitch: semi(root + 12), volume: 0.7 });
    // Keys, on the off-beats.
    if (bar >= 2 && e % 2 === 1) {
      for (const n of [0, 4, 7]) audio.play('keys', { pitch: semi(root + 12 + n) });
    }
  };

  const spec: CloseUpSpec = {
    title: 'The couch',
    size: SIZE,
    drawing: drawLounge,
    onOpen: (view) => {
      close = () => view.close();
      // Her groove instead of the room's music, for now.
      track = audio.current;
      audio.music(null);
    },
    onClose: () => audio.music(track),
    key: (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault();
        press();
      }
    },
    animate: (ctx, dt) => {
      s += dt / BEAT;
      const half = Math.floor(s * 2);
      if (half !== lastHalf) {
        lastHalf = half;
        onHalf(half);
      }
      for (const d of drops) {
        if (!d.judged && (s - d.beat) * BEAT > GOOD) miss(d, 'splash!');
      }
      if (!result && s > END) {
        resultAt = s;
        if (hits >= NEED) {
          result = 'win';
          watered = true;
          audio.play('solve');
          window.setTimeout(() => close(), 1600);
        } else {
          result = 'again';
          audio.play('bonk', { volume: 0.6 });
        }
      }
      if (result === 'again' && s > resultAt + 4) start();
      gulp = Math.max(0, gulp - dt);
      splash = Math.max(0, splash - dt);
      for (const p of popups) p.t += dt;
      popups = popups.filter((p) => p.t < 0.7);

      const beatPulse = s >= 0 && !result ? Math.exp(-(s - Math.floor(s)) * 6) : 0;
      const next = drops.find((d) => !d.judged);
      const ahead = next ? next.beat - s : Infinity;
      drawCouch(ctx, {
        pulse: beatPulse,
        full: Math.min(1, hits / NEED),
        open: ahead < 0.6 ? 1 - ahead / 0.6 : 0,
        gulp: gulp / 0.3,
        splash: splash > 0,
        watered,
      });
      drawTarget(ctx, beatPulse);
      drawPouringCup(ctx);
      for (const d of drops) {
        if (d.judged || d.beat - s > FALL) continue;
        const k = 1 - (d.beat - s) / FALL;
        drawDrop(
          ctx,
          CUP[0] - 0.08 + (MOUTH[0] - CUP[0] + 0.08) * k,
          CUP[1] - 0.06 + (MOUTH[1] - CUP[1] + 0.06) * k,
        );
      }
      if (splash > 0) drawSplash(ctx, 1 - splash / 0.4);
      for (const p of popups)
        write(ctx, p.text, MOUTH[0] + 0.3, MOUTH[1] + 0.05 + p.t * 0.15, 0.06, p.color);
      if (combo >= 3 && !result)
        write(ctx, `${combo} in a row!`, MOUTH[0] + 0.3, MOUTH[1] - 0.12, 0.05, '#4a3a48');
      if (s < 0) write(ctx, `${Math.floor(s) + 5}`, CUP[0] + 0.3, 0.32, 0.14, '#6a5a68');
      // How watered she is, top left (like Gary's drip).
      drawMeter(ctx, hits, NEED);
      // What to do (or how it went), on a plate along the bottom.
      plate(ctx, 0, -0.6, 1.36, 0.1);
      write(
        ctx,
        result === 'win'
          ? 'Ahhh. 2% bigger. 100% happier.'
          : result === 'again'
            ? `Not enough! She's still thirsty. From the top!`
            : 'click (or space) as each drop reaches her mouth',
        0,
        -0.6,
        0.05,
        result === 'again' ? '#c84c5a' : INK,
      );
    },
    drag: {
      canGrab: () => (watered ? null : 'Gulp!'),
      down: () => {
        press();
        return false;
      },
      move: () => undefined,
      up: () => undefined,
    },
    items: [],
  };
  if (import.meta.env.DEV) {
    Object.assign(window, {
      __sponge: {
        press,
        song: () => s,
        hits: () => hits,
        next: () => drops.find((d) => !d.judged)?.beat ?? null,
        beat: BEAT,
      },
    });
  }
  return { spec, watered: () => watered };
}

/** The break room wall behind the couch. */
function drawLounge(pen: DecalPen): void {
  pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#d9c8b4', false);
  pen.solid(rect(0, -0.6, SIZE[0], 0.16), '#b89a80');
  pen.at(
    0.7,
    0.4,
    () => {
      pen.solid(rect(0, 0, 0.36, 0.26), '#f4ead2');
      pen.text('HYDRATE', 0, 0.05, 0.05);
      pen.text('or evaporate', 0, -0.05, 0.035);
    },
    -0.05,
  );
}

interface CouchMood {
  /** 1 right on the beat, fading after (she bops). */
  pulse: number;
  /** How watered (0 to 1). */
  full: number;
  /** How wide her mouth's open, waiting for the next drop (0 to 1). */
  open: number;
  /** Just gulped (1 fading to 0). */
  gulp: number;
  splash: boolean;
  watered: boolean;
}

/** The sponge couch, bopping to her own beat, with a blushy little face. */
function drawCouch(ctx: CanvasRenderingContext2D, m: CouchMood): void {
  const swell = 1 + m.full * 0.06;
  const sx = swell * (1 + 0.025 * m.pulse);
  const sy = swell * (1 - 0.035 * m.pulse);
  const map = (u: number, v: number): readonly [number, number] => [
    COUCH.x + u * COUCH.w * sx,
    COUCH.floor + v * COUCH.h * sy,
  ];
  const c = couchPaths(map);
  ctx.save();
  ctx.lineWidth = LINE;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  const shade = (dry: string, wet: string): string => mixHex(dry, wet, m.full);
  const paint = (p: Path2D, fill: string): void => {
    ctx.fillStyle = fill;
    ctx.fill(p);
    ctx.stroke(p);
  };
  for (const f of c.feet) paint(f, '#8a6a3c');
  paint(c.back, shade('#d8b450', '#f0cc5c'));
  paint(c.front, shade('#c8a444', '#e2bc50'));
  paint(c.cushion, shade('#e2c260', '#f8dc78'));
  for (const a of c.arms) paint(a, shade('#dcbc58', '#f4d470'));
  // Pores: they open wide on the beat (that's the sponge pumping).
  ctx.fillStyle = '#7a5c1c';
  const pore = 1 + m.pulse * 0.5;
  for (const [u, v, r] of COUCH_PORES) {
    const [px, py] = map(u, v);
    ctx.beginPath();
    ctx.ellipse(px, py, 0.017 * r * pore, 0.013 * r * pore, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Her face: round eyes, squeezed shut >u< as she drinks.
  const F = COUCH_FACE;
  ctx.fillStyle = 'rgba(240, 120, 140, 0.55)';
  for (const side of [-1, 1]) {
    const [bx, by] = map(side * F.blush[0], F.blush[1]);
    ctx.beginPath();
    ctx.ellipse(bx, by, 0.045 + m.gulp * 0.01, 0.024, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineCap = 'round';
  ctx.lineWidth = LINE * 1.4;
  for (const side of [-1, 1]) {
    const [ex, ey] = map(side * F.eyeGap * 0.5, F.eyes);
    ctx.beginPath();
    if (m.gulp <= 0 && !m.watered) {
      ctx.fillStyle = INK;
      ctx.ellipse(ex, ey, 0.022, 0.022, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.ellipse(ex + 0.007, ey + 0.007, 0.007, 0.007, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // > on the left, < on the right.
      const k = 1 + m.gulp * 0.2;
      ctx.moveTo(ex + side * 0.022 * k, ey + 0.02 * k);
      ctx.lineTo(ex - side * 0.016 * k, ey);
      ctx.lineTo(ex + side * 0.022 * k, ey - 0.02 * k);
      ctx.stroke();
    }
  }
  const [mx, my] = map(0, F.mouth);
  ctx.beginPath();
  if (m.open > 0 && !m.watered) {
    // Mouth open, waiting for the drop: "aaa".
    ctx.lineWidth = LINE;
    ctx.fillStyle = '#7a3040';
    ctx.ellipse(mx, my, 0.02 + m.open * 0.014, 0.012 + m.open * 0.024, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (m.gulp > 0) {
    // Cheeks full: a little "w".
    ctx.moveTo(mx - 0.03, my + 0.008);
    ctx.quadraticCurveTo(mx - 0.015, my - 0.024, mx, my + 0.002);
    ctx.quadraticCurveTo(mx + 0.015, my - 0.024, mx + 0.03, my + 0.008);
    ctx.stroke();
  } else {
    // A deep little u.
    const w = 0.022 + m.full * 0.006;
    ctx.moveTo(mx - w, my + 0.014);
    ctx.bezierCurveTo(mx - w, my - 0.03, mx + w, my - 0.03, mx + w, my + 0.014);
    ctx.stroke();
  }
  ctx.restore();
}

/** A dashed ring round her mouth, thumping on the beat: land the drops in it. */
function drawTarget(ctx: CanvasRenderingContext2D, pulse: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(60, 120, 170, 0.55)';
  ctx.lineWidth = LINE;
  ctx.setLineDash([0.015, 0.012]);
  ctx.beginPath();
  ctx.arc(MOUTH[0], MOUTH[1], 0.05 + pulse * 0.01, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** The cup, tipped over her, dripping. */
function drawPouringCup(ctx: CanvasRenderingContext2D): void {
  const [x, y] = CUP;
  ctx.save();
  ctx.lineWidth = LINE;
  ctx.strokeStyle = INK;
  ctx.translate(x, y);
  ctx.rotate(0.9);
  ctx.fillStyle = '#f3eee2';
  ctx.beginPath();
  ctx.moveTo(-0.07, 0.09);
  ctx.lineTo(0.07, 0.09);
  ctx.lineTo(0.05, -0.09);
  ctx.lineTo(-0.05, -0.09);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8ccbe6';
  ctx.beginPath();
  ctx.ellipse(0, 0.07, 0.062, 0.016, 0, 0, Math.PI * 2);
  ctx.fill();
  write(ctx, 'OCEAN', 0, -0.01, 0.03);
  ctx.restore();
}

function drawDrop(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  const r = 0.026;
  ctx.save();
  ctx.lineWidth = LINE;
  ctx.strokeStyle = INK;
  ctx.fillStyle = 'rgba(140, 203, 230, 0.85)';
  // A whole teardrop: point up, round at the bottom.
  ctx.beginPath();
  ctx.moveTo(x, y + r * 2.1);
  ctx.bezierCurveTo(x + r * 0.4, y + r * 1.2, x + r, y + r * 0.6, x + r, y);
  ctx.bezierCurveTo(x + r, y - r * 1.35, x - r, y - r * 1.35, x - r, y);
  ctx.bezierCurveTo(x - r, y + r * 0.6, x - r * 0.4, y + r * 1.2, x, y + r * 2.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // A round, see-through shine.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y + r * 0.1, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(x + r * 0.35, y - r * 0.45, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** A missed drop, splashing off her face. */
function drawSplash(ctx: CanvasRenderingContext2D, k: number): void {
  ctx.save();
  ctx.lineWidth = LINE;
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#8ccbe6';
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.15 + i * 0.175);
    ctx.beginPath();
    ctx.arc(
      MOUTH[0] + Math.cos(a) * k * 0.16,
      MOUTH[1] + Math.sin(a) * k * 0.1 - k * k * 0.08,
      0.014,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

/** Between two #rrggbb colours. */
function mixHex(a: string, b: string, k: number): string {
  const ch = (s: string, i: number): number => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * k));
  return `rgb(${out.join(',')})`;
}
