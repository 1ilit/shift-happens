import { audio } from '../../audio/audio';
import { circle, ellipse, type DecalPen } from '../../render/blob/blob-decals';
import { GARY_DRY_LOOK, GARY_LOOK } from '../../render/blob/cell-look';
import { portrait } from '../../render/blob/portrait';
import type { CloseUpSpec } from '../close-up';
import { place, rect, ring, write } from './draw';

/**
 * Reviving Gary, up close: the seep drips from three points on the rock, and Gary (a
 * dried-up crumb) has to be under each drop when it lands. Slide him left and right.
 * Every drop he soaks up, he puffs up a little more; six and he's back.
 */

const SIZE = [2.0, 1.36] as const;
const TIPS = [-0.62, -0.05, 0.5] as const;
const TIP_Y = 0.42;
const FLOOR = -0.5;
const GARY_Y = -0.4;
const NEEDED = 6;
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

/** How hydrated he is, in the corner. */
function drawMeter(ctx: CanvasRenderingContext2D, caught: number): void {
  write(
    ctx,
    caught >= NEEDED ? 'Gary: hydrated!' : 'Gary: hydrated',
    -0.92,
    0.6,
    0.065,
    '#f6efe2',
    'left',
  );
  for (let k = 0; k < NEEDED; k++) {
    ctx.save();
    ctx.fillStyle = k < caught ? '#8fd4e8' : 'rgba(246, 239, 226, 0.25)';
    ctx.strokeStyle = '#f6efe2';
    ctx.lineWidth = 0.005;
    ctx.beginPath();
    ctx.arc(-0.4 + k * 0.08, 0.6, 0.025, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/** The seep's rock face across the top, three wet tips, and the puddle below. */
function drawSeep(pen: DecalPen): void {
  pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#2a2030', false);
  const rock = new Path2D();
  rock.moveTo(-1.0, 0.68);
  rock.lineTo(1.0, 0.68);
  rock.lineTo(1.0, 0.5);
  for (let x = 1.0; x >= -1.0; x -= 0.05) {
    const tip = TIPS.find((t) => Math.abs(t - x) < 0.026);
    rock.lineTo(x, tip !== undefined ? TIP_Y + 0.02 : 0.5 + Math.sin(x * 9) * 0.03);
  }
  rock.closePath();
  pen.solid(rock, '#5d4c5c');
  for (const x of TIPS) pen.solid(circle(x, TIP_Y + 0.04, 0.02), '#8fd4e8', false);
  pen.solid(ellipse(0, FLOOR - 0.04, 0.95, 0.12), '#3f8c8a');
  pen.solid(ellipse(0, FLOOR - 0.03, 0.85, 0.08), '#6fb3b0', false);
  pen.solid(ellipse(-0.85, -0.58, 0.14, 0.06), '#8a7f88');
  pen.solid(ellipse(0.88, -0.6, 0.12, 0.05), '#8a7f88');
}
