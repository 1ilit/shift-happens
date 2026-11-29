import { audio } from '../../audio/audio';
import type { DecalPen } from '../../render/blob/blob-decals';
import type { CloseUpSpec } from '../close-up';
import { d1Drawing, D1_BODY, D1_GROUND } from '../../render/blob/drawn-cast';
import { decalCanvas } from '../../render/blob/blob-decals';
import { plate, rect, write } from './draw';

/**
 * The leaf's night shift, three jobs plants really do in the dark: break the day's
 * starch back down into sugar, let off the water pressure the roots keep pumping up
 * (guttation), and fix the light-damaged parts of the sleeping chloroplasts (D1 repair).
 */

const SIZE = [2.0, 1.36] as const;
const INK = '#241d2c';
const LINE = 3 / 360;
const RED = '#c84c5a';
const NIGHT_BG = '#2e3450';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** A night-time backdrop: dusky blue, a dim floor, and (optionally) a sign on the wall. */
function nightRoom(sign?: [string, string]): (pen: DecalPen) => void {
  return (pen) => {
    pen.solid(rect(0, 0, SIZE[0], SIZE[1]), NIGHT_BG, false);
    pen.solid(rect(0, -0.6, SIZE[0], 0.16), '#232840', false);
    if (sign) {
      pen.at(
        0.74,
        0.5,
        () => {
          pen.solid(rect(0, 0, 0.4, 0.2), '#f4ead2');
          pen.text(sign[0], 0, 0.035, 0.045);
          pen.text(sign[1], 0, -0.045, 0.032);
        },
        0.04,
      );
    }
  };
}

/** Text on a cream plate, top left (like the other minigames' meters). */
function cornerPlate(ctx: CanvasRenderingContext2D, text: string): void {
  ctx.save();
  ctx.font = `700 0.048px 'Gaegu', 'Comic Sans MS', cursive`;
  const w = ctx.measureText(text).width + 0.07;
  ctx.restore();
  plate(ctx, -0.96 + w / 2, 0.6, w, 0.1);
  write(ctx, text, -0.96 + 0.035, 0.597, 0.048, INK, 'left');
}

/** A message on the plate along the bottom. */
function bottomPlate(ctx: CanvasRenderingContext2D, text: string, bad = false): void {
  plate(ctx, 0, -0.6, 1.5, 0.1);
  write(ctx, text, 0, -0.603, 0.048, bad ? RED : INK);
}

// ---- 1. Making sugar from the starch ----

/** Seconds of play per hour of night (nine PM to five AM). */
const HOUR = 5;
const HOURS = 8;
/** Glucose the sack needs by dawn. */
const SUGAR_NEED = 120;
/** Glucose Mito takes at midnight. */
const SNACK = 3;
/** Glucose a sliced cellulose rod costs. */
const WALL_COST = 8;
/** One glucose bead: its radius, and the spacing along a chain. */
const BEAD = 0.034;
const STEP = 0.07;
/** Pulling things down (model units a second²). */
const FALL = 1.7;
/** The sugar sack, bottom right. */
const SACK = { x: 0.8, y: -0.36 } as const;

interface Thrown {
  kind: 'starch' | 'wall';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  /** Beads along it (starch), or its length in beads (a wall rod). */
  n: number;
  /** Seconds since it was sliced (it's falling apart), or -1 if it's whole. */
  cut: number;
}

interface Spark {
  x: number;
  y: number;
  /** 0 to 1 along its arc into the sack. */
  k: number;
  sx: number;
  sy: number;
}

interface Pop {
  text: string;
  x: number;
  y: number;
  age: number;
  bad: boolean;
}

/** Where bead i of a thrown thing is. */
function beadPos(o: Thrown, i: number): [number, number] {
  const off = (i - (o.n - 1) / 2) * STEP;
  return [o.x + Math.cos(o.angle) * off, o.y + Math.sin(o.angle) * off];
}

/** The shortest distance from point (px, py) to the segment (ax, ay)-(bx, by). */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const [dx, dy] = [bx - ax, by - ay];
  const len = dx * dx + dy * dy;
  const k = len > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / len, 0, 1) : 0;
  return Math.hypot(px - (ax + dx * k), py - (ay + dy * k));
}

/**
 * Making sugar from the starch, arcade style: starch can't travel, so at night the leaf
 * chops it back into sugar. Chains of glucose get tossed up out of the granule; swipe
 * through them to slice them into sugar, which flies into the sack. Slice a few in one
 * swipe for a combo. Don't slice the green cellulose rods: that's the cell wall. Fill the
 * sack before the moon gets to 5 AM; it gets busier as the night goes on.
 */
export function starchCloseUp(): { spec: CloseUpSpec; done: () => boolean } {
  let thrown: Thrown[] = [];
  let sparks: Spark[] = [];
  let pops: Pop[] = [];
  let trail: { x: number; y: number; age: number }[] = [];
  let swiping = false;
  let last: { x: number; y: number } | null = null;
  let combo = 0;
  let sugar = 0;
  /** Sparks that have reached the sack (for the plop every few). */
  let landed = 0;
  let t = 0;
  let started = false;
  let nextToss = 0.3;
  let snacked = false;
  let shake = 0;
  let result: 'win' | 'dawn' | null = null;
  let resultAt = 0;
  let won = false;
  let close: () => void = () => undefined;

  const reset = (): void => {
    thrown = [];
    sparks = [];
    pops = [];
    sugar = 0;
    t = 0;
    started = false;
    nextToss = 0.3;
    snacked = false;
    result = null;
  };

  /**
   * Throws something up from below. Cellulose rods from the start, more of them as the
   * night goes on (a third, rising to over half), and the longer ones get in the way.
   */
  const toss = (kind?: Thrown['kind'], near?: number): void => {
    const busy = Math.min(1, t / (HOUR * HOURS));
    const wall = kind ? kind === 'wall' : Math.random() < 0.33 + busy * 0.22;
    const x =
      near === undefined
        ? -0.6 + Math.random() * 1.1
        : clamp(near + (Math.random() - 0.5) * 0.3, -0.7, 0.6);
    thrown.push({
      kind: wall ? 'wall' : 'starch',
      x,
      y: -0.8,
      vx: (Math.random() - 0.5) * 0.5 - x * 0.35,
      vy: 1.75 + Math.random() * 0.3,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 3,
      n: wall ? 4 + Math.floor(Math.random() * 3) : 3 + Math.floor(Math.random() * 4),
      cut: -1,
    });
  };

  const pop = (text: string, x: number, y: number, bad = false): void => {
    pops.push({ text, x, y, age: 0, bad });
  };

  /** The swipe went from a to b: slice whatever it crossed. */
  const slash = (ax: number, ay: number, bx: number, by: number): void => {
    // Once the night's decided (sack full, or dawn), nothing more counts.
    if (result) return;
    for (const o of thrown) {
      if (o.cut >= 0) continue;
      let hit = false;
      for (let i = 0; i < o.n && !hit; i++) {
        const [px, py] = beadPos(o, i);
        hit = segDist(px, py, ax, ay, bx, by) < BEAD + 0.012;
      }
      if (!hit) continue;
      o.cut = 0;
      started = true;
      if (o.kind === 'wall') {
        sugar = Math.max(0, sugar - WALL_COST);
        shake = 0.4;
        combo = 0;
        audio.play('bonk', { pitch: 0.7 });
        pop(`cell wall! -${WALL_COST}`, o.x, o.y, true);
        continue;
      }
      combo++;
      const bonus = combo >= 2 ? combo : 0;
      // It counts the moment it's sliced (a slice just before dawn still makes it); the
      // sparks flying into the sack are just for show.
      sugar += o.n + bonus;
      for (let i = 0; i < o.n + bonus; i++) {
        const [px, py] = beadPos(o, Math.min(i, o.n - 1));
        sparks.push({ x: px, y: py, k: -i * 0.04, sx: px, sy: py });
      }
      audio.play('snap', { pitch: 1 + combo * 0.12 });
      pop(bonus ? `combo x${combo}! +${o.n + bonus}` : `+${o.n}`, o.x, o.y + 0.08);
    }
  };

  const spec: CloseUpSpec = {
    title: 'Making sugar',
    size: SIZE,
    drawing: nightRoom(),
    onOpen: (view) => (close = () => view.close()),
    animate: (ctx, dt, time) => {
      const playing = !result;
      if (playing) {
        // The clock starts with the first slice; the tossing starts straight away.
        if (started) t += dt;
        nextToss -= dt;
        if (nextToss <= 0) {
          toss();
          // Busier as the night goes on, and the odd volley. Starch often comes up with a
          // rod of cell wall right beside it, so a lazy swipe catches both.
          const busy = Math.min(1, t / (HOUR * HOURS));
          const first = thrown[thrown.length - 1];
          if (first?.kind === 'starch' && Math.random() < 0.35 + busy * 0.3) toss('wall', first.x);
          if (Math.random() < 0.2 + busy * 0.3) toss();
          nextToss = 0.95 - busy * 0.45 + Math.random() * 0.3;
        }
        if (!snacked && t > HOUR * 3) {
          snacked = true;
          sugar = Math.max(0, sugar - SNACK);
          audio.play('slurp', { pitch: 1.4, volume: 0.5 });
          pop(`Mito: midnight snack. -${SNACK}`, SACK.x - 0.1, SACK.y + 0.3, true);
        }
        if (sugar >= SUGAR_NEED) {
          result = 'win';
          won = true;
          resultAt = time;
          audio.play('solve');
          window.setTimeout(() => close(), 2000);
        } else if (t >= HOUR * HOURS) {
          result = 'dawn';
          resultAt = time;
          audio.play('bonk');
        }
      }
      if (result === 'dawn' && time - resultAt > 2.6) reset();
      shake = Math.max(0, shake - dt);

      // Things in the air: up, over, and down.
      for (const o of thrown) {
        o.vy -= FALL * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.angle += o.spin * dt;
        if (o.cut >= 0) o.cut += dt;
      }
      thrown = thrown.filter((o) => o.y > -1 && o.cut < 0.35);
      // Sugar flying to the sack.
      for (const s of sparks) {
        s.k += dt * 1.8;
        if (s.k >= 1) {
          landed++;
          if (landed % 3 === 0) audio.play('plop', { pitch: 1.2, volume: 0.3 });
        }
      }
      sparks = sparks.filter((s) => s.k < 1);
      for (const p of pops) p.age += dt;
      pops = pops.filter((p) => p.age < 1);
      for (const p of trail) p.age += dt;
      trail = trail.filter((p) => p.age < 0.15);

      ctx.save();
      if (shake > 0) ctx.translate(Math.sin(time * 70) * shake * 0.03, 0);
      drawNightBar(ctx, t / (HOUR * HOURS));
      drawSack(ctx, (sugar - sparks.length) / SUGAR_NEED);
      for (const o of thrown) drawThrown(ctx, o);
      for (const s of sparks) {
        if (s.k < 0) {
          drawGlucose(ctx, s.sx, s.sy, '#fbf6ee', 0.8);
          continue;
        }
        const k = s.k * s.k;
        const x = s.sx + (SACK.x - s.sx) * k;
        const y = s.sy + (SACK.y + 0.12 - s.sy) * k + Math.sin(s.k * Math.PI) * 0.12;
        drawGlucose(ctx, x, y, '#fbf6ee', 0.8 - s.k * 0.4);
      }
      // The swipe: a bright streak, fading fast.
      if (trail.length > 1) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) {
          const [a, b] = [trail[i - 1], trail[i]];
          if (!a || !b) continue;
          ctx.strokeStyle = `rgba(255, 246, 210, ${1 - b.age / 0.15})`;
          ctx.lineWidth = 0.018 * (1 - b.age / 0.15) + 0.002;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      for (const p of pops)
        write(ctx, p.text, p.x, p.y + p.age * 0.15, 0.05, p.bad ? '#f08890' : '#ffe9a0');
      ctx.restore();

      cornerPlate(ctx, `Sugar: ${Math.min(sugar, SUGAR_NEED)}/${SUGAR_NEED}`);
      bottomPlate(
        ctx,
        result === 'win'
          ? 'Sack full! Breakfast for the roots, down the phloem by dawn.'
          : result === 'dawn'
            ? 'Dawn, and the sack is short. Again...'
            : !started
              ? 'swipe through the starch to chop it into sugar. Not the green cell walls!'
              : 'swipe the starch! (not the green cell walls)',
        result === 'dawn',
      );
    },
    drag: {
      down: (x, y) => {
        if (result) return false;
        swiping = true;
        combo = 0;
        last = { x, y };
        trail = [{ x, y, age: 0 }];
        return true;
      },
      move: (x, y) => {
        if (!swiping || !last || result) return;
        slash(last.x, last.y, x, y);
        last = { x, y };
        trail.push({ x, y, age: 0 });
      },
      up: () => {
        swiping = false;
        last = null;
      },
    },
    items: [],
  };
  if (import.meta.env.DEV) {
    Object.assign(window, {
      __starch: {
        /** Slices through every starch chain in the air (and never a wall). */
        sliceAll: (): number => {
          combo = 0;
          let n = 0;
          for (const o of thrown) {
            if (o.cut >= 0 || o.kind !== 'starch' || o.y < -0.6) continue;
            slash(o.x - 0.01, o.y - 0.01, o.x + 0.01, o.y + 0.01);
            n++;
          }
          return n;
        },
        state: () => ({ t, sugar, result, inAir: thrown.length }),
      },
    });
  }
  return { spec, done: () => won };
}

function hourLabel(h: number): string {
  const clock = (21 + Math.floor(h)) % 24;
  const twelve = clock % 12 === 0 ? 12 : clock % 12;
  return `${twelve} ${clock >= 12 ? 'PM' : 'AM'}`;
}

/** Nine PM to five AM along the top, a moon going across. */
function drawNightBar(ctx: CanvasRenderingContext2D, k: number): void {
  const [x0, x1, y] = [-0.45, 0.6, 0.5];
  ctx.save();
  ctx.lineWidth = LINE;
  ctx.strokeStyle = '#c8c4e0';
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  for (let h = 0; h <= HOURS; h++) {
    const x = x0 + ((x1 - x0) * h) / HOURS;
    ctx.beginPath();
    ctx.moveTo(x, y - 0.02);
    ctx.lineTo(x, y + 0.02);
    ctx.stroke();
    write(ctx, hourLabel(h).replace(' ', ''), x, y - 0.06, 0.032, '#c8c4e0');
  }
  const mx = x0 + (x1 - x0) * clamp(k, 0, 1);
  ctx.fillStyle = '#f0e0a0';
  ctx.beginPath();
  ctx.arc(mx, y + 0.06, 0.035, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = NIGHT_BG;
  ctx.beginPath();
  ctx.arc(mx + 0.016, y + 0.07, 0.03, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  write(ctx, 'sunrise →', x1 + 0.13, y, 0.034, '#f0c080');
}

/** One glucose: a little hexagon (the real ring has six corners). */
function drawGlucose(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fill: string,
  scale = 1,
): void {
  const r = BEAD * scale;
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.006;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const [px, py] = [x + Math.cos(a) * r, y + Math.sin(a) * r];
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * A thrown thing: a starch chain (glucose hexagons, bonded), or a cellulose rod (green,
 * stiff, striped: the cell wall's bricks). Sliced ones fly apart and fade.
 */
function drawThrown(ctx: CanvasRenderingContext2D, o: Thrown): void {
  const fade = o.cut >= 0 ? 1 - o.cut / 0.35 : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  if (o.kind === 'wall') {
    const len = (o.n - 1) * STEP + BEAD * 2;
    ctx.translate(o.x, o.y);
    ctx.rotate(o.angle);
    ctx.fillStyle = o.cut >= 0 ? RED : '#6fae5a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.007;
    ctx.beginPath();
    ctx.roundRect(-len / 2, -BEAD * 0.8, len, BEAD * 1.6, 0.012);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#3f7a38';
    ctx.lineWidth = 0.005;
    for (let k = 1; k < o.n * 2; k++) {
      const sx = -len / 2 + (len * k) / (o.n * 2);
      ctx.beginPath();
      ctx.moveTo(sx, -BEAD * 0.6);
      ctx.lineTo(sx, BEAD * 0.6);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  // Starch: bonds, then beads. Sliced, the beads drift apart.
  const spread = o.cut >= 0 ? o.cut * 0.5 : 0;
  ctx.strokeStyle = '#d8d0e8';
  ctx.lineWidth = 0.012;
  ctx.lineCap = 'round';
  if (o.cut < 0) {
    const [ax, ay] = beadPos(o, 0);
    const [bx, by] = beadPos(o, o.n - 1);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  for (let i = 0; i < o.n; i++) {
    const [px, py] = beadPos(o, i);
    const off = i - (o.n - 1) / 2;
    drawGlucose(ctx, px + off * spread * 0.4, py + Math.abs(off) * spread * 0.2, '#fbf6ee');
  }
  ctx.restore();
}

/** The sugar sack, filling up. */
function drawSack(ctx: CanvasRenderingContext2D, k: number): void {
  const { x, y } = SACK;
  ctx.save();
  ctx.lineWidth = LINE;
  ctx.strokeStyle = INK;
  const body = new Path2D();
  body.moveTo(x - 0.08, y + 0.11);
  body.quadraticCurveTo(x - 0.16, y + 0.02, x - 0.14, y - 0.11);
  body.quadraticCurveTo(x, y - 0.16, x + 0.14, y - 0.11);
  body.quadraticCurveTo(x + 0.16, y + 0.02, x + 0.08, y + 0.11);
  body.closePath();
  ctx.fillStyle = '#c9a46a';
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = '#fbf6ee';
  ctx.fillRect(x - 0.18, y - 0.16, 0.36, 0.27 * clamp(k, 0, 1) + 0.005);
  ctx.restore();
  ctx.stroke(body);
  ctx.fillStyle = '#a8835a';
  ctx.beginPath();
  ctx.ellipse(x, y + 0.12, 0.09, 0.025, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  write(ctx, 'SUGAR', x, y - 0.03, 0.04, INK);
}

// ---- 2. Letting off the pressure (guttation) ----

/** The veins' pores along the leaf's edge (x). */
const PORES = [-0.6, -0.2, 0.2, 0.6] as const;
/** Where the veins' gauges run (y), and the green band (as a fraction of full). */
const VEIN = { top: 0.38, bottom: -0.18 } as const;
const BAND = [0.62, 0.86] as const;
const DRIPS = 12;

interface Vein {
  p: number;
  rate: number;
  /** A drop forming at the pore (seconds left), or a splurt. */
  drop: number;
  burst: number;
}

interface Falling {
  x: number;
  y: number;
  v: number;
}

/**
 * Letting off the pressure: at night the stomata are shut, so no water evaporates out,
 * but the roots keep pumping it up. It builds up in the veins until it pushes out as
 * droplets through pores on the leaf's edge (hydathodes). That's guttation: a lot of
 * "morning dew" on leaf tips is really this. Four veins, each filling at its own pace:
 * open a pore when its gauge is in the green. Too soon and it's a dribble (wasted); too
 * late and the vein goes SPLURT.
 */
export function guttationCloseUp(): { spec: CloseUpSpec; done: () => boolean } {
  let veins: Vein[] = [];
  let drips = 0;
  let falling: Falling[] = [];
  let message = '';
  let messageBad = false;
  let messageT = 0;
  let won = false;
  let close: () => void = () => undefined;

  const newRate = (): number => 0.1 + Math.random() * 0.12 + drips * 0.012;
  const reset = (): void => {
    veins = PORES.map(() => ({ p: Math.random() * 0.4, rate: newRate(), drop: 0, burst: 0 }));
    drips = 0;
    falling = [];
  };
  reset();

  const say = (text: string, bad = false): void => {
    message = text;
    messageBad = bad;
    messageT = 1.4;
  };

  const release = (i: number): void => {
    const v = veins[i];
    if (!v || won || v.burst > 0) return;
    if (v.p >= BAND[0] && v.p <= BAND[1]) {
      drips++;
      v.drop = 0.5;
      falling.push({ x: PORES[i] ?? 0, y: -0.36, v: 0 });
      audio.play('drip', { pitch: 1 + drips * 0.04 });
      say(drips % 3 === 0 ? 'Guttation! (that is the real word)' : 'drip!');
      if (drips >= DRIPS) {
        won = true;
        audio.play('solve');
        window.setTimeout(() => close(), 1400);
      }
    } else if (v.p < BAND[0]) {
      audio.play('plop', { pitch: 1.4, volume: 0.5 });
      say('too soon: just a dribble', true);
    } else {
      return;
    }
    v.p = 0;
    v.rate = newRate();
  };

  const spec: CloseUpSpec = {
    title: 'The water pressure',
    size: SIZE,
    drawing: nightRoom(['PRESSURE', 'roots pump all night']),
    onOpen: (view) => (close = () => view.close()),
    animate: (ctx, dt, t) => {
      messageT = Math.max(0, messageT - dt);
      if (!won) {
        veins.forEach((v) => {
          if (v.burst > 0) {
            v.burst -= dt;
            return;
          }
          v.p += v.rate * dt * (0.8 + v.p * 0.6);
          if (v.p >= 1) {
            v.p = 0;
            v.burst = 0.9;
            v.rate = newRate();
            drips = Math.max(0, drips - 2);
            audio.play('squelch', { pitch: 0.7 });
            say('SPLURT! a vein burst (-2)', true);
          }
        });
      }
      for (const f of falling) {
        f.v += 2.4 * dt;
        f.y -= f.v * dt;
      }
      falling = falling.filter((f) => f.y > -0.7);
      drawLeafEdge(ctx, veins, t);
      for (const f of falling) drawBead(ctx, f.x, f.y, 0.03);
      cornerPlate(ctx, `Drops: ${drips}/${DRIPS}`);
      bottomPlate(
        ctx,
        won
          ? 'Pressure down. The leaf edge sparkles with drops. Dew, they will call it.'
          : messageT > 0
            ? message
            : 'click a pore when its vein is in the green',
        !won && messageT > 0 && messageBad,
      );
    },
    drag: {
      canGrab: (x, y) => (won ? null : poreAt(x, y) !== null ? 'Pore' : null),
      down: (x, y) => {
        const i = poreAt(x, y);
        if (i !== null) release(i);
        return false;
      },
      move: () => undefined,
      up: () => undefined,
    },
    items: [],
  };
  if (import.meta.env.DEV) {
    Object.assign(window, {
      __gut: { veins: () => veins, release, drips: () => drips },
    });
  }
  return { spec, done: () => won };
}

/** Which pore (or its vein) is at (x, y)? */
function poreAt(x: number, y: number): number | null {
  for (let i = 0; i < PORES.length; i++) {
    const px = PORES[i] ?? 0;
    if (Math.abs(x - px) < 0.1 && y > -0.46 && y < VEIN.top + 0.05) return i;
  }
  return null;
}

/** The leaf's edge along the bottom (toothed), a vein down to each tooth, and gauges. */
function drawLeafEdge(ctx: CanvasRenderingContext2D, veins: readonly Vein[], t: number): void {
  ctx.save();
  ctx.lineWidth = LINE;
  ctx.strokeStyle = INK;
  // The leaf, with a toothed edge: each tooth tip is a pore.
  ctx.fillStyle = '#5f8a5a';
  ctx.beginPath();
  ctx.moveTo(-1, 0.68);
  ctx.lineTo(1, 0.68);
  ctx.lineTo(1, -0.22);
  for (let i = PORES.length - 1; i >= 0; i--) {
    const px = PORES[i] ?? 0;
    ctx.lineTo(px + 0.2, -0.24);
    ctx.quadraticCurveTo(px + 0.05, -0.27, px, -0.36);
    ctx.quadraticCurveTo(px - 0.05, -0.27, px - 0.2, -0.24);
  }
  ctx.lineTo(-1, -0.22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  veins.forEach((v, i) => {
    const x = PORES[i] ?? 0;
    const h = VEIN.top - VEIN.bottom;
    const shake = v.p > BAND[1] ? Math.sin(t * 50 + i) * 0.006 : 0;
    // The vein: a tube with the water level showing.
    ctx.fillStyle = '#3e5e40';
    ctx.beginPath();
    ctx.roundRect(x - 0.05 + shake, VEIN.bottom, 0.1, h, 0.04);
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = v.burst > 0 ? '#6a8aa0' : v.p > BAND[1] ? '#e08080' : '#8ccbe6';
    ctx.fillRect(x - 0.05 + shake, VEIN.bottom, 0.1, h * clamp(v.p, 0, 1));
    ctx.restore();
    // The green band.
    ctx.strokeStyle = '#a8e080';
    ctx.lineWidth = LINE * 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 0.065, VEIN.bottom + h * BAND[0]);
    ctx.lineTo(x + 0.065, VEIN.bottom + h * BAND[1]);
    ctx.stroke();
    ctx.lineWidth = LINE;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.roundRect(x - 0.05 + shake, VEIN.bottom, 0.1, h, 0.04);
    ctx.stroke();
    // The vein down to the pore.
    ctx.strokeStyle = '#3e5e40';
    ctx.lineWidth = LINE * 2.5;
    ctx.beginPath();
    ctx.moveTo(x, VEIN.bottom);
    ctx.lineTo(x, -0.33);
    ctx.stroke();
    ctx.lineWidth = LINE;
    ctx.strokeStyle = INK;
    // The pore at the tip: a little dark mouth, bulging as the pressure builds.
    ctx.fillStyle = '#2a3a2c';
    ctx.beginPath();
    ctx.ellipse(x, -0.34, 0.018 + v.p * 0.01, 0.012 + v.p * 0.008, 0, 0, Math.PI * 2);
    ctx.fill();
    // A bead sitting on it, growing with the pressure.
    if (v.p > 0.3 && v.burst <= 0) drawBead(ctx, x, -0.375, 0.006 + v.p * 0.022);
    if (v.burst > 0) {
      // SPLURT: spray everywhere.
      ctx.fillStyle = '#8ccbe6';
      for (let s = 0; s < 6; s++) {
        const a = Math.PI * (1.1 + s * 0.16);
        const r = (0.9 - v.burst) * 0.3;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * r, -0.3 + Math.sin(a) * r * 0.6, 0.015, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  });
  ctx.restore();
}

/** A water bead hanging (or falling), with a shine. */
function drawBead(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  ctx.lineWidth = LINE;
  ctx.strokeStyle = INK;
  ctx.fillStyle = 'rgba(160, 215, 240, 0.9)';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y + r * 0.35, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- 3. Overnight maintenance (D1 repair) ----

/** The holes in the photosystem board: three rows of three. */
const HOLE_X = [-0.48, 0, 0.48] as const;
const HOLE_Y = [0.17, -0.09, -0.35] as const;
const HOLE_RX = 0.13;
const HOLE_RY = 0.04;
/** How high a part pops up out of its hole. */
const RISE = 0.17;
/** Seconds from nine PM to sunrise. */
const SHIFT = 32;
/** Cracked parts to whack by sunrise. */
const WHACK_NEED = 35;
/** What whacking a brand-new part costs. */
const NEW_COST = 3;

interface Hole {
  x: number;
  y: number;
  /** What's in it: nothing, a cracked D1, or a brand-new one (leave it be). */
  kind: 'none' | 'cracked' | 'new';
  /** Seconds since it started up, and how long it stays up before ducking back down. */
  age: number;
  stay: number;
  /** Seconds since it got whacked (it's squashed and sinking), or -1. */
  hit: number;
}

/** 0 (down in its hole) to 1 (all the way up). */
function holeLift(h: Hole): number {
  if (h.kind === 'none') return 0;
  if (h.hit >= 0) return Math.max(0, 1 - h.hit / 0.18);
  const up = Math.min(1, h.age / 0.12);
  const down = Math.min(1, Math.max(0, (h.stay - h.age) / 0.12));
  return Math.min(up, down);
}

/**
 * Overnight maintenance, as whack-a-mole: sunlight wears out a protein at the heart of
 * photosystem II (D1) all day, and plants pull the broken ones out and put new ones in
 * all night. Cracked D1s pop up out of the board; whack them before they duck back down.
 * Brand-new ones pop up too: leave those alone. Whack enough by sunrise.
 */
export function repairCloseUp(): { spec: CloseUpSpec; done: () => boolean } {
  let holes: Hole[] = [];
  let pops: Pop[] = [];
  let whacked = 0;
  let combo = 0;
  let t = 0;
  let started = false;
  let nextUp = 0.3;
  let shake = 0;
  let mallet = { x: 0.3, y: -0.1, swing: 1 };
  let result: 'win' | 'sunrise' | null = null;
  let resultAt = 0;
  let won = false;
  let close: () => void = () => undefined;

  const reset = (): void => {
    holes = HOLE_Y.flatMap((y) =>
      HOLE_X.map((x) => ({ x, y, kind: 'none' as const, age: 0, stay: 0, hit: -1 })),
    );
    pops = [];
    whacked = 0;
    combo = 0;
    t = 0;
    started = false;
    nextUp = 0.3;
    result = null;
  };
  reset();

  const pop = (text: string, x: number, y: number, bad = false): void => {
    pops.push({ text, x, y, age: 0, bad });
  };

  /** Something pops up out of a free hole: mostly cracked parts, now and then a new one. */
  const popUp = (): void => {
    const free = holes.filter((h) => h.kind === 'none');
    const h = free[Math.floor(Math.random() * free.length)];
    if (!h) return;
    const busy = clamp(t / SHIFT, 0, 1);
    h.kind = t > 2 && Math.random() < 0.22 + busy * 0.1 ? 'new' : 'cracked';
    h.age = 0;
    h.hit = -1;
    // They duck back down quicker as the night goes on. (Before the first whack, the
    // first one waits.)
    h.stay = started ? 1.15 - busy * 0.5 + Math.random() * 0.25 : 999;
  };

  const whack = (x: number, y: number): void => {
    mallet = { x, y, swing: 0 };
    if (result) return;
    const h = holes.find(
      (k) =>
        k.kind !== 'none' &&
        k.hit < 0 &&
        holeLift(k) > 0.3 &&
        Math.abs(x - k.x) < HOLE_RX + 0.03 &&
        y > k.y - 0.06 &&
        y < k.y + RISE * holeLift(k) + 0.08,
    );
    if (!h) {
      audio.play('click', { pitch: 0.5, volume: 0.4 });
      combo = 0;
      return;
    }
    if (!started) {
      started = true;
      h.stay = 0;
    }
    h.hit = 0;
    if (h.kind === 'new') {
      whacked = Math.max(0, whacked - NEW_COST);
      combo = 0;
      shake = 0.35;
      audio.play('bonk', { pitch: 0.8 });
      pop(`that one was new! -${NEW_COST}`, h.x, h.y + 0.24, true);
      return;
    }
    whacked++;
    combo++;
    audio.play('bonk', { pitch: 1.4 + Math.min(combo, 8) * 0.08, volume: 0.7 });
    audio.play('pop', { pitch: 1.2, volume: 0.5 });
    pop(combo >= 3 ? `combo x${combo}!` : 'WHACK!', h.x, h.y + 0.24);
  };

  const spec: CloseUpSpec = {
    title: 'Overnight maintenance',
    size: SIZE,
    drawing: repairRoom(),
    hideCursor: true,
    onOpen: (view) => (close = () => view.close()),
    animate: (ctx, dt, time) => {
      if (!result) {
        if (started) t += dt;
        // Before the first whack, just the one to get started.
        if (started || holes.every((k) => k.kind === 'none')) nextUp -= dt;
        if (nextUp <= 0) {
          const busy = clamp(t / SHIFT, 0, 1);
          popUp();
          if (Math.random() < 0.3 + busy * 0.4) popUp();
          nextUp = 0.55 - busy * 0.22 + Math.random() * 0.2;
        }
        if (whacked >= WHACK_NEED) {
          result = 'win';
          won = true;
          resultAt = time;
          audio.play('solve');
          window.setTimeout(() => close(), 2000);
        } else if (t >= SHIFT) {
          result = 'sunrise';
          resultAt = time;
          audio.play('bonk');
        }
      } else if (result === 'sunrise' && time - resultAt > 2.6) reset();
      for (const h of holes) {
        if (h.kind === 'none') continue;
        h.age += dt;
        if (h.hit >= 0) h.hit += dt;
        if ((h.hit < 0 && h.age > h.stay) || h.hit > 0.4) {
          // Got away (or got whacked): back down, empty.
          h.kind = 'none';
        }
      }
      shake = Math.max(0, shake - dt);
      mallet.swing = Math.min(1, mallet.swing + dt * 7);
      for (const p of pops) p.age += dt;
      pops = pops.filter((p) => p.age < 0.9);

      ctx.save();
      if (shake > 0) ctx.translate(Math.sin(time * 70) * shake * 0.03, 0);
      drawNightBar(ctx, t / SHIFT);
      for (const h of holes) drawHole(ctx, h, time);
      for (const p of pops) {
        ctx.globalAlpha = 1 - p.age / 0.9;
        write(ctx, p.text, p.x, p.y + p.age * 0.1, 0.052, p.bad ? '#ff9a8a' : '#f8f0a0');
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      cornerPlate(ctx, `Whacked: ${Math.min(whacked, WHACK_NEED)}/${WHACK_NEED}`);
      bottomPlate(
        ctx,
        result === 'win'
          ? 'All whacked! Green Energy wakes up to a brand-new photosystem.'
          : result === 'sunrise'
            ? 'The sun is up, and half of it is still cracked. Try again...'
            : started
              ? 'whack the cracked ones! (not the new ones)'
              : 'whack the cracked D1s as they pop up. Leave the shiny new ones be!',
        result === 'sunrise',
      );
      drawMallet(ctx, mallet.x, mallet.y, mallet.swing);
    },
    drag: {
      canGrab: (x, y) => {
        mallet.x = x;
        mallet.y = y;
        return null;
      },
      down: (x, y) => {
        whack(x, y);
        return false;
      },
      move: () => undefined,
      up: () => undefined,
    },
    items: [],
  };
  if (import.meta.env.DEV) {
    Object.assign(window, {
      __repair: {
        /** Whacks every cracked part that's up (never a new one). */
        whackAll: () => {
          for (const h of holes) {
            if (h.kind === 'cracked' && h.hit < 0 && holeLift(h) > 0.3) whack(h.x, h.y + 0.08);
          }
        },
        state: () => ({ t, whacked, result, up: holes.filter((h) => h.kind !== 'none').length }),
      },
    });
  }
  return { spec, done: () => won };
}

/** Canvas pixels per close-up unit for the pencilled sprites (the card's own density). */
const SPRITE_PX = 720;
/** Close-up units per D1 drawing unit (so a D1 body is about 0.24 across). */
const D1_SCALE = 0.235 / D1_BODY[0];

/** The board and its holes, pencilled into the card's backdrop (they don't move). */
function repairRoom(): (pen: DecalPen) => void {
  const room = nightRoom();
  return (pen) => {
    room(pen);
    const board = new Path2D();
    board.roundRect(-0.78, -0.5, 1.56, 0.86, 0.06);
    pen.solid(board, '#5a8a50');
    // Thylakoid stripes across it.
    for (const y of [-0.4, -0.15, 0.1, 0.3]) {
      const band = new Path2D();
      band.roundRect(-0.74, y - 0.012, 1.48, 0.024, 0.012);
      pen.solid(band, '#6e9e60', false);
    }
    for (const y of HOLE_Y) {
      for (const x of HOLE_X) {
        const hole = new Path2D();
        hole.ellipse(x, y, HOLE_RX, HOLE_RY, 0, 0, Math.PI * 2);
        pen.solid(hole, '#26301f');
      }
    }
    pen.text('PHOTOSYSTEM II', 0.56, -0.46, 0.032);
  };
}

/** The pencilled pictures this game moves about, drawn once (pencilling isn't free). */
interface RepairSprites {
  d1: Record<'worn' | 'fresh' | 'wornHit' | 'freshHit', HTMLCanvasElement>;
  lip: HTMLCanvasElement;
  mallet: HTMLCanvasElement;
}
let sprites: RepairSprites | null = null;

function repairSprites(): RepairSprites {
  if (sprites) return sprites;
  const d1Px = SPRITE_PX * D1_SCALE;
  const d1 = (fresh: boolean, hit: boolean): HTMLCanvasElement =>
    decalCanvas(1.2, d1Drawing(fresh, hit), 'shapes', d1Px);
  // The front lip of a hole: a crescent along its near edge.
  const lip = decalCanvas(
    [0.32, 0.1],
    (pen) => {
      const p = new Path2D();
      p.ellipse(0, 0, HOLE_RX + 0.008, HOLE_RY + 0.014, 0, Math.PI, Math.PI * 2);
      p.ellipse(0, 0, HOLE_RX, HOLE_RY, 0, Math.PI * 2, Math.PI, true);
      p.closePath();
      pen.solid(p, '#6e9e60');
    },
    'shapes',
    SPRITE_PX,
  );
  // The mallet, its head at the origin and its handle out to the right.
  const mallet = decalCanvas(
    [0.5, 0.5],
    (pen) => {
      const handle = new Path2D();
      handle.roundRect(0.02, -0.013, 0.21, 0.026, 0.01);
      pen.solid(handle, '#d8b07a');
      const head = new Path2D();
      head.roundRect(-0.04, -0.065, 0.08, 0.13, 0.016);
      pen.solid(head, '#d8604e');
      for (const y of [-0.065, 0.047]) {
        const band = new Path2D();
        band.roundRect(-0.04, y, 0.08, 0.018, 0.006);
        pen.solid(band, '#efd8b0');
      }
    },
    'shapes',
    SPRITE_PX,
  );
  sprites = {
    d1: {
      worn: d1(false, false),
      fresh: d1(true, false),
      wornHit: d1(false, true),
      freshHit: d1(true, true),
    },
    lip,
    mallet,
  };
  return sprites;
}

/**
 * Draws a pencilled sprite (made `pxPerUnit` pixels per its own unit, centred on its
 * origin) with that origin at (x, y), `scale` close-up units per its unit, in this y-up
 * card. Images are y-down, so it's flipped back.
 */
function blit(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  x: number,
  y: number,
  pxPerUnit: number,
  scale = 1,
  squashY = 1,
  rotation = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(scale / pxPerUnit, (-scale * squashY) / pxPerUnit);
  ctx.drawImage(image, -image.width / 2, -image.height / 2);
  ctx.restore();
}

/** A hole, and whatever's popping out of it. */
/** How far below the hole's middle a D1's bottom sits when it's all the way up. */
const SINK = HOLE_RY + 0.02;

function drawHole(ctx: CanvasRenderingContext2D, h: Hole, t: number): void {
  const { x, y } = h;
  const art = repairSprites();
  const lift = holeLift(h);
  if (lift > 0) {
    // Clipped to above the hole's middle, plus its inside, so it comes up out of it.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 0.3, y, 0.6, 0.6);
    ctx.ellipse(x, y, HOLE_RX, HOLE_RY, 0, Math.PI, Math.PI * 2);
    ctx.clip();
    const fresh = h.kind === 'new';
    const hit = h.hit >= 0;
    const image = art.d1[fresh ? (hit ? 'freshHit' : 'fresh') : hit ? 'wornHit' : 'worn'];
    // Its bottom stays down the hole, behind the front lip, even when it's all the way up.
    const feet = y - SINK - (1 - lift) * (D1_BODY[1] * D1_SCALE + 0.04);
    // Fresh ones bob, a bit, for joy.
    const bob = fresh && !hit ? Math.abs(Math.sin(t * 8 + x * 7)) * 0.008 : 0;
    const squash = hit ? 0.6 : 1;
    // The drawing's origin sits this far above its feet.
    const above = -D1_GROUND * D1_SCALE * squash;
    blit(ctx, image, x, feet + bob + above, SPRITE_PX * D1_SCALE, D1_SCALE, squash);
    ctx.restore();
  }
  blit(ctx, art.lip, x, y, SPRITE_PX);
  const top = y - SINK + D1_BODY[1] * D1_SCALE * lift;
  if (h.kind === 'new' && h.hit < 0 && lift > 0.5 && Math.sin(t * 5 + x * 9) > -0.2) {
    write(ctx, '✦', x + 0.11, top - 0.02, 0.04, '#fff2a0');
    write(ctx, '✦', x - 0.115, top - 0.07, 0.026, '#fff2a0');
  }
  if (h.hit >= 0) {
    for (let k = 0; k < 3; k++) {
      const a = t * 8 + (k * Math.PI * 2) / 3;
      write(ctx, '★', x + Math.cos(a) * 0.09, y + 0.15 + Math.sin(a) * 0.02, 0.034, '#fff2a0');
    }
  }
}

/** The maintenance mallet, at the pointer; it swings down when you click. */
function drawMallet(ctx: CanvasRenderingContext2D, x: number, y: number, swing: number): void {
  // Raised and tilted back at rest; slammed flat on a click.
  const angle = 0.55 - 0.75 * Math.sin(Math.min(1, swing) * Math.PI * 0.5);
  blit(ctx, repairSprites().mallet, x, y, SPRITE_PX, 1, 1, -angle);
}
