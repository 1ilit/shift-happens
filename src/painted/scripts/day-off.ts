import { circle, ellipse, type DecalPen } from '../../render/blob/blob-decals';
import { idPhotoKind } from '../cast';
import type { CloseUpSpec } from '../close-up';
import type { SceneApi } from '../scene-api';

/**
 * The time-off request: the first thing an Associate is allowed to fill in. Name and
 * dates are done for him; he writes the reason (there is only one), signs it, and HR
 * sends it up. Way up. Resolves the close-up once signed.
 */
export function dayOffCloseUp(api: SceneApi): { spec: CloseUpSpec; isSigned: () => boolean } {
  let reason = false;
  let signed = false;
  const narrate = (...lines: readonly string[]): Promise<void> =>
    api.say(lines.map((text) => ({ who: 'narrator' as const, text })));

  const spec: CloseUpSpec = {
    title: 'Time-off request',
    size: [2.4, 1.5],
    drawing: (pen) => drawForm(pen, reason, signed),
    items: [
      {
        id: 'dates',
        label: 'Dates',
        at: [-0.2, 0.16],
        radius: [0.7, 0.06],
        use: () =>
          narrate(
            'DATES REQUESTED: Friday. One day.',
            'Under it, in HR handwriting: "lol. we\'ll see."',
          ),
      },
      {
        id: 'reason',
        label: 'Reason',
        at: [-0.2, -0.06],
        radius: [0.7, 0.08],
        use: async (view) => {
          if (reason) {
            await narrate('TO SEE THE SUN. Underlined. Twice.');
            return;
          }
          reason = true;
          view.redraw();
          await narrate(
            'REASON FOR REQUEST: ...',
            'You only have one reason. You write it as neatly as a pseudopod can.',
            'TO SEE THE SUN.',
          );
        },
      },
      {
        id: 'sign',
        label: 'Sign here',
        at: [0.62, -0.5],
        radius: [0.32, 0.12],
        use: async (view) => {
          if (!reason) {
            await narrate(
              'The reason box is still empty. HR will want a reason. HR always wants a reason.',
            );
            return;
          }
          signed = true;
          view.redraw();
          await narrate('A wobbly pseudopod print. Your second-ever signature. Your best one yet.');
          view.close();
        },
      },
    ],
  };
  return { spec, isSigned: () => signed };
}

function drawForm(pen: DecalPen, reason: boolean, signed: boolean): void {
  pen.solid(rect(0, 0, 2.4, 1.5), '#8a6a52', false);
  pen.solid(rect(0, 0, 1.9, 1.4), '#f3eee2');
  pen.text('TIME-OFF REQUEST', 0, 0.58, 0.1);
  pen.text('Form 1 of 1 (it says 1 of 47 on the back)', 0, 0.48, 0.04);
  const known = { good: 'the new one', blink: 'the new one (mid-blink)', soup: 'the new one (soup)' };
  pen.text(`NAME: ${known[idPhotoKind() ?? 'blink']}`, -0.2, 0.32, 0.055);
  pen.text('DATES: Friday', -0.2, 0.16, 0.055);
  pen.text('REASON:', -0.62, -0.06, 0.055);
  if (reason) pen.text('TO SEE THE SUN', 0.05, -0.06, 0.065);
  // A little sun doodle in the margin, once he's thought of it.
  if (reason) {
    pen.solid(circle(0.75, -0.06, 0.06), '#f6d36a');
    const rays = new Path2D();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      rays.moveTo(0.75 + Math.cos(a) * 0.08, -0.06 + Math.sin(a) * 0.08);
      rays.lineTo(0.75 + Math.cos(a) * 0.12, -0.06 + Math.sin(a) * 0.12);
    }
    pen.line(rays, 1.6);
  }
  const line = new Path2D();
  line.moveTo(-0.3, -0.12);
  line.lineTo(0.62, -0.12);
  pen.line(line, 1.2);
  pen.text('APPROVED BY: (the top)', -0.2, -0.28, 0.05);
  const sign = new Path2D();
  sign.moveTo(0.36, -0.58);
  sign.lineTo(0.9, -0.58);
  pen.line(sign, 2.4);
  pen.text('sign here', 0.63, -0.64, 0.04);
  if (signed) {
    pen.solid(ellipse(0.62, -0.52, 0.13, 0.08, -0.15), '#a9cbe8');
    for (let k = 0; k < 3; k++) {
      pen.solid(circle(0.54 + k * 0.08, -0.43 + (k === 1 ? 0.02 : 0), 0.025), '#a9cbe8');
    }
  }
}

function rect(cx: number, cy: number, w: number, h: number): Path2D {
  const p = new Path2D();
  p.rect(cx - w / 2, cy - h / 2, w, h);
  return p;
}
