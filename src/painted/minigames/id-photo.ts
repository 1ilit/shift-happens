import { audio } from '../../audio/audio';
import { ellipse, type DecalPen } from '../../render/blob/blob-decals';
import { PLAYER_BLINK_LOOK, PLAYER_LOOK } from '../../render/blob/cell-look';
import { portrait } from '../../render/blob/portrait';
import type { IdPhoto } from '../cast';
import type { CloseUpSpec } from '../close-up';
import type { SceneApi } from '../scene-api';
import { FONT, rect, ring } from './draw';

/**
 * The ID photo, up close: looking down into the still pool through HR's viewfinder.
 * The water keeps getting disturbed (a bubble, the grazer's wake, a speck landing) and
 * the blob keeps blinking. Press the shutter when the water's calm and his eye is open.
 * Clicking the water yourself only makes it worse.
 */

const SIZE = [2.0, 1.36] as const;
/** The viewfinder: where his reflection sits. */
const FACE = { x: -0.1, y: 0.0, size: 0.8 } as const;
const SHUTTER = [0.86, -0.32] as const;
/** Calm needed for a good photo (0..1). */
const STILL_ENOUGH = 0.78;

interface Ring {
  x: number;
  y: number;
  age: number;
  strength: number;
}

export function idPhotoCloseUp(api: SceneApi): { spec: CloseUpSpec; result: () => IdPhoto | null } {
  const open = portrait(PLAYER_LOOK);
  const shut = portrait(PLAYER_BLINK_LOOK);
  const rings: Ring[] = [];
  let unrest = 1.2;
  let nextBlink = 1.4;
  let blinkLeft = 0;
  let nextBother = 2.2;
  let flash = 0;
  let frozen: { calm: number; blink: boolean; time: number } | null = null;
  let tries = 0;
  let result: IdPhoto | null = null;
  let time = 0;

  const disturb = (x: number, y: number, strength: number): void => {
    rings.push({ x, y, age: 0, strength });
    unrest = Math.min(1.6, unrest + strength * 0.75);
  };

  const shoot = async (view: { close(): void }): Promise<void> => {
    if (frozen) return;
    tries++;
    const calm = Math.max(0, 1 - unrest);
    frozen = { calm, blink: blinkLeft > 0, time };
    flash = 1;
    audio.play('shutter');
    const kind: IdPhoto =
      calm < 0.45 ? 'soup' : frozen.blink ? 'blink' : calm >= STILL_ENOUGH ? 'good' : 'soup';
    await new Promise((resolve) => window.setTimeout(resolve, 700));
    if (kind === 'good') {
      audio.play('solve');
      await api.say([
        {
          who: 'narrator',
          text: 'Click. Still water. Eye open. A small blue blob, looking hopeful.',
        },
        { who: 'hr', text: "(from very far away) Oh, that's lovely! Very employable!" },
      ]);
      result = 'good';
      view.close();
      return;
    }
    const lines =
      kind === 'blink'
        ? [
            {
              who: 'narrator' as const,
              text: 'Click. Perfectly still water. You, perfectly mid-blink.',
            },
            { who: 'hr' as const, text: '(from very far away) Ooh. Very... restful.' },
          ]
        : [
            { who: 'narrator' as const, text: 'Click. The ripples turn you into soup.' },
            { who: 'hr' as const, text: '(from very far away) Is that a face? Is that a lunch?' },
          ];
    await api.say(lines);
    if (tries >= 4) {
      await api.say([
        { who: 'hr', text: "We'll go with that one, sweetie. The line's getting long." },
      ]);
      result = kind;
      view.close();
      return;
    }
    const pick = await api.choose({ who: 'hr', text: 'Keep it, or try again?' }, [
      'Keep it',
      'Try again',
    ]);
    if (pick === 0) {
      result = kind;
      view.close();
      return;
    }
    frozen = null;
    unrest = 0.9;
  };

  const spec: CloseUpSpec = {
    title: 'ID photo: the still pool',
    size: SIZE,
    drawing: drawPool,
    animate: (ctx, dt, t) => {
      time = t;
      if (!frozen) {
        // The water settles by itself, unless something bothers it.
        unrest = Math.max(0, unrest - dt * 0.36);
        nextBother -= dt;
        if (nextBother <= 0) {
          // Calm never lasts long: be quick on the shutter.
          nextBother = 1.7 + Math.random() * 0.6;
          const x = POOL.x + (Math.random() - 0.5) * 1.0;
          const y = POOL.y + (Math.random() - 0.5) * 0.6;
          disturb(x, y, 0.8 + Math.random() * 0.2);
        }
        // He blinks every so often (a bit more when nervous).
        nextBlink -= dt;
        if (blinkLeft > 0) blinkLeft -= dt;
        if (nextBlink <= 0) {
          blinkLeft = 0.24;
          nextBlink = 1.1 + Math.random() * 2.2;
        }
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        if (!r) continue;
        if (!frozen) r.age += dt;
        if (r.age > 2) rings.splice(i, 1);
      }

      const shown = frozen ?? { calm: Math.max(0, 1 - unrest), blink: blinkLeft > 0, time: t };
      drawReflection(ctx, shown.blink ? shut : open, 1 - shown.calm, shown.time);
      for (const r of rings) {
        ring(
          ctx,
          r.x,
          r.y,
          r.age * 0.32,
          r.age * 0.16,
          `rgba(240, 252, 255, ${Math.max(0, 0.7 - r.age * 0.35) * r.strength})`,
          2.4,
        );
      }
      drawViewfinder(ctx, Math.max(0, 1 - unrest), frozen !== null);
      if (flash > 0) {
        flash = Math.max(0, flash - dt * 2.2);
        ctx.fillStyle = `rgba(255, 255, 255, ${flash})`;
        ctx.fillRect(-SIZE[0] / 2, -SIZE[1] / 2, SIZE[0], SIZE[1]);
      }
    },
    drag: {
      // Poking the water: a ripple (it doesn't help).
      down: (x, y) => {
        if (frozen || Math.hypot(x - SHUTTER[0], y - SHUTTER[1]) < 0.16) return false;
        disturb(x, y, 0.8);
        audio.play('plop', { pitch: 0.9 + Math.random() * 0.3 });
        return false;
      },
      move: () => undefined,
      up: () => undefined,
    },
    items: [
      {
        id: 'shutter',
        label: 'Take the photo',
        at: SHUTTER,
        radius: [0.14, 0.14],
        active: () => !frozen,
        use: (view) => shoot(view),
      },
    ],
  };
  return { spec, result: () => result };
}

/** His reflection, slid about row by row the more the water moves. */
function drawReflection(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  unrest: number,
  t: number,
): void {
  const { x, y, size } = FACE;
  const rows = 36;
  const h = size / rows;
  const amp = Math.min(1, unrest) * 0.09;
  ctx.save();
  ctx.globalAlpha = 0.86;
  for (let k = 0; k < rows; k++) {
    const dx = Math.sin(k * 0.5 + t * 6) * amp + Math.sin(k * 1.7 - t * 9) * amp * 0.4;
    const sy = (k / rows) * image.height;
    const top = y + size / 2 - k * h;
    ctx.save();
    ctx.translate(x - size / 2 + dx, top);
    ctx.scale(1, -1);
    ctx.drawImage(image, 0, sy, image.width, image.height / rows + 1, 0, 0, size, h * 1.02);
    ctx.restore();
  }
  ctx.restore();
}

/** Corner brackets, the stillness meter, and the shutter button. */
function drawViewfinder(ctx: CanvasRenderingContext2D, calm: number, frozen: boolean): void {
  const { x, y, size } = FACE;
  const half = size / 2 - 0.02;
  ctx.save();
  ctx.strokeStyle = calm >= STILL_ENOUGH ? '#2f7a3a' : '#f6efe2';
  ctx.lineWidth = 0.014;
  ctx.lineCap = 'round';
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + sx * half, y + sy * (half - 0.08));
      ctx.lineTo(x + sx * half, y + sy * half);
      ctx.lineTo(x + sx * (half - 0.08), y + sy * half);
      ctx.stroke();
    }
  }
  // Stillness meter, down the right.
  const mx = SHUTTER[0];
  const top = 0.48;
  const height = 0.6;
  ctx.fillStyle = 'rgba(20, 14, 28, 0.55)';
  ctx.fillRect(mx - 0.035, top - height, 0.07, height);
  ctx.fillStyle = calm >= STILL_ENOUGH ? '#7fd885' : '#e0a14a';
  ctx.fillRect(mx - 0.025, top - height + 0.01, 0.05, (height - 0.02) * calm);
  ctx.strokeStyle = '#f6efe2';
  ctx.lineWidth = 0.006;
  ctx.beginPath();
  ctx.moveTo(mx - 0.05, top - height + height * STILL_ENOUGH);
  ctx.lineTo(mx + 0.05, top - height + height * STILL_ENOUGH);
  ctx.stroke();
  ctx.restore();
  label(ctx, 'still', mx, top + 0.06, 0.06, 'center', '#241d2c');
  // The shutter button is part of the picture; once the photo's taken, grey it out.
  if (frozen) {
    ctx.save();
    ctx.fillStyle = 'rgba(138, 132, 120, 0.7)';
    ctx.beginPath();
    ctx.arc(SHUTTER[0], SHUTTER[1], 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function label(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  align: CanvasTextAlign = 'left',
  color = '#f6efe2',
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, -1);
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** The pool: a smaller pond, with plenty of sand around it. */
const POOL = { x: -0.1, y: -0.02, rx: 0.82, ry: 0.54 } as const;

/** Looking down into the still pool: deep teal, rocks lying round its rim. */
function drawPool(pen: DecalPen): void {
  pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#b49a74', false);
  // A few darker patches of sand, so the ground isn't flat.
  for (const [x, y, rx, ry] of [
    [-0.78, -0.52, 0.2, 0.07],
    [0.62, 0.56, 0.24, 0.06],
    [0.2, -0.62, 0.18, 0.05],
  ] as const)
    pen.solid(ellipse(x, y, rx, ry), '#a68c68', false);
  pen.solid(ellipse(POOL.x, POOL.y, POOL.rx, POOL.ry), '#2f7f86');
  pen.solid(
    ellipse(POOL.x - 0.04, POOL.y + 0.03, POOL.rx * 0.88, POOL.ry * 0.86),
    '#3f97a0',
    false,
  );
  pen.solid(ellipse(POOL.x - 0.08, POOL.y + 0.08, POOL.rx * 0.5, POOL.ry * 0.5), '#55aab0', false);
  drawRimRocks(pen);
  drawShutterButton(pen);
}

/**
 * Rocks lying on the rim: all sizes, squashed and turned every which way, bunched in
 * some places and sparse in others. The right side stays clear for the meter and shutter.
 */
function drawRimRocks(pen: DecalPen): void {
  let seed = 7;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let a = 0.75;
  while (a < Math.PI * 2 - 0.75) {
    const big = rand() < 0.3;
    const r = big ? 0.04 + rand() * 0.03 : 0.018 + rand() * 0.022;
    const out = (rand() - 0.3) * 0.05;
    const x = POOL.x + Math.cos(a) * (POOL.rx + out);
    const y = POOL.y + Math.sin(a) * (POOL.ry + out);
    const shade = ['#8a7f88', '#9a8e86', '#7a7280', '#a39a8e'][Math.floor(rand() * 4)] ?? '#8a7f88';
    pen.solid(wonky(x, y, r * (1 + rand() * 0.5), r * (0.6 + rand() * 0.35), rand), shade);
    // Bunches: sometimes a step, sometimes a gap.
    a += rand() < 0.2 ? 0.35 + rand() * 0.3 : 0.07 + rand() * 0.14 + r;
  }
}

/**
 * A wonky blob: a lumpy, uneven outline round (x, y), never a clean oval. Some lumps
 * bulge, some sides go flat, and the whole thing is turned at a random angle.
 */
function wonky(x: number, y: number, rx: number, ry: number, rand: () => number): Path2D {
  const n = 7 + Math.floor(rand() * 4);
  const turn = rand() * Math.PI;
  const pts: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + (rand() - 0.5) * 0.5;
    const r = 0.72 + rand() * 0.5;
    const px = Math.cos(a) * rx * r;
    const py = Math.sin(a) * ry * r;
    pts.push([
      x + px * Math.cos(turn) - py * Math.sin(turn),
      y + px * Math.sin(turn) + py * Math.cos(turn),
    ]);
  }
  // Smooth through the midpoints, so the lumps are soft, not spiky.
  const p = new Path2D();
  const mid = (i: number): [number, number] => {
    const a = pts[i % n] ?? [x, y];
    const b = pts[(i + 1) % n] ?? [x, y];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  const start = mid(0);
  p.moveTo(start[0], start[1]);
  for (let i = 1; i <= n; i++) {
    const c = pts[i % n] ?? [x, y];
    const m = mid(i);
    p.quadraticCurveTo(c[0], c[1], m[0], m[1]);
  }
  p.closePath();
  return p;
}

/** A squashed, slightly lopsided rounded box: a hand-drawn rectangle, not a ruled one. */
function blobBox(x: number, y: number, rx: number, ry: number, lean: number): Path2D {
  const p = new Path2D();
  const steps = 40;
  for (let k = 0; k <= steps; k++) {
    const a = (k / steps) * Math.PI * 2;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    // A superellipse (boxy but round-cornered), wobbled a touch and leaning.
    const wob = 1 + Math.sin(a * 3 + 1) * 0.035 + Math.sin(a * 5) * 0.02;
    const px = Math.sign(c) * Math.abs(c) ** 0.45 * rx * wob;
    const py = Math.sign(sn) * Math.abs(sn) ** 0.45 * ry * wob + px * lean;
    if (k === 0) p.moveTo(x + px, y + py);
    else p.lineTo(x + px, y + py);
  }
  p.closePath();
  return p;
}

/**
 * The shutter button, drawn into the picture like everything else (crayon and graphite):
 * a lumpy salmon button with a chunky, tilted cartoon camera on it, all in black.
 */
function drawShutterButton(pen: DecalPen): void {
  let seed = 31;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const [sx, sy] = SHUTTER;
  pen.solid(wonkyCircle(sx, sy, 0.118, rand), '#f08a7a');
  pen.at(
    sx,
    sy - 0.004,
    () => {
      const INK = '#1c1a22';
      // On top: a fat viewfinder hump and a stubby shutter knob.
      pen.solid(blobBox(-0.012, 0.046, 0.032, 0.022, 0.05), INK);
      pen.solid(blobBox(0.046, 0.043, 0.014, 0.011, -0.1), INK);
      // The body: big, squat and round-cornered.
      pen.solid(blobBox(0, -0.004, 0.084, 0.056, -0.04), INK);
      // The lens, too big for its body: a cream ring, deep glass, a big shine.
      pen.solid(wonkyCircle(0.006, -0.008, 0.044, rand), '#f6efe2');
      pen.solid(ellipse(0.006, -0.008, 0.029, 0.028), '#2c3a5a');
      pen.solid(ellipse(0.006, -0.008, 0.015, 0.015), '#4f6a9a', false);
      pen.solid(ellipse(-0.006, 0.004, 0.009, 0.006, -0.6), '#ffffff', false);
      pen.solid(ellipse(0.016, -0.02, 0.004, 0.003), '#ffffff', false);
      // A little red light and a flash window.
      pen.solid(ellipse(-0.058, 0.028, 0.008, 0.008), '#f0605a', false);
      pen.solid(blobBox(0.056, 0.02, 0.012, 0.007, 0), '#dfe6ee', false);
    },
    -0.14,
  );
}

/** A hand-drawn circle: round, but not perfectly. */
function wonkyCircle(x: number, y: number, r: number, rand: () => number): Path2D {
  const p = new Path2D();
  const phase = rand() * Math.PI * 2;
  const steps = 32;
  for (let k = 0; k <= steps; k++) {
    const a = (k / steps) * Math.PI * 2;
    const rr = r * (1 + Math.sin(a * 3 + phase) * 0.03 + Math.sin(a * 2 - phase) * 0.025);
    const px = x + Math.cos(a) * rr;
    const py = y + Math.sin(a) * rr;
    if (k === 0) p.moveTo(px, py);
    else p.lineTo(px, py);
  }
  p.closePath();
  return p;
}
