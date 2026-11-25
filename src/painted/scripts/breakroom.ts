import { BREAK } from '../../art/scenes/breakroom';
import { circle, ellipse, type DecalPen } from '../../render/blob/blob-decals';
import { STEVE_LOOK } from '../../render/blob/cell-look';
import type { Line } from '../cast';
import { brewerCloseUp, spongeCloseUp } from '../minigames/breakroom';
import type { CloseUpSpec } from '../close-up';
import type { SceneApi, Spot } from '../scene-api';

/**
 * The break room: everything you'd expect, just early. A glucose-only vending machine, a
 * fridge with everyone's labelled lunches, an ATP brewer that's always empty, a microwave
 * with a warning about fish, a birthday cake for Kevin and Kevin, the water cooler (the
 * ocean, in a jug), a notice board, a sponge couch, a lamp of glowing bacteria, and Steve.
 */
export function breakroomScript(api: SceneApi): void {
  const narrate = (...lines: string[]): Promise<void> =>
    api.say(lines.map((text) => ({ who: 'narrator' as const, text })));
  /** Something on the back wall: click it, walk up, hear about it. */
  const thing = (
    id: string,
    label: string,
    at: Spot,
    radius: readonly [number, number],
    use: () => Promise<void>,
  ): void => {
    const spot = typeof at === 'function' ? at() : at;
    api.addHotspot({ id, label, at, radius, standAt: [spot[0], 830], use });
  };

  let vends = 0;
  thing('vending', 'Vending machine', [BREAK.vending[0], BREAK.vending[1] - 150], [100, 160], () =>
    vends++ === 0
      ? narrate(
          'A vending machine. Every slot holds the same thing: glucose.',
          'Glucose. Glucose. Glucose. Glucose (Diet).',
          'You have no money. Money has not been invented. You press the button anyway. Nothing happens.',
        )
      : narrate('Still glucose. It will always be glucose.'),
  );
  thing('fridge', 'Fridge', [BREAK.fridge[0], BREAK.fridge[1] - 150], [90, 160], () =>
    api.closeUp(fridgeCloseUp(api)),
  );
  thing('board', 'Notice board', [BREAK.board[0], BREAK.board[1] - 90], [140, 100], () =>
    api.closeUp(boardCloseUp(api)),
  );
  /** An intern task that's on the list and not done yet. */
  const task = (id: string): boolean => api.checklist.has(id) && !api.checklist.isDone(id);
  const finish = (id: string, achievement: Parameters<SceneApi['achieve']>[0]): void => {
    api.checklist.tick(id);
    api.achieve(achievement);
  };

  let coffeeAsked = false;
  thing('coffee', 'ATP brewer', [BREAK.coffee[0], BREAK.coffee[1] - 160], [70, 90], async () => {
    if (task('coffee')) {
      await api.say(
        coffeeAsked
          ? [{ who: 'mito', text: '(muffled) Again. Up to the line. NOT over.' }]
          : [
              { who: 'narrator', text: 'The ATP brewer. EMPTY. The note says "Ask Energy."' },
              { who: 'you', text: '...?', mood: 'surprised' },
              { who: 'mito', text: '(muffled, from inside you) Ugh. Fine. FINE.' },
              {
                who: 'mito',
                text: '(muffled) I make it, you pump it. Up to the line. NOT over. I am not making two.',
              },
            ],
      );
      coffeeAsked = true;
      const brew = brewerCloseUp();
      await api.closeUp(brew.spec);
      if (!brew.filled()) {
        await api.say([{ who: 'mito', text: '(muffled) Half a pot. Classic intern.' }]);
        return;
      }
      await api.say([
        { who: 'narrator', text: 'The gauge swings all the way to FULL.' },
        { who: 'mito', text: '(muffled) That is ONE pot. I am a powerhouse, not a barista.' },
      ]);
      finish('coffee', 'coffee');
      return;
    }
    await narrate(
      ...(api.checklist.isDone('coffee')
        ? ['FULL. Somewhere inside you, Mito is still grumbling about it.']
        : [
            'The ATP brewer. The gauge says EMPTY. It always says EMPTY.',
            'Someone has stuck a note on it: "Out of ATP AGAIN. Ask Energy."',
            'You do not have an Energy department. Yet.',
          ]),
    );
  });
  thing('microwave', 'Microwave', [BREAK.microwave[0], BREAK.microwave[1] - 140], [70, 60], () =>
    narrate(
      'A little hot vent in a box. The microwave.',
      'A sign: DO NOT MICROWAVE FISH.',
      'Fish have not been invented. Someone has still tried. The smell is from the future.',
    ),
  );
  let cakeLooks = 0;
  thing('cake', 'Birthday cake', [BREAK.cake[0], BREAK.cake[1] - 140], [60, 60], () => {
    cakeLooks++;
    if (cakeLooks === 1) {
      return narrate(
        '"HAPPY MITOSIS DAY, KEVIN & KEVIN!"',
        'Kevin divided this morning. Now there are two of him. They are both very confused about whose birthday it is.',
      );
    }
    if (cakeLooks === 3) api.achieve('cake');
    return cakeLooks === 2
      ? narrate('You look at the cake again. It looks back. It is not for you.')
      : narrate('You reach for the cake. There is no cake. There was never any cake.');
  });
  thing('cooler', 'Water cooler', [BREAK.cooler[0], BREAK.cooler[1] - 150], [70, 130], async () => {
    if (task('sponge') && !api.holding.has('water')) {
      if (!api.holding.empty) {
        await narrate('Your pseudopods are full. Deliver what you are carrying first.');
        return;
      }
      api.holding.take('water', 'A cup of ocean');
      await narrate(
        'You fill a little cup from the cooler.',
        'It is the ocean. You are carrying a cup of the ocean, through the ocean.',
      );
      return;
    }
    await narrate(
      'The water cooler. It is the ocean, in a jug.',
      'You are also in the ocean. Everyone is. Nobody has the heart to say anything.',
    );
  });
  thing('couch', 'Couch', [BREAK.couch[0], BREAK.couch[1] - 85], [160, 90], async () => {
    if (task('sponge') && api.holding.has('water')) {
      await narrate('The couch drinks to a beat. Sponges are like that.');
      const water = spongeCloseUp();
      await api.closeUp(water.spec);
      if (!water.watered()) {
        await narrate('She is still a little dry. You still have the cup.');
        return;
      }
      api.holding.drop();
      await narrate('The sponge sighs. It is now 2% bigger and 100% happier.');
      finish('sponge', 'sponge');
      return;
    }
    await narrate(
      ...(task('sponge')
        ? ['The couch looks a little dry. Sponges like a drink. The water cooler is right there.']
        : [
            'The couch. It is a sponge. It is extremely comfy.',
            'Technically, it is an animal. It is wildly ahead of schedule. Please do not tell HR.',
          ]),
    );
  });
  thing('lamp', 'Lamp', [BREAK.lamp[0], BREAK.lamp[1]], [80, 70], () =>
    narrate(
      'The lamp is a colony of glowing bacteria.',
      'They work the night shift. There is no night yet. They are very tired.',
    ),
  );

  // Steve, on his break. His break has been going for a week.
  const steve = api.addActor(STEVE_LOOK, BREAK.steve, 51);
  steve.facing = -1;
  steve.restMood = 'sad';
  steve.character.setMood('sad');
  steve.lookAt = () => [api.player.pos[0], api.player.pos[1] - 60];
  let steveTalks = 0;
  const steveLines: Line[][] = [
    [
      { who: 'steve', text: "Oh. Hi. You're new. Don't mind me. I'm on my break." },
      { who: 'steve', text: "I've been on my break for a week. Nobody's noticed." },
      { who: 'you', text: '?', mood: 'surprised' },
      {
        who: 'steve',
        text: 'The Recruiter acquired me. Slurp. It was dark in there. And warm. And... nice?',
      },
      { who: 'steve', text: "That's the scary part." },
      {
        who: 'steve',
        text: "Then it spat me out. Said I wasn't a culture fit. I've never been so relieved and so insulted.",
      },
    ],
    [
      {
        who: 'steve',
        text: 'If you go out there, stay off the vents. Unless the Recruiter is on them.',
      },
      { who: 'steve', text: "Then definitely stand next to the vents. That's a tip. From Steve." },
    ],
    [{ who: 'steve', text: "Still on break. Don't tell HR. Or do. They won't notice." }],
    [
      { who: 'narrator', text: 'Steve looks very small and very tired.' },
      { who: 'narrator', text: 'Press F to pay respects.' },
      { who: 'you', text: 'F', mood: 'sad' },
      { who: 'steve', text: '...thanks, new hire.' },
    ],
  ];
  api.addHotspot({
    id: 'steve',
    cursor: 'talk',
    label: 'Steve',
    at: () => [steve.pos[0], steve.pos[1] - 60],
    radius: [80, 80],
    standAt: [BREAK.steve[0] - 170, BREAK.steve[1] + 20],
    use: async () => {
      if (api.holding.has('flagellum')) {
        api.holding.drop();
        api.career.helped('steve');
        steve.restMood = 'happy';
        steve.character.setMood('happy');
        steve.character.boing(1.2);
        await api.say([
          { who: 'steve', text: 'Is that... my FLAGELLUM?!' },
          { who: 'steve', text: "I've been going in circles for a week! Literally! In circles!" },
          { who: 'steve', text: 'Thank you, new hire. I might even go back to work.' },
          { who: 'steve', text: '...after my break.' },
        ]);
        finish('flagellum', 'flagellum');
        return;
      }
      const lines = steveLines[Math.min(steveTalks++, steveLines.length - 1)] ?? [];
      await api.say(lines);
      if (steveTalks >= steveLines.length) api.achieve('respects');
    },
  });
}

/** Inside the fridge: everyone's lunch, labelled, and one mystery. */
function fridgeCloseUp(api: SceneApi): CloseUpSpec {
  const narrate = (...lines: string[]): Promise<void> =>
    api.say(lines.map((text) => ({ who: 'narrator' as const, text })));
  return {
    title: 'The fridge',
    size: [2.4, 1.5],
    drawing: drawFridgeInside,
    items: [
      {
        id: 'notice',
        label: 'Sign',
        at: [0, 0.6],
        radius: [0.6, 0.1],
        use: () =>
          narrate(
            '"PLEASE LABEL YOUR FOOD."',
            'Smaller: "Unlabelled food will be engulfed. So will unlabelled coworkers."',
          ),
      },
      {
        id: 'steve-lunch',
        label: "Steve's lunch",
        at: [-0.7, 0.18],
        radius: [0.24, 0.16],
        use: () =>
          narrate(
            '"STEVE\'S. DO NOT EAT." There is a bite out of it.',
            'The bite mark looks a lot like the Recruiter.',
          ),
      },
      {
        id: 'yogurt',
        label: 'Yogurt',
        at: [0.05, 0.18],
        radius: [0.18, 0.18],
        use: () =>
          narrate(
            'A pot of yogurt. "Contains 40 billion live cultures."',
            'You can hear them. They are having a meeting.',
          ),
      },
      {
        id: 'mystery',
        label: 'Mystery container',
        at: [0.72, 0.15],
        radius: [0.22, 0.18],
        use: () =>
          narrate(
            'A container with no label. It is week three.',
            'Something inside has evolved. It waves at you. You close the lid politely.',
          ),
      },
      {
        id: 'cake-slice',
        label: 'Cake slice',
        at: [-0.45, -0.38],
        radius: [0.22, 0.14],
        use: () => narrate('"KEVIN." And next to it, an identical slice: "ALSO KEVIN."'),
      },
      {
        id: 'glucose',
        label: 'Glucose',
        at: [0.45, -0.4],
        radius: [0.3, 0.12],
        use: () => narrate('Twelve glucose. Labelled "EVERYONE\'S". Nobody trusts it.'),
      },
    ],
  };
}

function drawFridgeInside(pen: DecalPen): void {
  pen.solid(rect(0, 0, 2.4, 1.5), '#b9c6ce', false);
  pen.solid(rect(0, 0, 2.2, 1.34), '#e4ecf0');
  // Shelves.
  for (const y of [-0.08, -0.56]) pen.solid(rect(0, y, 2.2, 0.05), '#c4cfd6');
  // The sign at the top.
  pen.solid(rect(0, 0.6, 1.2, 0.14), '#f5e27a');
  pen.text('PLEASE LABEL YOUR FOOD', 0, 0.6, 0.07);
  // Steve's lunch: a box with a bite out of it.
  pen.at(-0.7, 0.16, () => {
    const box = new Path2D();
    box.moveTo(-0.22, -0.12);
    box.lineTo(0.22, -0.12);
    box.lineTo(0.22, 0.04);
    // A bite out of the corner.
    box.arc(0.22, 0.12, 0.08, -Math.PI / 2, Math.PI, true);
    box.lineTo(-0.22, 0.12);
    box.closePath();
    pen.solid(box, '#9fc39a');
    pen.text("STEVE'S", -0.03, 0.02, 0.05);
    pen.text('DO NOT EAT', -0.03, -0.06, 0.035);
  });
  // Yogurt.
  pen.at(0.05, 0.16, () => {
    const pot = new Path2D();
    pot.moveTo(-0.15, 0.12);
    pot.lineTo(0.15, 0.12);
    pot.lineTo(0.11, -0.13);
    pot.lineTo(-0.11, -0.13);
    pot.closePath();
    pen.solid(pot, '#f3eee2');
    pen.solid(ellipse(0, 0.12, 0.15, 0.03), '#f6c8d4');
    pen.text('YOGURT', 0, 0, 0.045);
  });
  // The mystery container, something green inside.
  pen.at(0.72, 0.14, () => {
    const tub = new Path2D();
    tub.roundRect(-0.2, -0.12, 0.4, 0.24, 0.04);
    pen.solid(tub, '#cfe0d8');
    pen.solid(ellipse(-0.04, -0.02, 0.1, 0.06), '#7fbf6a');
    pen.solid(circle(-0.02, 0.0, 0.014), '#1c1b22', false);
    pen.solid(circle(-0.07, 0.0, 0.014), '#1c1b22', false);
    pen.text('???', 0.12, 0.06, 0.05);
  });
  // Two identical slices of cake.
  for (const [x, name] of [
    [-0.58, 'KEVIN'],
    [-0.32, 'ALSO KEVIN'],
  ] as const) {
    pen.at(x, -0.38, () => {
      const slice = new Path2D();
      slice.moveTo(-0.1, -0.08);
      slice.lineTo(0.1, -0.08);
      slice.lineTo(0, 0.1);
      slice.closePath();
      pen.solid(slice, '#f2c8d4');
      pen.text(name, 0, -0.12, 0.03);
    });
  }
  // A row of glucose.
  for (let k = 0; k < 6; k++) {
    pen.solid(hex(0.22 + k * 0.09, -0.4, 0.04), '#f2e7a8');
  }
}

/** The notice board, up close. */
function boardCloseUp(api: SceneApi): CloseUpSpec {
  const narrate = (...lines: string[]): Promise<void> =>
    api.say(lines.map((text) => ({ who: 'narrator' as const, text })));
  const note = (
    id: string,
    at: readonly [number, number],
    ...lines: string[]
  ): CloseUpSpec['items'][number] => ({
    id,
    label: 'Notice',
    at,
    radius: [0.3, 0.22],
    use: () => narrate(...lines),
  });
  return {
    title: 'Notice board',
    size: [2.4, 1.5],
    drawing: drawBoardUp,
    items: [
      note(
        'lost',
        [-0.75, 0.32],
        '"LOST: one flagellum. Slightly used. If found, return to Steve."',
      ),
      note(
        'yoga',
        [0, 0.36],
        '"MITOSIS YOGA, Thursdays."',
        '"Come with a partner. Or come alone and leave with one."',
      ),
      note(
        'extinction',
        [0.75, 0.3],
        '"DAYS SINCE LAST EXTINCTION: 0"',
        'The 0 has been rubbed out and rewritten many, many times.',
      ),
      note(
        'carpool',
        [-0.72, -0.3],
        '"CARPOOL TO THE SURFACE? Leaving in about 3 billion years."',
        '"Bring snacks."',
      ),
      note(
        'fridge',
        [0.05, -0.32],
        '"WHOEVER KEEPS ENGULFING MY LUNCH: I KNOW IT\'S YOU."',
        '"(It was me. I am sorry. I engulfed the note too, the first time.)"',
      ),
      note(
        'survey',
        [0.75, -0.3],
        '"STAFF SURVEY: How would you rate your existence? 1 2 3 4 5"',
        'Everyone has circled "3". Nobody knows what the scale means.',
      ),
    ],
  };
}

function drawBoardUp(pen: DecalPen): void {
  pen.solid(rect(0, 0, 2.4, 1.5), '#9a6c44', false);
  pen.solid(rect(0, 0, 2.24, 1.36), '#c4935e');
  const paper = (
    x: number,
    y: number,
    tilt: number,
    color: string,
    lines: readonly string[],
  ): void => {
    pen.at(
      x,
      y,
      () => {
        pen.solid(rect(0, 0, 0.56, 0.42), color);
        pen.solid(circle(0, 0.17, 0.025), '#c0404a');
        lines.forEach((line, i) => pen.text(line, 0, 0.07 - i * 0.07, 0.05));
      },
      tilt,
    );
  };
  paper(-0.75, 0.32, 0.05, '#f3eee2', ['LOST:', 'one flagellum', 'return to Steve']);
  paper(0, 0.36, -0.04, '#f5e27a', ['MITOSIS YOGA', 'Thursdays', 'bring a partner']);
  paper(0.75, 0.3, 0.06, '#f3eee2', ['DAYS SINCE LAST', 'EXTINCTION:', '0']);
  paper(-0.72, -0.3, -0.06, '#a9d4ef', ['CARPOOL TO', 'THE SURFACE?', '(3 billion yrs)']);
  paper(0.05, -0.32, 0.03, '#f4b3c6', ['WHO KEEPS', 'ENGULFING', 'MY LUNCH??']);
  paper(0.75, -0.3, -0.03, '#f3eee2', ['STAFF SURVEY', 'rate existence:', '1  2  (3)  4  5']);
}

function rect(cx: number, cy: number, w: number, h: number): Path2D {
  const p = new Path2D();
  p.rect(cx - w / 2, cy - h / 2, w, h);
  return p;
}

function hex(x: number, y: number, r: number): Path2D {
  const p = new Path2D();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    if (k === 0) p.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else p.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  p.closePath();
  return p;
}
