import { audio } from '../../audio/audio';
import { circle, ellipse, type DecalPen } from '../../render/blob/blob-decals';
import type { CloseUpSpec } from '../close-up';
import type { SceneApi } from '../scene-api';
import { rect, write } from './draw';

/** The office floor's minigames: Pam's desk. */

const SIZE = [2.0, 1.36] as const;
const wait = (s: number): Promise<void> => new Promise((r) => window.setTimeout(r, s * 1000));

// ---- Pam's desk ----

/**
 * Pam's desk, up close. Pam has it by day, Dennis by night; a strip of tape down the
 * middle. With Dennis's reply in hand, drag it onto Pam's mug to leave it for her.
 */
export function pamDeskCloseUp(
  api: SceneApi,
  withReply: boolean,
): { spec: CloseUpSpec; delivered: () => boolean } {
  const MUG: [number, number] = [-0.5, 0.12];
  const START: [number, number] = [0.62, -0.42];
  let note: [number, number] = [...START];
  let held = false;
  let delivered = false;
  let close: () => void = () => undefined;

  const say = (...lines: string[]): Promise<void> =>
    api.say(lines.map((text) => ({ who: 'narrator' as const, text })));

  const spec: CloseUpSpec = {
    title: "Pam's desk (and Dennis's)",
    size: SIZE,
    drawing: drawSharedDesk,
    onOpen: (view) => (close = () => view.close()),
    animate: (ctx) => {
      if (!withReply) return;
      const [x, y] = delivered ? [MUG[0] + 0.02, MUG[1] + 0.02] : note;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(delivered ? 0.12 : held ? -0.08 : 0.05);
      ctx.fillStyle = '#d9d4cc';
      ctx.strokeStyle = '#241d2c';
      ctx.lineWidth = 0.007;
      ctx.fillRect(-0.11, -0.1, 0.22, 0.2);
      ctx.strokeRect(-0.11, -0.1, 0.22, 0.2);
      ctx.restore();
      write(ctx, 'not me.', x, y + 0.02, 0.04);
      write(ctx, '- D', x + 0.03, y - 0.04, 0.035);
      if (!delivered && !held)
        write(ctx, "drag Dennis's reply onto Pam's mug", 0, -0.63, 0.055, '#f3eee2');
    },
    ...(withReply && {
      drag: {
        canGrab: (x, y) =>
          !delivered && Math.hypot(x - note[0], y - note[1]) < 0.14 ? "Dennis's reply" : null,
        down: (x, y) => {
          if (delivered || Math.hypot(x - note[0], y - note[1]) > 0.14) return false;
          held = true;
          audio.play('paper');
          return true;
        },
        move: (x, y) => (note = [x, y]),
        up: () => {
          held = false;
          if (Math.hypot(note[0] - MUG[0], note[1] - MUG[1]) < 0.2) {
            delivered = true;
            audio.play('paper', { pitch: 1.3 });
            void wait(0.6).then(() => close());
          }
        },
      },
    }),
    items: [
      {
        id: 'mug',
        label: "Pam's mug",
        at: MUG,
        radius: [0.14, 0.16],
        use: () =>
          say("A mug: WORLD'S OKAYEST CELL.", 'Pam bought it for herself. She is very proud.'),
      },
      {
        id: 'gap',
        label: 'A gap in the clutter',
        at: [-0.15, -0.28],
        radius: [0.14, 0.09],
        use: () =>
          say(
            'A yogurt-shaped gap in the clutter. A crime scene.',
            'Somebody engulfed it. The evidence was digested.',
          ),
      },
      {
        id: 'tape',
        label: 'The tape',
        at: [0.08, 0],
        radius: [0.06, 0.5],
        use: () =>
          say(
            'A strip of tape down the middle. DAYS on one side. NIGHTS on the other.',
            'A membrane. Very semi-permeable. Yogurt gets through.',
          ),
      },
      {
        id: 'lamp',
        label: "Dennis's lamp",
        at: [0.6, 0.3],
        radius: [0.14, 0.16],
        use: () =>
          say(
            "Dennis's side. One lamp, one pebble, a printer queue ticket: #4,000,001.",
            'Very tidy. Nothing to eat on it. Suspiciously nothing.',
          ),
      },
      {
        id: 'notes',
        label: 'Sticky notes',
        at: [-0.72, -0.18],
        radius: [0.14, 0.14],
        use: () => say('Sticky notes, all Pam: "LABEL YOUR FOOD", "I SEE YOU", "PLEASE".'),
      },
    ],
  };
  return { spec, delivered: () => delivered };
}

function drawSharedDesk(pen: DecalPen): void {
  pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#4a3a40', false);
  // The desktop: a flat slab of rock, seen from above.
  pen.solid(ellipse(0, 0, 0.98, 0.6), '#b39a82');
  pen.solid(ellipse(0, 0.04, 0.9, 0.5), '#c6ae94', false);
  // The tape down the middle, with DAYS / NIGHTS either side.
  pen.solid(rect(0.08, 0, 0.06, 1.0), '#e8c860');
  pen.text('DAYS', -0.3, 0.44, 0.07);
  pen.text('NIGHTS', 0.45, 0.44, 0.07);
  // Pam's side: busy. Her mug...
  pen.solid(rect(-0.5, 0.1, 0.2, 0.22), '#f2a8b8');
  pen.solid(ellipse(-0.5, 0.21, 0.1, 0.03), '#7a4a3a');
  pen.solid(ellipse(-0.37, 0.1, 0.04, 0.06), '#f2a8b8');
  // ...sticky notes...
  pen.solid(rect(-0.75, -0.14, 0.14, 0.13), '#b8e6c4');
  pen.solid(rect(-0.68, -0.22, 0.14, 0.13), '#f6e3a0');
  pen.solid(rect(-0.78, -0.26, 0.14, 0.13), '#f2c8d4');
  // ...a little potted moss...
  pen.solid(rect(-0.25, 0.22, 0.12, 0.1), '#c8885a');
  pen.solid(circle(-0.25, 0.3, 0.07), '#6f8c62');
  // ...and the yogurt-shaped gap, outlined in dust.
  const gap = ellipse(-0.15, -0.28, 0.1, 0.06);
  pen.solid(gap, '#d8c4a8');
  // Dennis's side: tidy. A lamp and one pebble.
  pen.solid(ellipse(0.6, 0.18, 0.1, 0.04), '#5c5858');
  const shade = new Path2D();
  shade.moveTo(0.5, 0.28);
  shade.lineTo(0.7, 0.28);
  shade.lineTo(0.64, 0.42);
  shade.lineTo(0.56, 0.42);
  shade.closePath();
  pen.solid(shade, '#c9c2bc');
  pen.solid(circle(0.32, -0.1, 0.04), '#958c86');
  pen.solid(rect(0.4, 0.0, 0.12, 0.06), '#f6efe2');
}
