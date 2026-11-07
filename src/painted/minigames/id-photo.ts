import { audio } from '../../audio/audio';
import { circle, ellipse, type DecalPen } from '../../render/blob/blob-decals';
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
const FACE = { x: -0.12, y: 0.02, size: 0.86 } as const;
const SHUTTER = [0.78, -0.44] as const;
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
        unrest = Math.max(0, unrest - dt * 0.42);
        nextBother -= dt;
        if (nextBother <= 0) {
          nextBother = 2.6 + Math.random() * 2.6;
          const x = (Math.random() - 0.5) * 1.5;
          const y = (Math.random() - 0.5) * 0.9;
          disturb(x, y, 0.55 + Math.random() * 0.35);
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
  const half = size / 2 + 0.04;
  ctx.save();
  ctx.strokeStyle = calm >= STILL_ENOUGH ? '#2f7a3a' : '#f6efe2';
  ctx.lineWidth = 0.014;
  ctx.lineCap = 'round';
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + sx * half, y + sy * (half - 0.12));
      ctx.lineTo(x + sx * half, y + sy * half);
      ctx.lineTo(x + sx * (half - 0.12), y + sy * half);
      ctx.stroke();
    }
  }
  // Stillness meter, down the right.
  const mx = 0.66;
  const top = 0.42;
  const height = 0.62;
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
  label(ctx, 'still', mx, top + 0.06, 0.06, 'center');
  // The shutter.
  ctx.save();
  ctx.fillStyle = frozen ? '#8a8478' : '#f08a7a';
  ctx.strokeStyle = '#241d2c';
  ctx.lineWidth = 0.012;
  ctx.beginPath();
  ctx.arc(SHUTTER[0], SHUTTER[1], 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  label(ctx, 'click', SHUTTER[0], SHUTTER[1], 0.055, 'center');
}

function label(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  align: CanvasTextAlign = 'left',
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, -1);
  ctx.fillStyle = '#f6efe2';
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/** Looking down into the still pool: deep teal, pebbles at the rim. */
function drawPool(pen: DecalPen): void {
  pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#b49a74', false);
  pen.solid(ellipse(0, 0, 0.98, 0.64), '#2f7f86');
  pen.solid(ellipse(-0.05, 0.03, 0.86, 0.55), '#3f97a0', false);
  pen.solid(ellipse(-0.15, 0.1, 0.5, 0.3), '#55aab0', false);
  const stones: [number, number, number][] = [
    [-0.92, 0.42, 0.07],
    [-0.7, 0.6, 0.06],
    [0.6, 0.6, 0.07],
    [0.92, 0.3, 0.06],
    [0.9, -0.48, 0.07],
    [-0.88, -0.5, 0.08],
    [-0.4, -0.64, 0.06],
    [0.3, -0.64, 0.05],
  ];
  for (const [x, y, r] of stones) pen.solid(circle(x, y, r), '#8a7f88');
  pen.text('HR PHOTO SERVICES', -0.12, 0.6, 0.06);
}
