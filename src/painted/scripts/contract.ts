import { circle, ellipse, type DecalPen } from '../../render/blob/blob-decals';
import type { CloseUpSpec } from '../close-up';
import type { SceneApi } from '../scene-api';

/** The clauses, in order: what's written, and what you learn reading it. */
const CLAUSES: readonly { text: string; lines: readonly string[] }[] = [
  {
    text: '1. POSITION: Intern (unpaid)',
    lines: ['Unpaid. Money has not been invented yet.', 'HR assures you this is very competitive.'],
  },
  {
    text: '2. HOURS: Now until extinction',
    lines: ['Overtime is calculated in geological eras.'],
  },
  {
    text: '3. BENEFITS: Being alive',
    lines: ['Dental: not included. You do not have teeth. Neither does anyone.'],
  },
  {
    text: '4. Employee agrees to evolve when asked',
    lines: ['"When asked" is underlined three times.'],
  },
  {
    text: '5. Death = voluntary resignation',
    lines: ['There is a little smiley face drawn next to this one.'],
  },
  {
    text: '6. HR is, legally, a feeling',
    lines: ['You read it twice. It does not get clearer.'],
  },
];

const CLAUSE_TOP = 0.38;
const CLAUSE_GAP = 0.12;
/** Where each clause starts: a left margin, like a real contract. */
const CLAUSE_LEFT = -0.8;

/**
 * The labor contract: a scroll of clauses (each worth reading), some very fine print, and
 * a line to sign, which the blob does with a wobbly pseudopod print. Resolves the
 * close-up once signed; `isSigned` says whether it was.
 */
export function contractCloseUp(api: SceneApi): { spec: CloseUpSpec; isSigned: () => boolean } {
  let signed = false;
  const narrate = (...lines: readonly string[]): Promise<void> =>
    api.say(lines.map((text) => ({ who: 'narrator' as const, text })));

  const spec: CloseUpSpec = {
    title: 'Labor contract',
    size: [2.4, 1.5],
    drawing: (pen) => drawContract(pen, signed),
    items: [
      ...CLAUSES.map((clause, i) => ({
        id: `clause-${i}`,
        label: 'Clause',
        at: [-0.2, CLAUSE_TOP - i * CLAUSE_GAP] as const,
        radius: [0.7, 0.05] as const,
        use: () => narrate(clause.text, ...clause.lines),
      })),
      {
        id: 'fine-print',
        label: 'Fine print',
        at: [-0.2, -0.42],
        radius: [0.6, 0.04],
        use: () =>
          narrate(
            'The fine print is very, very fine. You squint.',
            'It says: "by signing you agree to the Cambrian Explosion (date TBD)."',
            'And under that, even smaller: "lol".',
          ),
      },
      {
        id: 'sign',
        label: 'Sign here',
        at: [0.62, -0.52],
        radius: [0.32, 0.12],
        use: async (view) => {
          if (signed) {
            await narrate('Signed. In pseudopod. Legally binding. Everything is.');
            return;
          }
          signed = true;
          view.redraw();
          await narrate(
            'You press a wobbly pseudopod onto the line.',
            'It leaves a perfect little print. Legally binding. Everything is.',
          );
          view.close();
        },
      },
    ],
  };
  return { spec, isSigned: () => signed };
}

function drawContract(pen: DecalPen, signed: boolean): void {
  // The desk it's laid on, and the paper.
  pen.solid(rect(0, 0, 2.4, 1.5), '#8a6a52', false);
  pen.solid(rect(0, 0, 1.9, 1.4), '#f3eee2');
  pen.text('LABOR CONTRACT', 0, 0.58, 0.1);
  pen.text('Life, Inc. (est. this morning)', 0, 0.48, 0.045);
  CLAUSES.forEach((clause, i) => {
    const y = CLAUSE_TOP - i * CLAUSE_GAP;
    pen.text(clause.text, CLAUSE_LEFT, y, 0.055, 'left');
  });
  // The fine print: a row of tiny squiggles.
  for (let k = 0; k < 3; k++) {
    const line = new Path2D();
    const y = -0.4 - k * 0.03;
    line.moveTo(-0.8, y);
    for (let x = -0.8; x < 0.4; x += 0.04) line.lineTo(x + 0.02, y + Math.sin(x * 91 + k) * 0.004);
    pen.line(line, 1);
  }
  // The signature line.
  const sign = new Path2D();
  sign.moveTo(0.36, -0.58);
  sign.lineTo(0.9, -0.58);
  pen.line(sign, 2.4);
  pen.text('sign here', 0.63, -0.64, 0.04);
  pen.text('X', 0.32, -0.54, 0.06);
  if (signed) {
    // A blobby pseudopod print, pale blue, with little ridges.
    pen.solid(ellipse(0.62, -0.52, 0.13, 0.08, -0.15), '#a9cbe8');
    for (let k = 0; k < 3; k++) {
      pen.solid(circle(0.54 + k * 0.08, -0.43 + (k === 1 ? 0.02 : 0), 0.025), '#a9cbe8');
    }
  }
  // HR's stamp, already there: APPROVED, pending you.
  pen.at(
    0.72,
    0.22,
    () => {
      pen.solid(ellipse(0, 0, 0.17, 0.09), '#f6d4dc');
      pen.text('HR', 0, 0.015, 0.07);
    },
    0.2,
  );
}

function rect(cx: number, cy: number, w: number, h: number): Path2D {
  const p = new Path2D();
  p.rect(cx - w / 2, cy - h / 2, w, h);
  return p;
}
