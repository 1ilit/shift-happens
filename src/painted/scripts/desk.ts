import { audio } from '../../audio/audio';
import { circle, ellipse, type DecalPen } from '../../render/blob/blob-decals';
import type { CloseUpSpec } from '../close-up';
import { openComputer } from '../computer/computer';
import type { SceneApi } from '../scene-api';
import { WEEK } from '../shift';

/**
 * The blob's desk, seen from above: a stone top with the dent he sits in, and the stuff
 * the last occupant left behind. Each thing is good for a line or two.
 */
export function deskCloseUp(api: SceneApi): CloseUpSpec {
  let squeaks = 0;
  const narrate = (...lines: string[]): Promise<void> =>
    api.say(lines.map((text) => ({ who: 'narrator' as const, text })));

  return {
    title: 'Your desk',
    size: [2.4, 1.5],
    drawing: drawDesk,
    items: [
      {
        id: 'computer',
        label: 'Computer',
        at: [0.1, 0.4],
        radius: [0.27, 0.2],
        use: () =>
          openComputer(api.overlay, {
            achieve: (id) => api.achieve(id),
            hour: api.shift.hour,
            day: WEEK[0]?.day ?? 'Monday',
            // Only once the form has been signed and stamped.
            dayOffRequested: () => !['wish', 'goal', null].includes(api.career.request),
          }),
      },
      {
        id: 'dent',
        label: 'The dent',
        at: [-0.2, -0.05],
        radius: [0.32, 0.18],
        use: () =>
          narrate('Your seat. It is a dent.', 'It fits you perfectly, which is a little worrying.'),
      },
      {
        id: 'ducky',
        label: 'Rubber ducky',
        at: [-0.78, 0.22],
        radius: [0.22, 0.18],
        use: () => {
          squeaks++;
          audio.play('squeak', { pitch: 0.95 + (squeaks % 3) * 0.08 });
          if (squeaks === 3) api.achieve('squeak');
          return squeaks === 1
            ? narrate(
                '*squeak*',
                'A rubber ducky. For debugging.',
                'You explain your problem to it. It says nothing. Somehow that helps.',
                'Nobody knows where it came from. Ducks have not been invented yet.',
              )
            : narrate('*squeak*');
        },
      },
      {
        id: 'mug',
        label: 'Mug',
        at: [0.55, 0.32],
        radius: [0.2, 0.2],
        use: () =>
          narrate(
            "A mug: WORLD'S OKAYEST CELL.",
            'It is empty. Everything is empty. You do not have hands.',
          ),
      },
      {
        id: 'note-bean',
        label: 'Sticky note',
        at: [-0.02, -0.38],
        radius: [0.13, 0.12],
        use: () =>
          narrate('"Don\'t trust the bean." The last person at this desk left in a hurry.'),
      },
      {
        id: 'note-lunch',
        label: 'Sticky note',
        at: [0.27, -0.42],
        radius: [0.13, 0.12],
        use: () => narrate('"Lunch is whatever touches you." Office policy, apparently.'),
      },
      {
        id: 'note-it',
        label: 'Sticky note',
        at: [0.52, -0.33],
        radius: [0.13, 0.12],
        use: () =>
          narrate(
            '"IT says: have you tried turning it off and on again?"',
            'Someone has written underneath: "(mitosis)".',
          ),
      },
      {
        id: 'calendar',
        label: 'Calendar',
        at: [-0.32, 0.44],
        radius: [0.15, 0.14],
        use: () =>
          narrate(
            'Every page says DAY 1.',
            'Time has not been invented yet. Accounting is furious.',
          ),
      },
      {
        id: 'nameplate',
        label: 'Nameplate',
        at: [-0.2, -0.58],
        radius: [0.3, 0.09],
        use: () => narrate('"NEW HIRE." They will engrave your name once you have one.'),
      },
    ],
  };
}

/** The desk from above, with everything on it. */
function drawDesk(pen: DecalPen): void {
  // The stone desk top, with its lighter worn surface and the dent.
  pen.solid(rect(0, 0, 2.4, 1.5), '#6f6058', false);
  pen.solid(blob(0, 0, 1.12, 0.68), '#a39284');
  pen.solid(ellipse(-0.2, -0.05, 0.3, 0.16), '#7d6d64');
  pen.solid(ellipse(-0.2, -0.07, 0.24, 0.11), '#6a5b53', false);

  // The computer: a chunky stone monitor, its screen glowing, with a keyboard in front.
  pen.at(0.1, 0.42, () => {
    pen.solid(roundRect(-0.26, -0.04, 0.52, 0.3, 0.04), '#8a7a6e');
    pen.solid(roundRect(-0.22, 0.0, 0.44, 0.22, 0.02), '#7fc4c0');
    pen.solid(roundRect(-0.2, 0.15, 0.13, 0.05, 0.01), '#f3eee2', false);
    pen.solid(roundRect(-0.2, 0.07, 0.24, 0.035, 0.01), '#e8786c', false);
    pen.solid(roundRect(-0.2, 0.03, 0.18, 0.025, 0.01), '#9cc46a', false);
    pen.solid(roundRect(-0.05, -0.1, 0.1, 0.06, 0.01), '#7a6a60');
    pen.solid(roundRect(-0.2, -0.2, 0.4, 0.08, 0.02), '#c4b8a8');
    for (let k = 0; k < 7; k++)
      pen.solid(rect(-0.15 + k * 0.05, -0.16, 0.03, 0.025), '#e8e0d2', false);
  });

  // Rubber ducky: plump yellow body, round head, orange beak.
  pen.at(-0.78, 0.2, () => {
    pen.solid(ellipse(0, 0, 0.17, 0.11), '#f6d34a');
    pen.solid(circle(0.11, 0.1, 0.085), '#f6d34a');
    pen.solid(ellipse(0.2, 0.08, 0.05, 0.025, -0.15), '#f08a2c');
    pen.solid(circle(0.13, 0.13, 0.014), '#1c1b22', false);
    const wing = new Path2D();
    wing.moveTo(-0.08, 0.02);
    wing.quadraticCurveTo(-0.02, -0.05, 0.05, 0.01);
    pen.line(wing, 2.4);
  });

  // The mug, from a slight angle, with its slogan.
  pen.at(0.55, 0.3, () => {
    pen.solid(roundRect(-0.13, -0.13, 0.26, 0.24, 0.03), '#f3eee2');
    const handle = new Path2D();
    handle.ellipse(0.15, 0, 0.06, 0.07, 0, 0, Math.PI * 2);
    handle.ellipse(0.15, 0, 0.03, 0.04, 0, 0, Math.PI * 2, true);
    pen.solid(handle, '#f3eee2');
    pen.solid(ellipse(0, 0.11, 0.13, 0.035), '#d8d0c2');
    pen.text("WORLD'S", 0, 0.03, 0.045);
    pen.text('OKAYEST', 0, -0.02, 0.045);
    pen.text('CELL', 0, -0.07, 0.045);
  });

  // Three sticky notes, a little crooked.
  const note = (x: number, y: number, tilt: number, color: string, lines: string[]): void => {
    pen.at(
      x,
      y,
      () => {
        pen.solid(rect(0, 0, 0.24, 0.22), color);
        lines.forEach((line, i) => pen.text(line, 0, 0.05 - i * 0.05, 0.04));
      },
      tilt,
    );
  };
  note(-0.02, -0.38, 0.1, '#f5e27a', ["DON'T", 'TRUST', 'THE BEAN']);
  note(0.27, -0.42, -0.08, '#f4b3c6', ['LUNCH =', 'WHATEVER', 'TOUCHES U']);
  note(0.52, -0.33, 0.06, '#a9d4ef', ['TURN IT', 'OFF & ON', '(mitosis)']);

  // The calendar: one page, forever.
  pen.at(-0.32, 0.44, () => {
    pen.solid(rect(0, 0, 0.24, 0.22), '#f3eee2');
    pen.solid(rect(0, 0.08, 0.24, 0.06), '#d6584c');
    pen.text('DAY', 0, 0.0, 0.05);
    pen.text('1', 0, -0.06, 0.07);
  });

  // The nameplate.
  pen.at(-0.2, -0.58, () => {
    pen.solid(roundRect(-0.28, -0.06, 0.56, 0.12, 0.02), '#8a5a34');
    pen.solid(roundRect(-0.24, -0.04, 0.48, 0.08, 0.015), '#c79a3e');
    pen.text('NEW HIRE', 0, 0, 0.055);
  });
}

function rect(x: number, y: number, w: number, h: number): Path2D {
  const p = new Path2D();
  p.rect(x - w / 2, y - h / 2, w, h);
  return p;
}

function roundRect(x: number, y: number, w: number, h: number, r: number): Path2D {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
}

/** A soft, slightly lumpy rounded shape (the worn desk top). */
function blob(x: number, y: number, rx: number, ry: number): Path2D {
  const p = new Path2D();
  const steps = 40;
  for (let k = 0; k <= steps; k++) {
    const a = (k / steps) * Math.PI * 2;
    const wobble = 1 + Math.sin(a * 5) * 0.025 + Math.sin(a * 3 + 1) * 0.02;
    const px = x + Math.cos(a) * rx * wobble;
    const py = y + Math.sin(a) * ry * wobble;
    if (k === 0) p.moveTo(px, py);
    else p.lineTo(px, py);
  }
  p.closePath();
  return p;
}
