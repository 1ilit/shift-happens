import { audio } from '../../audio/audio';
import { ellipse, type DecalPen } from '../../render/blob/blob-decals';
import { GARY_DRY_LOOK, GARY_LOOK } from '../../render/blob/cell-look';
import { portrait } from '../../render/blob/portrait';
import type { CloseUpSpec } from '../close-up';
import { FONT, mossCap, place, rect, ring, wonky, wonkyShape, write } from './draw';

/**
 * Reviving Gary, up close: the seep drips from three points on the rock, and Gary (a
 * dried-up crumb) has to be under each drop when it lands. Slide him left and right.
 * Every drop he soaks up, he puffs up a little more; seven and he's back.
 */

const SIZE = [2.0, 1.36] as const;
const TIPS = [-0.62, -0.05, 0.5] as const;
const TIP_Y = 0.42;
const FLOOR = -0.5;
const GARY_Y = -0.4;
const NEEDED = 7;
/** Model units per second², for falling drops. */
const GRAVITY = 2.6;

interface Drop {
  x: number;
  y: number;
  speed: number;
  /** Seconds left forming at the tip before it lets go. */
  forming: number;
}

interface Splash {
  x: number;
  age: number;
}

export function dripCatchCloseUp(): { spec: CloseUpSpec; revived: () => boolean } {
  const dry = portrait(GARY_DRY_LOOK);
  const wet = portrait(GARY_LOOK);
  const drops: Drop[] = [];
  const splashes: Splash[] = [];
  let garyX = 0;
  let targetX = 0;
  let caught = 0;
  let swell = 0;
  let nextDrop = 0.8;
  let done = false;
  let revived = false;
  let close: () => void = () => undefined;

  const size = (): number => 0.3 + (caught / NEEDED) * 0.16 + swell * 0.05;

  const spawn = (): void => {
    const tip = TIPS[Math.floor(Math.random() * TIPS.length)] ?? 0;
    // Faster and more often as he fills up.
    drops.push({ x: tip, y: TIP_Y, speed: 0, forming: 0.75 - caught * 0.05 });
    nextDrop = Math.max(0.55, 1.5 - caught * 0.14) + Math.random() * 0.5;
  };

  const finish = async (): Promise<void> => {
    done = true;
    audio.play('solve');
    await new Promise((resolve) => window.setTimeout(resolve, 900));
    revived = true;
    close();
  };

  const spec: CloseUpSpec = {
    title: 'The drip',
    size: SIZE,
    drawing: drawSeep,
    onOpen: (view) => (close = () => view.close()),
    animate: (ctx, dt, t) => {
      garyX += (targetX - garyX) * Math.min(1, dt * 12);
      swell = Math.max(0, swell - dt * 3);
      if (!done) {
        nextDrop -= dt;
        if (nextDrop <= 0) spawn();
      }
      const s = size();
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        if (!d) continue;
        if (d.forming > 0) {
          d.forming -= dt;
          continue;
        }
        d.speed += GRAVITY * dt;
        d.y -= d.speed * dt;
        // Soaked up by Gary?
        if (
          !done &&
          d.y < GARY_Y + s * 0.3 &&
          d.y > GARY_Y - s * 0.2 &&
          Math.abs(d.x - garyX) < s * 0.42
        ) {
          drops.splice(i, 1);
          caught++;
          swell = 1;
          audio.play('slurp', { pitch: 1.3 + caught * 0.08, volume: 0.6 });
          if (caught >= NEEDED) void finish();
          continue;
        }
        if (d.y < FLOOR) {
          drops.splice(i, 1);
          splashes.push({ x: d.x, age: 0 });
          audio.play('drip', { pitch: 0.7 + Math.random() * 0.2 });
        }
      }

      // The drops: swelling at the tip, then falling.
      for (const d of drops) {
        const grow = d.forming > 0 ? Math.max(0.25, 1 - d.forming / 0.75) : 1;
        drawDrop(ctx, d.x, d.y - (d.forming > 0 ? grow * 0.03 : 0), grow, d.forming > 0 ? 1 : 1.3);
      }
      for (let i = splashes.length - 1; i >= 0; i--) {
        const sp = splashes[i];
        if (!sp) continue;
        sp.age += dt;
        if (sp.age > 0.8) splashes.splice(i, 1);
        ring(
          ctx,
          sp.x,
          FLOOR - 0.02,
          sp.age * 0.3,
          sp.age * 0.08,
          `rgba(220, 245, 255, ${0.8 - sp.age})`,
          3,
        );
      }

      // Gary: a crumb, puffing up with every drop; awake at the end.
      const bob = done ? Math.sin(t * 8) * 0.01 : 0;
      place(ctx, done ? wet : dry, garyX, GARY_Y + s * 0.2 + bob, s * 1.25);
      if (!done)
        write(
          ctx,
          'z',
          garyX + s * 0.5,
          GARY_Y + s * 0.55 + Math.sin(t * 1.5) * 0.03,
          0.07,
          '#f6efe2',
        );
      drawMeter(ctx, caught);
    },
    drag: {
      canGrab: (_x, y) => (done || y > 0.1 ? null : 'Gary'),
      down: (x, y) => {
        if (done || y > 0.1) return false;
        targetX = clampX(x);
        return true;
      },
      move: (x) => (targetX = clampX(x)),
      up: () => undefined,
    },
    items: [],
  };
  return { spec, revived: () => revived };
}

function clampX(x: number): number {
  return Math.max(-0.82, Math.min(0.82, x));
}

function drawDrop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  grow: number,
  stretch: number,
): void {
  const r = 0.035 * grow;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, stretch);
  ctx.fillStyle = 'rgba(170, 225, 240, 0.95)';
  ctx.strokeStyle = '#241d2c';
  ctx.lineWidth = 0.008;
  ctx.beginPath();
  ctx.moveTo(0, r * 2.1);
  ctx.bezierCurveTo(r * 0.5, r * 1.1, r, r * 0.6, r, 0);
  ctx.arc(0, 0, r, 0, Math.PI, true);
  ctx.bezierCurveTo(-r, r * 0.6, -r * 0.5, r * 1.1, 0, r * 2.1);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.ellipse(-r * 0.35, r * 0.1, r * 0.2, r * 0.35, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * How hydrated he is: a small paper plate in the top-left corner, like the rest of the
 * UI (cream, a pencil edge): "Hydration: 2/7" and a drop.
 */
function drawMeter(ctx: CanvasRenderingContext2D, caught: number): void {
  const INK = '#241d2c';
  const text = `Hydration: ${Math.min(caught, NEEDED)}/${NEEDED}`;
  const [x0, cy, h, pad, size] = [-0.96, 0.6, 0.1, 0.03, 0.048];
  // The drop sits just after the count, its middle level with the text's.
  const r = 0.01;
  ctx.save();
  ctx.font = `700 ${size}px ${FONT}`;
  const textW = ctx.measureText(text).width;
  ctx.restore();
  const gap = 0.018;
  const w = pad + textW + gap + r * 2 + pad;
  ctx.save();
  ctx.fillStyle = '#f3eee2';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 0.007;
  ctx.beginPath();
  ctx.roundRect(x0, cy - h / 2, w, h, 0.025);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  const textY = cy - 0.003;
  write(ctx, text, x0 + pad, textY, size, INK, 'left');
  // A teardrop's middle is above its belly (it runs from -r up to 2.3 r): lift it to match.
  drawTear(ctx, x0 + pad + textW + gap + r, textY - r * 0.65, r, true);
}

/** A teardrop, point up, `r` model units round at its belly (y up). */
function drawTear(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  full: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, r * 2.3);
  ctx.bezierCurveTo(r * 0.5, r * 1.2, r, r * 0.6, r, 0);
  ctx.arc(0, 0, r, 0, Math.PI, true);
  ctx.bezierCurveTo(-r, r * 0.6, -r * 0.5, r * 1.2, 0, r * 2.3);
  ctx.closePath();
  ctx.lineWidth = 0.006;
  ctx.strokeStyle = '#241d2c';
  if (full) {
    ctx.fillStyle = '#7cc8e6';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, r * 0.15, r * 0.22, r * 0.38, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(36, 29, 44, 0.08)';
    ctx.fill();
    ctx.setLineDash([0.012, 0.009]);
    ctx.globalAlpha = 0.55;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * The seep's rock face across the top, a fringe of moss growing over its lip with
 * three wet tips poking through, and the puddle below, ringed with wonky stones in the
 * cave's own purples, the bigger ones capped in moss that hugs their tops.
 */
function drawSeep(pen: DecalPen): void {
  let seed = 913;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const MOSS = '#6a9a58';
  const MOSS_LIT = '#93c070';
  const STONES = ['#7a6a7c', '#8a7a86', '#6a5c6e', '#958590'];
  pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#2a2030', false);

  // The rock face; its lip, as a line of points.
  const lipY = (x: number): number => 0.5 + Math.sin(x * 9) * 0.03;
  const lip: [number, number][] = [];
  for (let x = 1.0; x >= -1.0001; x -= 0.025) {
    const tip = TIPS.find((t) => Math.abs(t - x) < 0.013);
    lip.push([x, tip !== undefined ? TIP_Y + 0.02 : lipY(x)]);
  }
  const rock = new Path2D();
  rock.moveTo(-1.0, 0.68);
  rock.lineTo(1.0, 0.68);
  for (const [x, y] of lip) rock.lineTo(x, y);
  rock.closePath();
  pen.solid(rock, '#5d4c5c');

  // Moss growing over the lip between the tips: a band hugging the edge, lumpy along
  // its bottom, with strands hanging off it here and there.
  const gaps = [-1.0, ...TIPS, 1.0];
  for (let g = 0; g < gaps.length - 1; g++) {
    const x0 = (gaps[g] ?? 0) + (g === 0 ? 0 : 0.07);
    const x1 = (gaps[g + 1] ?? 0) - (g === gaps.length - 2 ? 0 : 0.07);
    if (x1 - x0 < 0.08) continue;
    const moss = new Path2D();
    const steps = Math.ceil((x1 - x0) / 0.02);
    for (let k = 0; k <= steps; k++) {
      const x = x0 + ((x1 - x0) * k) / steps;
      const y = lipY(x) + 0.03 + Math.sin(k * 1.7) * 0.006;
      if (k === 0) moss.moveTo(x, y);
      else moss.lineTo(x, y);
    }
    for (let k = steps; k >= 0; k--) {
      const x = x0 + ((x1 - x0) * k) / steps;
      const ends = Math.min(1, (k / steps) * 6, ((steps - k) / steps) * 6);
      const hang = rand() < 0.18 ? 0.03 + rand() * 0.03 : 0.008 + rand() * 0.01;
      moss.lineTo(x, lipY(x) - hang * ends);
    }
    moss.closePath();
    pen.solid(moss, MOSS);
    // A lighter top, where the light from the pool catches it.
    for (let x = x0 + 0.04; x < x1 - 0.04; x += 0.07 + rand() * 0.05)
      pen.solid(ellipse(x, lipY(x) + 0.018, 0.02, 0.006), MOSS_LIT, false);
  }
  // Each tip: a little hanging teardrop, about to let go.
  for (const x of TIPS) {
    const r = 0.016;
    const y = TIP_Y + 0.005;
    const bead = new Path2D();
    bead.moveTo(x, y + r * 1.8);
    bead.bezierCurveTo(x + r * 0.5, y + r * 1.1, x + r, y + r * 0.6, x + r, y);
    bead.arc(x, y, r, 0, Math.PI, true);
    bead.bezierCurveTo(x - r, y + r * 0.6, x - r * 0.5, y + r * 1.1, x, y + r * 1.8);
    pen.solid(bead, '#aee1f0');
  }

  // The puddle, on a ring of damp ground.
  const [px, py, rx, ry] = [0, FLOOR - 0.05, 0.84, 0.11];
  pen.solid(wonky(px, py, rx + 0.05, ry + 0.04, rand, 0.04), '#3a3040', false);
  pen.solid(ellipse(px, py, rx, ry), '#3f8c8a');
  pen.solid(ellipse(px - 0.04, py + 0.01, rx * 0.86, ry * 0.62), '#6fb3b0', false);
  pen.solid(ellipse(px - 0.3, py + 0.02, 0.12, 0.016), '#bfe8e6', false);

  // Stones all round its rim: big and small, bunched here and there.
  let a = 0;
  while (a < Math.PI * 2) {
    const big = rand() < 0.3;
    const r = big ? 0.055 + rand() * 0.035 : 0.022 + rand() * 0.025;
    const x = px + Math.cos(a) * (rx + (rand() - 0.4) * 0.03);
    const y = py + Math.sin(a) * (ry + (rand() - 0.4) * 0.02);
    const shade = STONES[Math.floor(rand() * STONES.length)] ?? '#8a7a86';
    const stone = wonkyShape(x, y, r * (1 + rand() * 0.5), r * (0.6 + rand() * 0.25), rand, 0.3);
    pen.solid(stone.path, shade);
    // The bigger ones have moss growing over their tops.
    if (r > 0.045 && rand() < 0.7) {
      pen.solid(mossCap(stone.edge, 0.35 + rand() * 0.15, rand), MOSS);
      pen.solid(ellipse(x - r * 0.25, y + r * 0.4, r * 0.2, r * 0.07), MOSS_LIT, false);
    }
    a += rand() < 0.15 ? 0.3 + rand() * 0.25 : 0.12 + rand() * 0.16 + r;
  }
}
