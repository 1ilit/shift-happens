import { audio } from '../../audio/audio';
import { circle, decalCanvas, ellipse, type DecalPen } from '../../render/blob/blob-decals';
import type { CloseUpSpec } from '../close-up';
import { plate, rect, write } from './draw';

/**
 * The wrack line: catch your time-off request in the surf. Waves wash in, leave things
 * on the wet sand, and the backwash drags them out again. Somewhere in all the lost mail
 * are the three pages of your request. Tap them before the sea takes them back. One verb:
 * tap. Tapping anything else just gets a look at someone else's lost mail.
 */

const SIZE = [2.0, 1.36] as const;
const INK = '#241d2c';
/** Where the water sits between waves, and the furthest a wave can reach. */
const REST = -0.42;
const REACH: readonly [number, number] = [-0.02, 0.24];
const PAGES = 3;
/** Sprite area (model units) and its resolution. */
const BOX = 0.34;
const SPRITE_PX = 640;

type Kind = 'page' | 'memo' | 'envelope' | 'card' | 'shell';

interface Thing {
  kind: Kind;
  /** Page number (pages), or what's written on it. */
  page: number;
  text: string;
  x: number;
  /** Where it ends up on the sand, and where it is now. */
  toY: number;
  y: number;
  spin: number;
  /** Which wave brought it in. */
  wave: number;
  state: 'riding' | 'resting' | 'swept' | 'taken';
  /** Seconds in its current state. */
  t: number;
  /** A little hop when you poke something that isn't yours. */
  hop: number;
  fromX: number;
  fromY: number;
}

interface Pop {
  text: string;
  x: number;
  y: number;
  age: number;
}

/** Other people's lost mail, and what it says. */
const MEMOS = [
  're: the oxygen thing',
  'Fwd: Fwd: Fwd: legs?',
  'Out of office until the Cambrian',
  'Reply all: who took my lunch',
  'Minutes of the 9am (all of them)',
  'Re: re: re: synergy',
];
const ENVELOPES = [
  'To: whoever is on top',
  'PERSONAL (slightly eaten)',
  'Urgent! (2.1 bn yrs ago)',
];
const CARDS = ['Happy 3 billionth, Founder!', 'Sorry you are leaving (the sea)'];
const SHELLS = [
  'A shell. Not mail. Just shy.',
  "A shell. Someone's old office.",
  'A shell. No comment.',
];

const sprites = new Map<string, HTMLCanvasElement>();
function sprite(kind: Kind, page: number): HTMLCanvasElement {
  const key = `${kind}${kind === 'page' || kind === 'shell' ? page : ''}`;
  let c = sprites.get(key);
  if (!c) {
    c = decalCanvas(BOX, (pen) => drawThing(pen, kind, page), 'shapes', SPRITE_PX);
    sprites.set(key, c);
  }
  return c;
}

export function wrackCloseUp(): { spec: CloseUpSpec; done: () => boolean } {
  let things: Thing[] = [];
  let pops: Pop[] = [];
  let got = 0;
  let won = false;
  let close: () => void = () => undefined;
  // The waves: wait, rush up, hold, wash back.
  let phase: 'wait' | 'up' | 'hold' | 'down' = 'wait';
  let phaseT = 0.6;
  // How long this wave's rush and backwash take (they get quicker with every page).
  let upFor = 0.6;
  let downFor = 0.9;
  /** Seconds left fumbling after grabbing the wrong thing (taps miss meanwhile). */
  let fumble = 0;
  const pace = (): number => 1.45 + got * 0.22;
  let reach = REACH[0];
  let edge = REST;
  let wave = 0;
  let sincePage = 0;
  let nextPage = 1;

  const pop = (text: string, x: number, y: number): void => {
    pops.push({ text, x, y, age: 0 });
  };

  const bring = (): void => {
    wave++;
    reach = REACH[0] + Math.random() * (REACH[1] - REACH[0]);
    let n = 3 + Math.floor(Math.random() * 2);
    // A page every other wave or so, until you've got them all.
    let withPage = got < PAGES && (sincePage >= 2 || Math.random() < 0.25);
    // Spots along the beach, skipping any where something's still lying (no pile-ups).
    const taken = things.filter((th) => th.state === 'resting').map((th) => th.x);
    const slots = [-0.7, -0.35, 0, 0.35, 0.7]
      .filter((sx) => taken.every((tx) => Math.abs(tx - sx) > 0.22))
      .sort(() => Math.random() - 0.5);
    n = Math.min(n, slots.length);
    withPage &&= n > 0;
    sincePage = withPage ? 0 : sincePage + 1;
    for (let k = 0; k < n; k++) {
      const kind: Kind =
        withPage && k === 0
          ? 'page'
          : ((['memo', 'memo', 'envelope', 'card'] as const)[Math.floor(Math.random() * 4)] ??
            'memo');
      const list =
        kind === 'memo'
          ? MEMOS
          : kind === 'envelope'
            ? ENVELOPES
            : kind === 'card'
              ? CARDS
              : SHELLS;
      const x = (slots[k] ?? 0) + (Math.random() - 0.5) * 0.08;
      things.push({
        kind,
        page: kind === 'page' ? nextPage : 0,
        text: list[Math.floor(Math.random() * list.length)] ?? '',
        x,
        toY: REST + 0.12 + Math.random() * (reach - REST - 0.2),
        y: REST - 0.1,
        spin: (Math.random() - 0.5) * 0.6,
        wave,
        state: 'riding',
        t: 0,
        hop: 0,
        fromX: x,
        fromY: 0,
      });
    }
    // And a few little shells, scattered anywhere (they're small; they fit in between).
    const extra = 1 + Math.floor(Math.random() * 3);
    for (let k = 0; k < extra; k++) {
      const x = -0.9 + Math.random() * 1.8;
      things.push({
        kind: 'shell',
        page: Math.floor(Math.random() * SHELL_COLORS.length * 4),
        text: SHELLS[Math.floor(Math.random() * SHELLS.length)] ?? '',
        x,
        toY: REST + 0.08 + Math.random() * (reach - REST - 0.12),
        y: REST - 0.1,
        spin: (Math.random() - 0.5) * 1.4,
        wave,
        state: 'riding',
        t: 0,
        hop: 0,
        fromX: x,
        fromY: 0,
      });
    }
  };

  const tap = (x: number, y: number): void => {
    if (won) return;
    if (fumble > 0) {
      // Still juggling the last thing you grabbed.
      audio.play('plop', { pitch: 0.8, volume: 0.3 });
      return;
    }
    let best: Thing | null = null;
    let bestD = 0.13;
    for (const th of things) {
      if (th.state !== 'riding' && th.state !== 'resting') continue;
      // A page right under your finger wins over a shell lying next to it.
      const d = Math.hypot(x - th.x, y - th.y) * (th.kind === 'page' ? 0.8 : 1);
      if (d < bestD) {
        best = th;
        bestD = d;
      }
    }
    if (!best) {
      audio.play('plop', { pitch: 1.6, volume: 0.25 });
      return;
    }
    if (best.kind !== 'page') {
      best.hop = 0.35;
      // Not yours: you fumble it for a moment, and the sea doesn't wait.
      fumble = 0.6;
      audio.play('boing', { pitch: 1.4 + Math.random() * 0.3, volume: 0.4 });
      pop(best.text, best.x, best.y + 0.12);
      return;
    }
    // Yours! Off to the pile.
    best.state = 'taken';
    best.t = 0;
    best.fromX = best.x;
    best.fromY = best.y;
    got++;
    nextPage = got + 1;
    // Any other copy of this page still out there is someone else's problem now.
    for (const th of things)
      if (th.kind === 'page' && th !== best && th.state !== 'taken') th.page = nextPage;
    audio.play('paper', { pitch: 1 + got * 0.1 });
    audio.play('pickup', { volume: 0.5 });
    pop(got < PAGES ? `page ${got}!` : 'all three!', best.x, best.y + 0.12);
    if (got >= PAGES) {
      won = true;
      audio.play('solve');
      window.setTimeout(() => close(), 2400);
    }
  };

  const step = (dt: number): void => {
    phaseT -= dt;
    fumble = Math.max(0, fumble - dt);
    if (phaseT <= 0) {
      if (phase === 'wait') {
        phase = 'up';
        upFor = 0.9 / pace();
        downFor = 1.3 / pace();
        phaseT = upFor;
        bring();
        audio.play('slurp', { pitch: 0.5 + Math.random() * 0.15, volume: 0.35 });
      } else if (phase === 'up') {
        phase = 'hold';
        phaseT = 0.45 / pace();
      } else if (phase === 'hold') {
        phase = 'down';
        phaseT = downFor;
        // The backwash takes whatever's been lying there since the wave before.
        for (const th of things)
          if (th.state === 'resting' && th.wave < wave) {
            th.state = 'swept';
            th.t = 0;
            th.fromY = th.y;
            if (th.kind === 'page') pop('nooo...', th.x, th.y + 0.12);
          }
      } else {
        phase = 'wait';
        phaseT = won ? 99 : (0.8 + Math.random() * 0.6) / pace();
      }
    }
    const f =
      phase === 'up'
        ? 1 - phaseT / upFor
        : phase === 'hold'
          ? 1
          : phase === 'down'
            ? phaseT / downFor
            : 0;
    const eased = phase === 'up' ? 1 - (1 - f) ** 3 : f * f * (3 - 2 * f);
    edge = REST + (reach - REST) * eased;
    for (const th of things) {
      th.t += dt;
      th.hop = Math.max(0, th.hop - dt);
      if (th.state === 'riding') {
        th.y = Math.min(th.toY, edge - 0.03);
        if (phase !== 'up' || th.y >= th.toY) th.state = 'resting';
      } else if (th.state === 'swept') {
        th.y = Math.min(th.fromY, edge - 0.04) - th.t * 0.05;
      }
    }
    things = things.filter(
      (th) => !(th.state === 'swept' && th.t > 1.4) && !(th.state === 'taken' && th.t > 0.7),
    );
  };

  const spec: CloseUpSpec = {
    title: 'The wrack line',
    size: SIZE,
    drawing: beach,
    animate: (ctx, dt, time) => {
      step(dt);
      for (const p of pops) p.age += dt;
      pops = pops.filter((p) => p.age < 1.3);

      // The things on the sand (and the ones being dragged out, under the water).
      for (const th of things) if (th.state === 'swept') drawThingAt(ctx, th, time);
      drawWater(ctx, edge, time);
      for (const th of things) if (th.state !== 'swept') drawThingAt(ctx, th, time);
      for (const p of pops) {
        ctx.globalAlpha = Math.min(1, 2.5 * (1 - p.age / 1.3));
        const w = Math.max(0.3, p.text.length * 0.026);
        plate(ctx, p.x, p.y + p.age * 0.06, w, 0.085);
        write(ctx, p.text, p.x, p.y + p.age * 0.06 - 0.003, 0.042, INK);
        ctx.globalAlpha = 1;
      }

      // The pile: your pages so far.
      plate(ctx, -0.7, 0.59, 0.54, 0.1);
      write(ctx, 'Your request:', -0.94, 0.587, 0.044, INK, 'left');
      for (let k = 0; k < PAGES; k++) {
        ctx.save();
        ctx.translate(-0.6 + k * 0.065, 0.59);
        ctx.fillStyle = k < got ? '#ffc4d4' : 'rgba(36, 29, 44, 0.12)';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.006;
        ctx.beginPath();
        ctx.rect(-0.022, -0.03, 0.044, 0.06);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      plate(ctx, 0, -0.6, 1.4, 0.1);
      write(
        ctx,
        won
          ? 'All three pages. A bit damp. Still yours.'
          : got === 0
            ? 'Tap the pink pages before the sea takes them back. Only the pink ones!'
            : 'tap the pink pages!',
        0,
        -0.603,
        0.046,
        INK,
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
      __wrack: {
        /** Taps every page lying on the sand. */
        grab: () => {
          for (const th of things.filter((k) => k.kind === 'page' && k.state === 'resting'))
            tap(th.x, th.y);
        },
        state: () => ({ got, won, things: things.length, phase }),
      },
    });
  }
  return { spec, done: () => won };
}

/** One thing on the sand: tilted, hopping if poked, flying to the pile if it's yours. */
function drawThingAt(ctx: CanvasRenderingContext2D, th: Thing, time: number): void {
  const image = sprite(th.kind, th.page);
  let { x, y } = th;
  let s = 1;
  let alpha = 1;
  if (th.state === 'taken') {
    const f = Math.min(1, th.t / 0.6);
    const e = f * f * (3 - 2 * f);
    x = th.fromX + (-0.6 - th.fromX) * e;
    y = th.fromY + (0.59 - th.fromY) * e + Math.sin(f * Math.PI) * 0.25;
    s = 1 - e * 0.7;
  } else if (th.state === 'swept') {
    alpha = Math.max(0, 1 - th.t / 1.4) * 0.7;
  }
  const hop = th.hop > 0 ? Math.sin((th.hop / 0.35) * Math.PI) * 0.06 : 0;
  // Pages wiggle a little, to say "me!".
  const wiggle = th.kind === 'page' && th.state === 'resting' ? Math.sin(time * 6) * 0.06 : 0;
  // A soft shadow on the sand under anything lying there.
  if (th.state === 'resting') {
    ctx.save();
    ctx.fillStyle = 'rgba(120, 70, 30, 0.18)';
    ctx.beginPath();
    const sw = th.kind === 'shell' ? 0.055 : 0.1;
    ctx.ellipse(
      x + 0.012,
      y - (th.kind === 'shell' ? 0.02 : 0.03),
      sw - hop * 0.4,
      sw * 0.35,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y + hop);
  ctx.rotate(th.spin + wiggle);
  const k = (BOX / image.width) * s;
  ctx.scale(k, -k);
  ctx.drawImage(image, -image.width / 2, -image.height / 2);
  ctx.restore();
}

/**
 * The sea, up to `edge`: deep teal out at the bottom, clear and pale as it thins over the
 * sand, a thin glassy swash running ahead of it, a lace of foam bubbles along the edge,
 * and glints of light.
 */
function drawWater(ctx: CanvasRenderingContext2D, edge: number, time: number): void {
  const left = -SIZE[0] / 2;
  const right = SIZE[0] / 2;
  const bottom = -SIZE[1] / 2;
  const line = (x: number, ahead = 0): number =>
    edge +
    ahead +
    Math.sin(x * 7 + time * 2) * 0.012 +
    Math.sin(x * 15 - time * 3) * 0.006 +
    ahead * Math.sin(x * 4 + time) * 0.6;
  const sheet = (ahead: number): Path2D => {
    const p = new Path2D();
    p.moveTo(left, bottom);
    for (let x = left; x <= right + 0.001; x += 0.04) p.lineTo(x, line(x, ahead));
    p.lineTo(right, bottom);
    p.closePath();
    return p;
  };
  // The thin glassy swash, a little ahead of the main water.
  ctx.fillStyle = 'rgba(200, 245, 240, 0.35)';
  ctx.fill(sheet(0.035));
  const g = ctx.createLinearGradient(0, bottom, 0, edge);
  g.addColorStop(0, 'rgba(24, 140, 180, 0.95)');
  g.addColorStop(0.55, 'rgba(60, 190, 200, 0.8)');
  g.addColorStop(1, 'rgba(170, 238, 228, 0.55)');
  ctx.fillStyle = g;
  ctx.fill(sheet(0));
  ctx.save();
  ctx.clip(sheet(0));
  // Wavelets in the deeper water, and glints.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 0.006;
  ctx.lineCap = 'round';
  for (let k = 0; k < 14; k++) {
    const wx = left + ((k * 0.37 + time * 0.04) % 1) * SIZE[0] * 1.1 - 0.05;
    const wy = bottom + 0.06 + ((k * 0.53) % 1) * Math.max(0, edge - bottom - 0.12);
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 0.03, wy + 0.012, wx + 0.06, wy);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 240, 0.9)';
  for (let k = 0; k < 10; k++) {
    const tw = (Math.sin(time * 3 + k * 2.1) + 1) / 2;
    if (tw < 0.6) continue;
    const gx = left + ((k * 0.61) % 1) * SIZE[0];
    const gy = bottom + 0.05 + ((k * 0.29) % 1) * Math.max(0, edge - bottom - 0.1);
    ctx.beginPath();
    ctx.ellipse(gx, gy, 0.012 * tw, 0.003, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // The foam: a soft white band on the edge, a pencil line, and a lace of bubbles.
  const foam = new Path2D();
  for (let x = left; x <= right + 0.001; x += 0.04) {
    if (x === left) foam.moveTo(x, line(x));
    else foam.lineTo(x, line(x));
  }
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 0.032;
  ctx.stroke(foam);
  ctx.strokeStyle = 'rgba(36, 90, 110, 0.55)';
  ctx.lineWidth = 0.005;
  ctx.stroke(foam);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let k = 0; k < 46; k++) {
    const bx = left + (k / 46) * SIZE[0] + Math.sin(k * 3.3) * 0.02;
    const by = line(bx) - 0.03 - Math.abs(Math.sin(k * 1.7)) * 0.04;
    ctx.beginPath();
    ctx.arc(bx, by, 0.004 + Math.abs(Math.sin(k * 2.3)) * 0.006, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The things, drawn once each: papers, an envelope, a card, a shell. Pages are pink. */
function drawThing(pen: DecalPen, kind: Kind, page: number): void {
  if (kind === 'shell') {
    drawClam(pen, page);
    return;
  }
  if (kind === 'envelope') {
    pen.solid(rect(0, 0, 0.24, 0.15), '#f4ecd8');
    const flap = new Path2D();
    flap.moveTo(-0.12, 0.075);
    flap.lineTo(0, -0.01);
    flap.lineTo(0.12, 0.075);
    pen.line(flap, 1.6);
    pen.solid(rect(0.08, 0.04, 0.04, 0.04), '#8ab4e0');
    pen.solid(circle(-0.02, -0.035, 0.018), '#d86a6a');
    return;
  }
  if (kind === 'card') {
    pen.solid(rect(0, 0, 0.2, 0.15), '#c8e0a8');
    pen.solid(circle(0, 0.01, 0.035), '#ffd84a');
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      pen.solid(circle(Math.cos(a) * 0.055, 0.01 + Math.sin(a) * 0.055, 0.012), '#ff9aaa', false);
    }
    return;
  }
  if (kind === 'memo') {
    pen.solid(rect(0, 0, 0.18, 0.22), '#f6f1e2');
    pen.solid(rect(0, 0.09, 0.18, 0.04), '#cfe0f0', false);
    for (let k = 0; k < 5; k++) {
      const p = new Path2D();
      p.moveTo(-0.06, 0.04 - k * 0.028);
      p.lineTo(k === 4 ? 0.01 : 0.06, 0.04 - k * 0.028);
      pen.line(p, 1.2);
    }
    return;
  }
  // Yours: pink, a little blue gumdrop doodled in the corner, the page number.
  pen.solid(rect(0, 0, 0.19, 0.23), '#ffc4d4');
  const blob = new Path2D();
  blob.ellipse(-0.045, 0.055, 0.035, 0.04, 0, 0, Math.PI * 2);
  pen.solid(blob, '#9ac4f0');
  pen.solid(circle(-0.045, 0.06, 0.012), '#ffffff', false);
  pen.solid(circle(-0.045, 0.06, 0.006), INK, false);
  for (let k = 0; k < 2; k++) {
    const p = new Path2D();
    p.moveTo(0.005, 0.07 - k * 0.03);
    p.lineTo(0.065, 0.07 - k * 0.03);
    pen.line(p, 1.2);
  }
  pen.text(`${page}/${PAGES}`, 0, -0.055, 0.06);
  pen.solid(ellipse(0.055, -0.08, 0.03, 0.02, -0.3), 'rgba(200, 60, 80, 0.5)', false);
}

/** Shell colours, like Barb's: body, the deep shade in the grooves, and the shine. */
const SHELL_COLORS: readonly (readonly [string, string, string])[] = [
  ['#ee8e72', '#c8614a', '#f8b8a0'],
  ['#c8a8ec', '#9474c4', '#e6d4fa'],
  ['#f4cc74', '#c89640', '#fae4a6'],
];

/** A smooth closed outline through points (curves through the midpoints). */
function smooth(points: readonly (readonly [number, number])[]): Path2D {
  const p = new Path2D();
  const n = points.length;
  const at = (i: number): readonly [number, number] => points[((i % n) + n) % n] ?? [0, 0];
  const mid = (i: number): [number, number] => {
    const [ax, ay] = at(i);
    const [bx, by] = at(i + 1);
    return [(ax + bx) / 2, (ay + by) / 2];
  };
  const [sx, sy] = mid(-1);
  p.moveTo(sx, sy);
  for (let i = 0; i < n; i++) {
    const [cx, cy] = at(i);
    const [mx, my] = mid(i);
    p.quadraticCurveTo(cx, cy, mx, my);
  }
  p.closePath();
  return p;
}

/**
 * A shell, drawn like Barb: a plump dome of plates fanning out from the hinge, its top
 * edge in soft lobes, little wings at the hinge, a deep groove between each plate and a
 * glossy shine on each. Small, and each one a bit different.
 */
function drawClam(pen: DecalPen, variant: number): void {
  const [body, deep, lit] = SHELL_COLORS[variant % SHELL_COLORS.length] ?? [
    '#ee8e72',
    '#c8614a',
    '#f8b8a0',
  ];
  // Every shell a little different: its size, how round or tall, how many plates.
  const shape = Math.floor(variant / SHELL_COLORS.length);
  const size = [0.5, 0.62, 0.42, 0.56][shape % 4] ?? 0.5;
  const tall = [1, 1.15, 0.9, 1.05][shape % 4] ?? 1;
  const cy = -0.04 * size;
  const [rx, ry] = [0.13 * size, 0.12 * size * tall];
  const LOBES = [5, 6, 4, 7][shape % 4] ?? 5;
  const lobeAt = (k: number): number => Math.PI * (0.06 + (0.88 * (k + 0.5)) / LOBES);
  const r = (a: number): number => {
    const up = Math.sin(a) > 0;
    let lobes = 0;
    if (up)
      for (let k = 0; k < LOBES; k++) {
        const d = Math.atan2(Math.sin(a - lobeAt(k)), Math.cos(a - lobeAt(k)));
        lobes += 0.012 * size * Math.exp(-((d / (0.65 / LOBES)) ** 2));
      }
    const ryy = up ? ry : ry * 0.35;
    return (rx * ryy) / Math.hypot(ryy * Math.cos(a), rx * Math.sin(a)) + lobes;
  };
  const outline = (scale: number, dx: number, dy: number): Path2D => {
    const pts: [number, number][] = [];
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2;
      pts.push([dx + Math.cos(a) * r(a) * scale, cy + dy + Math.sin(a) * r(a) * scale]);
    }
    return smooth(pts);
  };
  // The wings at the hinge, behind the shell.
  const hinge: [number, number] = [0, cy - ry * 0.3];
  for (const side of [-1, 1]) {
    const wing = new Path2D();
    wing.moveTo(hinge[0], hinge[1] + 0.03 * size);
    wing.lineTo(side * 0.06 * size, hinge[1] + 0.02 * size);
    wing.lineTo(side * 0.065 * size, hinge[1] - 0.022 * size);
    wing.lineTo(hinge[0], hinge[1] - 0.025 * size);
    wing.closePath();
    pen.solid(wing, deep);
  }
  // Shaded like the cast: a darker shell, the lit part inset over it.
  pen.solid(outline(1, 0, 0), deep);
  pen.solid(outline(0.93, -0.004 * size, 0.006 * size), body, false);
  // The grooves between the plates, fanning out from the hinge.
  for (let k = 1; k < LOBES; k++) {
    const a = Math.PI * (0.06 + (0.88 * k) / LOBES);
    const edge: [number, number] = [Math.cos(a) * r(a) * 0.9, cy + Math.sin(a) * r(a) * 0.9];
    const from: [number, number] = [
      hinge[0] + (edge[0] - hinge[0]) * 0.35,
      hinge[1] + (edge[1] - hinge[1]) * 0.35,
    ];
    const g = new Path2D();
    g.moveTo(from[0], from[1]);
    g.lineTo(edge[0], edge[1]);
    pen.line(g, 1.2);
  }
  // A glossy shine on each plate, and one bright glint.
  for (let k = 0; k < LOBES; k++) {
    const a = lobeAt(k);
    pen.solid(
      ellipse(
        Math.cos(a) * r(a) * 0.68,
        cy + Math.sin(a) * r(a) * 0.68,
        0.009,
        0.026,
        a - Math.PI / 2,
      ),
      lit,
      false,
    );
  }
  pen.solid(circle(-0.05 * size, cy + 0.07 * size * tall, 0.007 * size), '#ffffff', false);
}

/**
 * The beach, close up: dry golden sand at the top with the wrack line along it (driftwood,
 * ribbons of weed, a starfish), the wet sand below darker and glossy where the waves reach.
 */
function beach(pen: DecalPen): void {
  const [w, h] = SIZE;
  pen.solid(rect(0, 0, w, h), '#f8dfa4', false);
  // Soft light and shade in the dry sand.
  for (const [x, y, rx, ry, c] of [
    [-0.6, 0.5, 0.5, 0.14, '#fbe8bc'],
    [0.5, 0.56, 0.6, 0.12, '#fbe8bc'],
    [0.1, 0.3, 0.7, 0.08, '#f2d494'],
  ] as const)
    pen.solid(ellipse(x, y, rx, ry), c, false);
  // Wet sand where the waves reach: darker, with a glossy band just above the water.
  const wetTop = REACH[1] + 0.06;
  pen.solid(rect(0, (wetTop - h / 2) / 2, w, wetTop + h / 2), '#e8c088', false);
  pen.solid(rect(0, wetTop - 0.015, w, 0.03), '#f0cc94', false);
  pen.solid(rect(0, REST + 0.06, w, 0.1), '#f2d6a6', false);
  // Ripple marks in the wet sand.
  for (const [x, y] of [
    [-0.7, 0.1],
    [-0.2, 0.18],
    [0.4, 0.05],
    [0.75, 0.2],
    [-0.5, -0.15],
    [0.15, -0.2],
    [0.62, -0.12],
  ] as const) {
    const p = new Path2D();
    p.moveTo(x - 0.08, y);
    p.quadraticCurveTo(x - 0.04, y + 0.02, x, y);
    p.quadraticCurveTo(x + 0.04, y + 0.02, x + 0.08, y);
    pen.line(p, 1.2);
  }
  // The wrack line: a driftwood branch, ribbons of weed, little air bladders.
  const log = new Path2D();
  log.moveTo(-0.98, 0.42);
  log.quadraticCurveTo(-0.6, 0.48, -0.25, 0.44);
  log.quadraticCurveTo(-0.22, 0.4, -0.26, 0.38);
  log.quadraticCurveTo(-0.6, 0.41, -0.98, 0.36);
  log.closePath();
  pen.solid(log, '#d8b88c');
  pen.solid(ellipse(-0.62, 0.43, 0.06, 0.012), '#f0dcb8', false);
  pen.solid(ellipse(-0.45, 0.415, 0.018, 0.01), '#9a7a52');
  for (const [x0, y0, len, color] of [
    [-0.95, 0.35, 0.5, '#6aa860'],
    [-0.5, 0.38, 0.45, '#a88a3a'],
    [-0.1, 0.36, 0.5, '#5a9a5a'],
    [0.3, 0.39, 0.4, '#d8706a'],
    [0.55, 0.35, 0.45, '#7a8a3a'],
  ] as const)
    pen.solid(weed(x0, y0, len), color);
  for (const [x, y] of [
    [-0.8, 0.37],
    [-0.35, 0.4],
    [0.05, 0.37],
    [0.7, 0.36],
  ] as const)
    pen.solid(ellipse(x, y, 0.016, 0.012), '#a8b84a');
  // A pink starfish, and a few pebbles and tiny shells in the dry sand.
  const star = new Path2D();
  for (let k = 0; k <= 10; k++) {
    const a = Math.PI / 2 + (k / 10) * Math.PI * 2 + 0.3;
    const r = k % 2 ? 0.022 : 0.055;
    const px = 0.82 + Math.cos(a) * r;
    const py = 0.5 + Math.sin(a) * r;
    if (k === 0) star.moveTo(px, py);
    else star.lineTo(px, py);
  }
  star.closePath();
  pen.solid(star, '#ff9a9a');
  for (const [x, y, r, c] of [
    [0.3, 0.55, 0.02, '#a8c8cc'],
    [-0.25, 0.56, 0.016, '#e8b890'],
    [0.95, 0.3, 0.014, '#c8d8e0'],
    [-0.55, 0.6, 0.012, '#f0c8b0'],
  ] as const)
    pen.solid(ellipse(x, y, r, r * 0.7), c);
}

/** A ribbon of weed lying along the sand, wavy, tapering at both ends. */
function weed(x0: number, y0: number, len: number): Path2D {
  const top: [number, number][] = [];
  const low: [number, number][] = [];
  for (let k = 0; k <= 14; k++) {
    const f = k / 14;
    const x = x0 + f * len;
    const y = y0 + Math.sin(f * 9 + x0 * 5) * 0.014;
    const half = 0.014 * Math.sin(f * Math.PI) + 0.002;
    top.push([x, y + half]);
    low.push([x, y - half]);
  }
  const p = new Path2D();
  top.forEach(([x, y], k) => (k ? p.lineTo(x, y) : p.moveTo(x, y)));
  for (let k = low.length - 1; k >= 0; k--) {
    const [x, y] = low[k] ?? [x0, y0];
    p.lineTo(x, y);
  }
  p.closePath();
  return p;
}
