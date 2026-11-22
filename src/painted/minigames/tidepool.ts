import { audio } from '../../audio/audio';
import { ellipse, type DecalPen } from '../../render/blob/blob-decals';
import {
  GARY_HAT_LOOK,
  GARY_SUN_LOOK,
  PLAYER_LOOK,
  VELELLA_LOOK,
} from '../../render/blob/cell-look';
import { portrait } from '../../render/blob/portrait';
import { idPhotoKind, portraitFor } from '../cast';
import type { CloseUpSpec } from '../close-up';
import type { SceneApi } from '../scene-api';
import { place, rect, write } from './draw';

/** The tide pool's minigames: Gary's shade, the badge, the shuttle. */

const SIZE = [2.0, 1.36] as const;
const wait = (s: number): Promise<void> => new Promise((r) => window.setTimeout(r, s * 1000));

// ---- Gary's shade ----

/**
 * Gary wants shade. Hold the sea-lettuce parasol over him (press and drag) while he
 * wriggles about on his rock, until he's cooled right down.
 */
export function parasolCloseUp(): { spec: CloseUpSpec; done: () => boolean } {
  const gary = portrait(GARY_HAT_LOOK);
  const cool = portrait(GARY_SUN_LOOK);
  let frond = { x: -0.7, y: -0.3 };
  let held = false;
  let chill = 0;
  let finished = false;
  let close: () => void = () => undefined;
  let shuffle = 0;
  let gx = 0;
  let gy = 0;
  let target = { x: 0, y: 0 };

  // Development: where Gary is, so a test can follow him with the parasol.
  if (import.meta.env.DEV) Object.assign(window, { __gary: () => [gx, gy + 0.05] });

  const spec: CloseUpSpec = {
    title: "Gary's shade",
    size: SIZE,
    drawing: drawRock,
    onOpen: (view) => (close = () => view.close()),
    animate: (ctx, dt, t) => {
      // He shuffles to a new comfy spot every so often.
      shuffle -= dt;
      if (shuffle <= 0 && !finished) {
        shuffle = 1.2 + Math.random() * 1.2;
        target = { x: (Math.random() - 0.5) * 0.9, y: (Math.random() - 0.5) * 0.35 };
      }
      gx += (target.x - gx) * Math.min(1, dt * 2.2);
      gy += (target.y - gy) * Math.min(1, dt * 2.2);
      // Sun dapples drifting over the rock.
      ctx.save();
      for (let k = 0; k < 9; k++) {
        const x = Math.sin(t * 0.6 + k * 1.9) * 0.85;
        const y = Math.cos(t * 0.45 + k * 2.7) * 0.45;
        ctx.fillStyle = 'rgba(255, 246, 200, 0.35)';
        ctx.beginPath();
        ctx.ellipse(x, y, 0.16, 0.07, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      const shaded = Math.hypot((frond.x - gx) / 0.3, (frond.y - (gy + 0.05)) / 0.22) < 1;
      if (!finished) {
        chill = Math.max(0, Math.min(1, chill + (shaded ? dt * 0.22 : -dt * 0.12)));
        if (chill >= 1) {
          finished = true;
          audio.play('solve');
          void wait(1).then(() => close());
        }
      }
      place(ctx, finished ? cool : gary, gx, gy + 0.1, 0.52);
      if (!shaded && !finished) write(ctx, 'hot', gx + 0.25, gy + 0.32, 0.06, '#c0503a');
      // The parasol: a big wavy green frond, seen from above, and its shadow under it.
      ctx.save();
      ctx.fillStyle = 'rgba(30, 60, 40, 0.28)';
      ctx.beginPath();
      ctx.ellipse(frond.x + 0.04, frond.y - 0.05, 0.32, 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = held ? 0.55 : 0.75;
      ctx.fillStyle = '#7fcf6a';
      ctx.strokeStyle = '#2f5a2a';
      ctx.lineWidth = 0.01;
      ctx.beginPath();
      for (let k = 0; k <= 40; k++) {
        const a = (k / 40) * Math.PI * 2;
        const r = 1 + Math.sin(a * 7 + t * 2) * 0.06;
        const x = frond.x + Math.cos(a) * 0.3 * r;
        const y = frond.y + 0.1 + Math.sin(a) * 0.2 * r;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // How cool he is.
      write(
        ctx,
        finished ? 'Gary: chilled.' : 'Gary: cooling off',
        -0.92,
        0.6,
        0.065,
        '#241d2c',
        'left',
      );
      ctx.fillStyle = 'rgba(36, 29, 44, 0.2)';
      ctx.fillRect(-0.3, 0.57, 0.8, 0.06);
      ctx.fillStyle = '#6ec0e0';
      ctx.fillRect(-0.3, 0.57, 0.8 * chill, 0.06);
      if (!held && chill < 0.05) write(ctx, 'drag the frond over him', 0, -0.6, 0.06, '#241d2c');
    },
    drag: {
      canGrab: () => (finished ? null : 'Sea-lettuce parasol'),
      down: (x, y) => {
        if (finished) return false;
        held = true;
        frond = { x, y: y - 0.1 };
        return true;
      },
      move: (x, y) => (frond = { x, y: y - 0.1 }),
      up: () => (held = false),
    },
    items: [],
  };
  return { spec, done: () => finished };
}

function drawRock(pen: DecalPen): void {
  pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#e8d4a4', false);
  pen.solid(ellipse(0, 0.02, 0.88, 0.5), '#a7bcae');
  pen.solid(ellipse(-0.1, 0.08, 0.6, 0.3), '#b9cdbf', false);
}

// ---- The badge ----

/** Barb's badge, up close: your ID photo, your name, and her stamp. */
export function badgeCloseUp(api: SceneApi, name: string): CloseUpSpec {
  const photo = portraitFor('you') ?? portrait(PLAYER_LOOK);
  const kind = idPhotoKind();
  return {
    title: 'Your new badge',
    size: SIZE,
    drawing: (pen) => {
      pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#cfe6df', false);
      pen.solid(rect(0, 0, 1.5, 0.95), '#f6efe2');
      pen.solid(rect(0, 0.38, 1.5, 0.2), '#e58fa6');
      pen.text('LIFE, INC. · FACILITIES', 0, 0.38, 0.08);
      pen.solid(rect(-0.42, -0.08, 0.5, 0.56), '#d9e8f0');
      pen.text('ASSOCIATE', 0.3, -0.05, 0.065);
      for (let k = 0; k < 14; k++)
        pen.solid(rect(0.06 + k * 0.035, -0.3, k % 3 ? 0.012 : 0.022, 0.12), '#241d2c', false);
    },
    animate: (ctx) => {
      place(ctx, photo, -0.42, -0.08, 0.5);
      write(ctx, name, 0.3, 0.12, name.length > 12 ? 0.07 : 0.1);
      // Barb's stamp, at a jaunty angle.
      ctx.save();
      ctx.translate(-0.2, -0.3);
      ctx.rotate(0.25);
      ctx.strokeStyle = 'rgba(200, 60, 80, 0.75)';
      ctx.lineWidth = 0.012;
      ctx.strokeRect(-0.18, -0.07, 0.36, 0.14);
      ctx.restore();
      ctx.save();
      ctx.translate(-0.2, -0.3);
      ctx.rotate(0.25);
      write(ctx, 'APPROVED', 0, 0, 0.06, 'rgba(200, 60, 80, 0.85)');
      ctx.restore();
    },
    items: [
      {
        id: 'photo',
        label: 'Your photo',
        at: [-0.42, -0.08],
        radius: [0.25, 0.28],
        use: () =>
          api.say([
            {
              who: 'barb',
              text:
                kind === 'good'
                  ? 'Nice photo, hon. Very employable. Rare, around here.'
                  : kind === 'soup'
                    ? 'Is that... you? Or a lunch? I put "you." Do not make me regret it.'
                    : 'Mid-blink. Classic. Half the reef has that photo.',
            },
          ]),
      },
      {
        id: 'stamp',
        label: 'The stamp',
        at: [-0.2, -0.3],
        radius: [0.2, 0.1],
        use: () =>
          api.say([
            { who: 'barb', text: 'Stamped it with my foot. I stamp everything with my foot.' },
          ]),
      },
    ],
  };
}

// ---- Boarding the shuttle ----

/**
 * The shuttle bobs up and down at the stop, its tentacles trailing underneath. Hop when
 * its float comes level with the dock: too early and you bonk off the bottom, too late
 * and you land in the tentacles.
 */
export function shuttleHopCloseUp(api: SceneApi): { spec: CloseUpSpec; aboard: () => boolean } {
  const blob = portrait(PLAYER_LOOK);
  const shuttle = portrait(VELELLA_LOOK);
  const DOCK = -0.12;
  let bobT = 0;
  let floatY = 0;
  let hop: { t: number } | null = null;
  let aboard = false;
  let misses = 0;
  let close: () => void = () => undefined;
  const floatAt = (t: number): number => Math.sin(t * 1.9) * 0.22 + Math.sin(t * 0.7) * 0.06;
  const BOARD_X = 0.35;
  const HOP_TIME = 0.55;
  // Development: the bob's clock, so a test can time its hop.
  if (import.meta.env.DEV) Object.assign(window, { __bob: () => bobT });

  const spec: CloseUpSpec = {
    title: 'Boarding: the leaf shuttle',
    size: SIZE,
    drawing: drawStop,
    onOpen: (view) => (close = () => view.close()),
    animate: (ctx, dt, t) => {
      bobT += dt;
      floatY = aboard ? floatY : floatAt(bobT);
      // Tentacles trailing under the float.
      ctx.save();
      ctx.strokeStyle = 'rgba(120, 140, 220, 0.8)';
      ctx.lineWidth = 0.012;
      for (let k = 0; k < 6; k++) {
        const x0 = BOARD_X - 0.18 + k * 0.07;
        ctx.beginPath();
        ctx.moveTo(x0, floatY);
        for (let j = 1; j <= 8; j++) {
          ctx.lineTo(x0 + Math.sin(t * 3 + j * 0.8 + k) * 0.03, floatY - j * 0.06);
        }
        ctx.stroke();
      }
      ctx.restore();
      place(ctx, shuttle, BOARD_X, floatY + 0.08, 0.5);
      // The level line: when the float's here, hop.
      const level = Math.abs(floatY - DOCK) < 0.07;
      ctx.save();
      ctx.setLineDash([0.03, 0.03]);
      ctx.strokeStyle = level ? '#2f7a3a' : 'rgba(36, 29, 44, 0.35)';
      ctx.lineWidth = 0.008;
      ctx.beginPath();
      ctx.moveTo(-0.4, DOCK);
      ctx.lineTo(0.7, DOCK);
      ctx.stroke();
      ctx.restore();
      // The blob: on the dock, mid-hop, or riding.
      let bx = -0.55;
      let by = DOCK + 0.12;
      if (hop) {
        hop.t += dt;
        const f = Math.min(1, hop.t / HOP_TIME);
        bx = -0.55 + (BOARD_X + 0.55) * f;
        by = DOCK + 0.12 + Math.sin(f * Math.PI) * 0.35;
      } else if (aboard) {
        bx = BOARD_X;
        by = floatY + 0.2;
      }
      place(ctx, blob, bx, by, 0.32);
      if (!hop && !aboard) write(ctx, 'click to hop when the float is level', 0, -0.6, 0.06);
    },
    drag: {
      down: () => {
        if (hop || aboard) return false;
        hop = { t: 0 };
        audio.play('hop');
        void wait(HOP_TIME).then(async () => {
          const off = floatY - DOCK;
          hop = null;
          if (Math.abs(off) < 0.08) {
            aboard = true;
            audio.play('boing');
            await api.say([
              {
                who: 'shuttle',
                text: 'Welcome aboard. Mind the tentacles. You minded them. Good.',
              },
            ]);
            close();
            return;
          }
          misses++;
          audio.play(off > 0 ? 'bonk' : 'squelch');
          await api.say([
            off > 0
              ? { who: 'narrator', text: 'Bonk. You hop right into the bottom of the float.' }
              : {
                  who: 'narrator',
                  text: 'Splat. Right into the tentacles. They are very polite about it.',
                },
            ...(misses === 2
              ? [{ who: 'shuttle' as const, text: 'Hop when I am level with the dock, small one.' }]
              : []),
          ]);
        });
        return false;
      },
      move: () => undefined,
      up: () => undefined,
    },
    items: [],
  };
  return { spec, aboard: () => aboard };
}

function drawStop(pen: DecalPen): void {
  pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#a8dcd4', false);
  pen.solid(rect(0, 0.6, SIZE[0], 0.2), '#e4f6ee', false);
  // The dock: a flat rock on the left.
  pen.solid(rect(-0.72, -0.4, 0.6, 0.56), '#cdbba8');
  pen.solid(rect(0, -0.62, SIZE[0], 0.14), '#e8d4a4', false);
  pen.text('SHUTTLE STOP', -0.72, -0.3, 0.06);
}
