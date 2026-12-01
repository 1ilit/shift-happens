import { audio } from '../../audio/audio';
import { BLOOD_CLOCK, BUNKS, CHECKPOINT, GILLS, HEART, SALES, WOUND } from '../../art/scenes/blood';
import { circle, type Drawing } from '../../render/blob/blob-decals';
import {
  HR_LOOK,
  MAC_LOOK,
  PLATELET_LOOK,
  RUBY_LOOK,
  SALES_LOOK,
  VIRUS_LOOK,
} from '../../render/blob/cell-look';
import type { Actor } from '../actor';
import { idPhotoKind, setIdPhoto } from '../cast';
import { TIME_CLOCK_SIZE, timeClock } from '../props';
import type { SceneApi } from '../scene-api';
import { dayCard } from '../shift';
import type { Px } from '../walk';
import { hop } from './moves';
import { CLUES, OUTBREAK_TASKS, outbreak } from './outbreak';

/**
 * Scene 6, "The Bloodstream" (Act 3, Wednesday, Security): the leaf fell into the sea, a
 * fish ate it, and he's been "acquired" along with it. It's the Cambrian Explosion: everyone's hiring,
 * and animals have blood now. He's in Security: the immune system.
 *
 * Day: "The Outbreak". Report to Mac (Head of Security, a macrophage): it's quiet;
 * Wednesdays are always quiet. Then the alarm: something got in through a cut.
 * - Follow the trail through the vein: the cut it came in by, the business card it
 *   dropped, and Ruby, who saw it go by. Everything in the fish goes to the heart.
 * - In the heart (side area): it's dug in on the ventricle floor, an infected spot.
 *   Pop every copy of it before it scales (the minigame).
 * Five o'clock: Security does overtime.
 * Night:
 * - The thin bit of wall tears. Platelets are day crew, fast asleep in their bunks; Mito
 *   zaps them awake with a jolt of ATP and they stick together over the hole.
 * - Something got in before it closed: a virus, a "consultant", working remote from
 *   inside Sales and copying itself ("scaling"). Call Security. Mac engulfs the lot.
 * 5 AM. The request comes back ESCALATED: the Founder wants to see him.
 */

const ENERGISED_SPEED = 1.15;
const HR_SPOT: Px = [1520, 830];
/** Behind the checkpoint desk. */
/** Mac stands out front of his desk, on its left, where you can see all of him. */
const MAC_SPOT: Px = [CHECKPOINT[0] - 240, CHECKPOINT[1] + 70];
/** Ruby, catching her breath (a witness): by the gills branch. */
const RUBY_REST: Px = [960, 835];
/** Sales stands just past the end of his muscle fibre, in front, where you can see him. */
const SALES_SPOT: Px = [SALES[0] + 420, SALES[1] + 34];
/** Where the platelets sleep: the bottom row of bunks (feet, and how high up they are). */
const BUNK_LIFT = 72;
const BUNK_SPOTS: readonly Px[] = [0, 1, 2].map((k) => [BUNKS[0] - 118 + k * 116, BUNKS[1] + 20]);
/** Where they stick over the tear. */
const PATCH: readonly Px[] = [
  [WOUND[0] - 50, 760],
  [WOUND[0] + 10, 762],
  [WOUND[0] + 60, 760],
];
const PATCH_LIFT = 190;

const DAY_TASKS = OUTBREAK_TASKS;
/** Where the clues are in the vein. */
const CARD_SPOT: Px = [2560, 905];
const NIGHT_TASKS = [
  { id: 'leak', label: 'Patch the leak' },
  { id: 'intruder', label: 'Find the intruder' },
] as const;

/** Hours each task takes: 9 → 12 → 5 PM; overtime from 6 PM: → 10 PM → 5 AM. */
const HOURS: Partial<Record<string, number>> = { trail: 3, flush: 5, leak: 4, intruder: 7 };

type Phase = 'arrived' | 'day' | 'night' | 'done';

export async function bloodScript(api: SceneApi): Promise<void> {
  const { player } = api;
  if (!idPhotoKind()) setIdPhoto(true);
  player.speed = ENERGISED_SPEED;
  player.restMood = 'neutral';

  const hr = api.addActor(HR_LOOK, HR_SPOT, 7);
  hr.hide();
  hr.facing = -1;
  hr.lookAt = () => [player.pos[0], player.pos[1] - 60];

  let phase: Phase = 'arrived';
  const mac = addMac(api);
  addHunt(api, mac);
  const sales = addSales(api, mac, () => phase);
  const plates = addPlatelets(api, () => phase);
  addGills(api);
  addScenery(api);
  addLeafScrap(api);
  addNerve(api);

  // The time clock (just to look at: shifts change by themselves).
  api.addProp(timeClock(), BLOOD_CLOCK, TIME_CLOCK_SIZE);
  api.addHotspot({
    id: 'time-clock',
    label: 'Time clock',
    at: [BLOOD_CLOCK[0], BLOOD_CLOCK[1] - 100],
    radius: [70, 110],
    standAt: [BLOOD_CLOCK[0] + 20, BLOOD_CLOCK[1] + 140],
    use: async () => {
      await api.say([
        {
          who: 'narrator',
          text:
            phase === 'night'
              ? 'Still overtime. Security never really clocks out.'
              : 'You are on the clock. Ba-dum. Ba-dum.',
        },
      ]);
    },
  });

  api.onDispose(
    api.checklist.onTick((id) => {
      const hours = HOURS[id];
      if (hours) api.shift.advance(hours);
    }),
  );
  api.guardExit(
    () => false,
    () =>
      api.say([
        {
          who: 'narrator',
          text: 'The tunnel goes round and round. The whole fish is one big loop.',
        },
      ]),
  );

  /** 5 AM: Thursday. The request comes back. */
  const morning = async (): Promise<void> => {
    phase = 'done';
    await api.shift.change('day', 9);
    hr.pos = [player.pos[0] + 220, player.pos[1]];
    await hr.pop(true);
    await api.say([
      { who: 'hr', text: 'Good morning! A day AND a night in Security! What a team player!' },
      { who: 'mac', text: '(on the radio) Kid did good. Spotted the bug. Called it in.' },
      { who: 'hr', text: 'And look what came back! Your time-off request!' },
    ]);
    audio.play('punch');
    api.career.stamp('ESCALATED');
    await api.say([
      { who: 'narrator', text: '*THUNK* ESCALATED.' },
      { who: 'hr', text: 'Escalated! All the way to the top. The very top. The Founder.' },
      { who: 'hr', text: 'The Founder wants to see you. In person. Final review!' },
      { who: 'you', text: '!!', mood: 'surprised' },
      { who: 'hr', text: 'The Founder works at the surface. Which is handy, because...' },
      { who: 'hr', text: 'you are being let out. Through the gills. Hold your breath!' },
      { who: 'you', text: '?!', mood: 'surprised' },
    ]);
    // Out through the gills: the fish breathes, and the current takes him with it.
    audio.play('erupt', { pitch: 0.5 });
    api.flash();
    player.character.boing(1.4);
    await api.say([
      { who: 'narrator', text: 'The fish takes a big gulp. Everything rushes towards the gills.' },
      { who: 'narrator', text: 'Through the fronds. Out into the open sea. Whoosh.' },
      { who: 'hr', text: "(from somewhere behind you) You've been offboarded, sweetie!" },
      { who: 'mito', text: '(muffled) Finally. A company that lets you LEAVE.' },
    ]);
    await hr.pop(false);
    await api.card('Offboarded through the gills', 'Wednesday is over');
    api.finishAct();
  };

  // Development: skipping ahead (?at=clocked|five|night|dawn).
  const skipTo = ['clocked', 'five', 'night', 'dawn'].indexOf(api.checkpoint ?? '');
  await api.arrived;
  if (skipTo < 0) {
    outbreak.stage = 'quiet';
    outbreak.clues.clear();
  }
  if (skipTo >= 0) {
    api.checklist.show('Wednesday', DAY_TASKS);
    api.shift.clockIn();
    phase = 'day';
  }
  if (skipTo >= 1) {
    outbreak.stage = 'flushed';
    api.checklist.tick('trail');
    api.checklist.tick('flush');
  }
  if (skipTo >= 2) {
    phase = 'night';
    await api.shift.change('night', 18);
    api.checklist.show('Overtime', NIGHT_TASKS);
    plates.sleep();
  }
  if (skipTo >= 3) {
    plates.patch();
    sales.done();
    api.checklist.tick('leak');
    api.checklist.tick('intruder');
  }

  if (skipTo < 0) {
    await api.card(...dayCard(2, 'Act 3 · Security'));
    await api.cutscene(async () => {
      await api.say([
        { who: 'narrator', text: 'You squeeze in through a gap in a wall. Plop.' },
        { who: 'narrator', text: 'It is warm, and red, and everything is going round in circles.' },
      ]);
      await hr.pop(true);
      await api.say([
        { who: 'hr', text: 'Good morning! Big news! The Cambrian Explosion!' },
        { who: 'hr', text: 'Everyone is hiring! Animals! Eyes! Legs! Blood!' },
        { who: 'hr', text: 'So: the leaf fell. Into the sea. A fish ate it. And you, with it.' },
        { who: 'hr', text: 'We call that an acquisition. You work for the fish now!' },
        { who: 'hr', text: 'This is its bloodstream. Very new. Very this-era.' },
        { who: 'hr', text: "You're in Security. The immune system! Report to Mac. By the desk." },
        { who: 'hr', text: 'Do not worry. It is quiet. Wednesdays are always quiet.' },
        { who: 'chlo', text: '(muffled) It is DARK in here. No light! None! I am going to sleep.' },
        { who: 'mito', text: '(muffled) Finally, some peace. Goodnight, Chlo.' },
      ]);
      api.shift.clockIn();
      phase = 'day';
      api.checklist.show('Wednesday', [{ id: 'report', label: 'Report to Mac' }]);
      await hr.pop(false);
    });
  }

  // Five o'clock: Security works overtime.
  if (skipTo < 2) {
    await api.until(() => api.checklist.isDone('flush') && !api.isBusy());
    await api.cutscene(async () => {
      player.stop();
      audio.play('bell');
      await api.say([{ who: 'narrator', text: "*DING DING* Five o'clock." }]);
      hr.pos = [player.pos[0] + 220, player.pos[1]];
      await hr.pop(true);
      await api.say([
        { who: 'hr', text: 'Clocking off? Oh, sweetie. Security does overtime!' },
        { who: 'hr', text: 'Contract, clause seven: the immune system never sleeps.' },
        { who: 'mac', text: '(on the radio) Night is when the trouble gets in.' },
        { who: 'hr', text: 'Overtime! Ba-dum!' },
      ]);
      phase = 'night';
      await hr.pop(false);
      await api.shift.change('night', 18);
      api.checklist.show('Overtime', NIGHT_TASKS);
    });
    await nightfall(api, plates);
  }

  // The night's work done: five in the morning.
  await api.until(
    () => api.checklist.isDone('leak') && api.checklist.isDone('intruder') && !api.isBusy(),
  );
  await api.cutscene(async () => {
    audio.play('bell');
    await api.say([
      { who: 'narrator', text: '*DING DING* Five in the morning.' },
      { who: 'mac', text: '(on the radio) Quiet night. Well. Now it is. Clock off, rookie.' },
    ]);
    await morning();
  });
}

/**
 * A scrap of the leaf the fish ate, drifting along the vein: a corner of Green Energy's
 * cubicle row. Chlo (inside you) recognises it.
 */
function addLeafScrap(api: SceneApi): void {
  const at: Px = [1960, 1005];
  const scrap = api.addPuppet([leafScrap()], at, [130, 80]);
  let t = 0;
  api.onStep((dt) => {
    t += dt;
    scrap.moveTo([at[0] + Math.sin(t * 0.7) * 12, at[1]]);
    scrap.tilt(Math.sin(t * 0.9) * 0.1);
  });
  let looks = 0;
  api.addHotspot({
    id: 'leaf-scrap',
    label: 'A scrap of green',
    at: [at[0], at[1] - 30],
    radius: [70, 45],
    standAt: [at[0] - 120, 990],
    use: () => {
      looks++;
      return api.say(
        looks === 1
          ? [
              { who: 'narrator', text: 'A scrap of leaf, floating along the vein. Half digested.' },
              {
                who: 'chlo',
                text: '(muffled) Wait. WAIT. That is my DESK. Second cubicle on the left!',
              },
              { who: 'chlo', text: '(muffled) We had a sugar target. We HIT the sugar target.' },
              { who: 'mito', text: '(muffled) It is lunch now, Chlo. Let it go.' },
            ]
          : [{ who: 'chlo', text: '(muffled) ...Goodbye, desk.' }],
      );
    },
  });
}

/** A torn corner of leaf: green, its veins pencilled in. */
function leafScrap(): Drawing {
  return (pen) => {
    const leaf = new Path2D();
    leaf.moveTo(-0.5, -0.2);
    leaf.lineTo(-0.2, 0.15);
    leaf.lineTo(0.1, 0.05);
    leaf.lineTo(0.45, 0.2);
    leaf.lineTo(0.5, -0.1);
    leaf.lineTo(0.2, -0.3);
    leaf.lineTo(-0.1, -0.22);
    leaf.closePath();
    pen.solid(leaf, '#8cc070');
    const veins = new Path2D();
    veins.moveTo(-0.45, -0.18);
    veins.lineTo(0.42, 0.0);
    veins.moveTo(-0.1, -0.11);
    veins.lineTo(-0.05, 0.08);
    veins.moveTo(0.15, -0.06);
    veins.lineTo(0.25, -0.24);
    pen.line(veins, 2);
  };
}

/**
 * A nerve, poking through the vessel wall: press your ear to it and you can hear what the
 * fish is thinking. (Mostly food.) Hear every thought for an achievement.
 */
function addNerve(api: SceneApi): void {
  const at: Px = [2700, 640];
  api.addPuppet([nerve()], at, [90, 200]);
  const thoughts = [
    'Food?',
    'Food.',
    'Is that food? It is shiny. FOOD.',
    '...Wait. Is that a hook?',
    'Swim. Swim. Swim. Swim.',
    'Left? Left. No. Right. Left.',
    'Do I miss worms? I miss worms.',
  ];
  let heard = 0;
  api.addHotspot({
    id: 'nerve',
    label: 'A nerve',
    at: [at[0], at[1] - 100],
    radius: [50, 100],
    standAt: [at[0] - 20, 830],
    use: async () => {
      const thought = thoughts[heard % thoughts.length] ?? 'Food.';
      heard++;
      await api.say([
        ...(heard === 1
          ? [
              {
                who: 'narrator' as const,
                text: 'A nerve, through the wall. It is buzzing. You press your ear to it.',
              },
            ]
          : []),
        { who: 'narrator', text: `The fish is thinking: "${thought}"` },
      ]);
      if (heard === thoughts.length) api.achieve('fishthoughts');
    },
  });
}

/** A nerve fibre, coming out of the wall: a long wavy strand with a bulb on its end. */
function nerve(): Drawing {
  return (pen) => {
    const strand = new Path2D();
    strand.moveTo(0, -0.95);
    strand.bezierCurveTo(0.25, -0.5, -0.25, -0.1, 0.05, 0.4);
    pen.line(strand, 5);
    pen.solid(circle(0.05, 0.5, 0.13), '#f6e08a');
    for (const [dx, dy] of [
      [-0.16, 0.66],
      [0.22, 0.64],
      [0.05, 0.74],
    ] as const) {
      const twig = new Path2D();
      twig.moveTo(0.05, 0.5);
      twig.lineTo(dx, dy);
      pen.line(twig, 2);
    }
  };
}

/** Mac, Head of Security: a macrophage at the checkpoint desk. */
function addMac(api: SceneApi): Actor {
  const { player } = api;
  const mac = api.addActor(MAC_LOOK, MAC_SPOT, 71);
  mac.lookAt = () => [player.pos[0], player.pos[1] - 60];
  mac.character.setMood('determined');
  mac.restMood = 'determined';
  return mac;
}

/**
 * The Outbreak, in the vein: Mac and the alarm, then the trail. Three clues (the cut it
 * came in by, the business card it dropped, and Ruby, who saw it go by) point to the
 * heart. Everything in the fish goes to the heart, sooner or later.
 */
function addHunt(api: SceneApi, mac: Actor): void {
  const { player } = api;
  const say = (...lines: string[]): Promise<void> =>
    api.say(lines.map((text) => ({ who: 'narrator' as const, text })));

  /** Mac's hint: a short nudge towards one clue still to find. */
  const missingHint = (): string => {
    const nudge: Record<(typeof CLUES)[number], string> = {
      cut: 'Check the thin wall. Far right.',
      card: 'Look down. Things get dropped.',
      witness: 'Ask Ruby. She sees everything.',
    };
    const next = CLUES.find((c) => !outbreak.clues.has(c));
    return next ? nudge[next] : 'Go.';
  };

  // Each clue still to find glows, softly, so you can spot it from along the vein.
  const glows: [(typeof CLUES)[number], ReturnType<SceneApi['addGlow']>][] = [
    ['cut', api.addGlow([WOUND[0], WOUND[1] + 40], [260, 220], 0xfff0c0)],
    ['card', api.addGlow([CARD_SPOT[0], CARD_SPOT[1] + 10], [160, 110], 0xfff0c0)],
    ['witness', api.addGlow([RUBY_REST[0], RUBY_REST[1] - 10], [200, 180], 0xfff0c0)],
  ];
  let t = 0;
  api.onStep((dt) => {
    t += dt;
    for (const [clue, g] of glows) {
      const on = outbreak.stage === 'trail' && !outbreak.clues.has(clue);
      g.set(on ? 0.35 + Math.sin(t * 2.5) * 0.15 : 0);
    }
  });

  const found = async (clue: (typeof CLUES)[number]): Promise<void> => {
    if (outbreak.clues.has(clue)) return;
    outbreak.clues.add(clue);
    audio.play('pickup');
    if (outbreak.clues.size < CLUES.length) {
      await say(`That's a clue. (${outbreak.clues.size} of ${CLUES.length})`);
      return;
    }
    await api.say([
      {
        who: 'narrator',
        text: 'A cut. A business card. A slimy thing with a tail, heading upstream.',
      },
      {
        who: 'mito',
        text: '(muffled) Everything in this fish ends up at the heart. Sooner or later.',
      },
      { who: 'mito', text: '(muffled) So does our "consultant".' },
      { who: 'mac', text: '(on the radio) The heart. Good work, rookie. Get in there. Find it.' },
    ]);
    outbreak.stage = 'heart';
    api.checklist.tick('trail');
  };

  // Mac: the briefing, then the alarm.
  api.addHotspot({
    id: 'mac',
    cursor: 'talk',
    label: 'Mac (Security)',
    at: () => [mac.pos[0], mac.pos[1] - 120],
    radius: [110, 90],
    standAt: [MAC_SPOT[0] - 150, MAC_SPOT[1] + 70],
    use: async () => {
      if (outbreak.stage === 'quiet') {
        await api.say([
          { who: 'mac', text: 'You the new hire? Mac. Head of Security. Macrophage.' },
          { who: 'mac', text: "I don't fire people. I engulf them." },
          { who: 'mac', text: 'Relax. It is quiet. Wednesdays are always qui-' },
        ]);
        await api.cutscene(async () => {
          audio.play('siren');
          api.flash();
          mac.character.boing(1.4);
          mac.character.setMood('surprised');
          await api.say([
            { who: 'narrator', text: 'WEE-OO. WEE-OO. Every wall in the vein flashes red.' },
            { who: 'mac', text: 'Breach. Something got in through a cut. This morning.' },
            {
              who: 'mac',
              text: 'It is in here now. Moving. And it will not stay one of it for long.',
            },
            {
              who: 'mac',
              text: 'Find it, rookie. Follow the trail. Start where it came in: the thin wall, by the bunks.',
            },
          ]);
          mac.character.setMood('determined');
          outbreak.stage = 'trail';
          api.checklist.tick('report');
          api.checklist.show('Wednesday', DAY_TASKS);
        });
        return;
      }
      await api.say([
        {
          who: 'mac',
          text:
            outbreak.stage === 'trail'
              ? missingHint()
              : outbreak.stage === 'heart'
                ? 'The heart, rookie. Down the hole, front left. Go.'
                : api.shift.now === 'night'
                  ? 'Nights are when the trouble gets in. Keep your eye open. The one.'
                  : 'Heart is clear. Good work, rookie.',
        },
      ]);
    },
  });

  // Clue: the cut, in the thin bit of wall by the bunks.
  api.addHotspot({
    id: 'clue-cut',
    label: 'The thin wall',
    at: [WOUND[0], WOUND[1] - 20],
    radius: [110, 90],
    standAt: [WOUND[0], 850],
    use: async () => {
      if (outbreak.stage !== 'trail') {
        await say('A thin, pale patch of wall. Somebody should keep an eye on that.');
        return;
      }
      await say(
        'The thin wall. A fresh nick in it, already half healed. This is where it squeezed in.',
        'Caught on the edge: a scrap of something stiff and olive. A bit of cell wall. Not ours.',
      );
      await found('cut');
    },
  });

  // Clue: a business card, dropped on the floor.
  const card = api.addPuppet([businessCard()], CARD_SPOT, [90, 60]);
  api.onStep(() => {
    card.visible = outbreak.stage === 'trail' && !outbreak.clues.has('card');
  });
  api.addHotspot({
    id: 'clue-card',
    label: 'A little card',
    at: [CARD_SPOT[0], CARD_SPOT[1] - 20],
    radius: [60, 40],
    standAt: [CARD_SPOT[0] - 100, CARD_SPOT[1]],
    active: () => outbreak.stage === 'trail' && !outbreak.clues.has('card'),
    use: async () => {
      await say(
        'A business card, a bit slimy. "B. ACTERIUM. Growth Consultant. I SCALE."',
        'On the back, in crayon: "meeting @ the heart. everything goes there eventually lol"',
      );
      await found('card');
    },
  });

  // The witness: Ruby, the courier, catching her breath.
  const ruby = api.addActor(RUBY_LOOK, RUBY_REST, 72);
  ruby.facing = 1;
  ruby.lookAt = () => [player.pos[0], player.pos[1] - 60];
  ruby.shift = 'day';
  ruby.restMood = 'sleepy';
  ruby.character.setMood('sleepy');
  api.addHotspot({
    id: 'ruby',
    cursor: 'talk',
    label: 'Ruby (Courier)',
    at: () => [ruby.pos[0], ruby.pos[1] - 50],
    radius: [70, 50],
    standAt: () => [ruby.pos[0] + 140, ruby.pos[1] + 5],
    shift: 'day',
    use: async () => {
      if (outbreak.stage !== 'trail') {
        await api.say([
          {
            who: 'ruby',
            text: 'Ruby. Courier. Oxygen. Four hundred laps today. I need five minutes. Just five.',
          },
        ]);
        return;
      }
      await api.say([
        { who: 'ruby', text: 'Something slimy? With a tail? YES. It barged right past me!' },
        { who: 'ruby', text: 'Said "love the energy" and swam off. Upstream. Towards the heart.' },
        { who: 'ruby', text: 'Rude. I was doing lap four hundred and two.' },
      ]);
      await found('witness');
    },
  });
}

/** A slightly slimy business card. */
function businessCard(): Drawing {
  return (pen) => {
    const card = new Path2D();
    card.roundRect(-0.36, -0.22, 0.72, 0.44, 0.05);
    pen.solid(card, '#f4f0dc');
    pen.solid(circle(0.22, 0.08, 0.06), '#c8cc84', false);
    const lines = new Path2D();
    lines.moveTo(-0.26, 0.08);
    lines.lineTo(0.08, 0.08);
    lines.moveTo(-0.26, -0.02);
    lines.lineTo(0.16, -0.02);
    lines.moveTo(-0.26, -0.11);
    lines.lineTo(0.02, -0.11);
    pen.line(lines, 2);
  };
}

/** The way into the gills, up its branch. */
function addGills(api: SceneApi): void {
  api.addHotspot({
    id: 'gills',
    cursor: 'go',
    label: 'The gills',
    at: [GILLS[0], GILLS[1] - 100],
    radius: [110, 130],
    standAt: [GILLS[0], GILLS[1] + 30],
    use: () => api.travel('gills'),
  });
}

/**
 * Sales, a muscle cell, down the branch at the front: tired in the day (oxygen,
 * please); at night, a virus is working remote from inside it, copying itself.
 */
function addSales(api: SceneApi, mac: Actor, phase: () => Phase): { done(): void } {
  const { player } = api;
  const sales = api.addActor(SALES_LOOK, SALES_SPOT, 75);
  sales.facing = -1;
  sales.lookAt = () => [player.pos[0], player.pos[1] - 60];
  sales.restMood = 'sleepy';
  sales.character.setMood('sleepy');
  const copies = [0, 1, 2].map((k) => {
    const v = api.addActor(
      VIRUS_LOOK,
      [SALES_SPOT[0] - 60 + k * 70, SALES_SPOT[1] - 6 + (k % 2) * 8],
      76 + k,
    );
    v.facing = -1;
    v.lookAt = () => [player.pos[0], player.pos[1] - 60];
    v.restMood = 'smug';
    v.character.setMood('smug');
    v.hide();
    return v;
  });
  let infected = true;
  const done = (): void => {
    infected = false;
    for (const v of copies) v.hide();
  };

  const pitch = async (): Promise<void> => {
    await api.say([
      { who: 'sales', text: "Oh! Hi! Never better! We've hired a consultant!" },
      { who: 'sales', text: 'He works remote. From inside me. He says we need to scale.' },
    ]);
    const [first] = copies;
    if (first) await first.pop(true);
    await api.say([
      { who: 'consultant', text: 'Hey! Love the energy. I help teams scale. Fast.' },
      { who: 'consultant', text: 'Step one: make copies of me. Step two: more copies of me.' },
    ]);
    for (const v of copies.slice(1)) {
      audio.play('pop', { pitch: 1.3 });
      await v.pop(true);
    }
    await api.say([
      { who: 'consultant', text: '(all three) See? Scaling!' },
      { who: 'sales', text: "...I don't feel great, actually." },
    ]);
    const pick = await api.choose(
      { who: 'consultant', text: 'So. Can I walk you through the deck?' },
      ['Call Security', 'Hear him out'],
    );
    if (pick === 1) {
      await api.say([
        { who: 'consultant', text: 'Love it. Slide one: you. Slide two: also me.' },
        { who: 'consultant', text: 'Slide three: synergy. You, but with my DNA in you.' },
        { who: 'consultant', text: 'Slide four: there is no slide four. Only more of me.' },
        { who: 'narrator', text: 'Another copy pops out of Sales. You call Security.' },
      ]);
      api.achieve('pitch');
    }
    await api.say([
      { who: 'narrator', text: 'You hit the panic button. It is shaped like a lymph node.' },
    ]);
    // Mac arrives, and engulfs the lot. You step back out of the way first, and Mac
    // works a little in front of everyone, so it covers whoever it swallows (and you).
    await player.walkTo([SALES[0] + 170, SALES[1] + 24]);
    player.lookAt = () => [SALES_SPOT[0], SALES_SPOT[1] - 60];
    mac.hide();
    mac.pos = [SALES_SPOT[0] - 260, SALES_SPOT[1]];
    mac.facing = 1;
    await mac.pop(true);
    await api.say([{ who: 'mac', text: 'Somebody order security?' }]);
    for (const v of copies) {
      await hop(api, mac, [v.pos[0] - 20, v.pos[1] + 14], 0);
      audio.play('slurp', { pitch: 0.6 });
      await v.pop(false);
      mac.character.boing(1.2);
    }
    infected = false;
    sales.restMood = 'happy';
    sales.character.setMood('happy');
    await api.say([
      { who: 'narrator', text: '*GULP* *GULP* *GULP*' },
      {
        who: 'mac',
        text: "Viruses. Can't do a thing by themselves. Need your cells to do the work.",
      },
      { who: 'mac', text: 'Consultants.' },
      {
        who: 'sales',
        text: 'I feel so much better. Thank you! Oh, I am going to close SO many deals.',
      },
      { who: 'mac', text: 'You called it in, rookie. That is the job. Good instincts.' },
    ]);
    api.achieve('immune');
    api.career.helped('sales');
    await mac.pop(false);
    mac.pos = [...MAC_SPOT];
    mac.facing = 1;
    await mac.pop(true);
    player.lookAt = () => null;
    api.checklist.tick('intruder');
  };

  api.addHotspot({
    id: 'sales',
    cursor: 'talk',
    label: 'Sales (Muscle)',
    at: () => [sales.pos[0], sales.pos[1] - 60],
    radius: [90, 60],
    standAt: [SALES[0] + 290, SALES[1] + 30],
    use: async () => {
      if (phase() === 'night' && api.checklist.isDone('leak') && infected) {
        await pitch();
        return;
      }
      if (phase() === 'night' && !api.checklist.isDone('leak')) {
        await api.say([
          { who: 'sales', text: 'Is that... a draught? Something is leaking somewhere.' },
        ]);
        return;
      }
      if (api.holding.has('o2')) {
        api.holding.drop();
        sales.restMood = 'happy';
        sales.character.setMood('happy');
        await api.say([
          { who: 'narrator', text: 'You hand over the oxygen. Sales inhales it. All of it.' },
          { who: 'sales', text: 'OHHH. Oxygen. I can feel my quarter turning around.' },
          { who: 'sales', text: 'Where is Ruby? Usually Ruby. Never mind. Thank you!' },
          { who: 'narrator', text: 'The way back is the long way. All the way round the fish.' },
          {
            who: 'narrator',
            text: 'The heart. The gills. The heart again. The commute takes all day.',
          },
        ]);
        api.achieve('commute');
        api.career.helped('ruby');
        api.checklist.tick('oxygen');
        return;
      }
      await api.say([
        api.checklist.isDone('oxygen')
          ? { who: 'sales', text: 'Closing deals. Contracting. That is what muscles do. Ha!' }
          : {
              who: 'sales',
              text: "Sales. A muscle. Tired. It's after lunch. Is the oxygen coming?",
            },
      ]);
    },
  });
  return { done };
}

/**
 * The platelets (the day crew, for leaks), asleep in their bunks at night. The wall tears
 * at nightfall; they won't wake up until Mito gives them a jolt of ATP.
 */
function addPlatelets(api: SceneApi, phase: () => Phase): { sleep(): void; patch(): void } {
  const plates = BUNK_SPOTS.map((spot, k) => {
    const p = api.addActor(PLATELET_LOOK, spot, 81 + k);
    p.lift = BUNK_LIFT;
    p.restMood = 'sleepy';
    p.character.setMood('sleepy');
    p.hide();
    return p;
  });
  let asleep = false;
  let patched = false;
  const tear = api.addGlow([WOUND[0], WOUND[1] + 10], [220, 200], 0x501020);
  for (const spot of BUNK_SPOTS) {
    api.snooze([spot[0], spot[1] - BUNK_LIFT - 50], () => asleep);
  }

  const sleep = (): void => {
    for (const p of plates) {
      p.pos = [...(BUNK_SPOTS[plates.indexOf(p)] ?? [0, 0])];
      p.lift = BUNK_LIFT;
      void p.pop(true);
    }
    asleep = true;
    tear.set(1);
  };
  const patch = (): void => {
    asleep = false;
    patched = true;
    tear.set(0);
    plates.forEach((p, k) => {
      p.pos = [...(PATCH[k] ?? [0, 0])];
      p.lift = PATCH_LIFT;
      p.restMood = 'happy';
      p.character.setMood('happy');
      if (!p.visible) void p.pop(true);
    });
  };

  api.addHotspot({
    id: 'bunks',
    label: 'Platelet bunks',
    at: [BUNKS[0], BUNKS[1] - 140],
    radius: [200, 110],
    standAt: [BUNKS[0], BUNKS[1] + 40],
    use: async () => {
      if (!asleep) {
        await api.say([
          {
            who: 'narrator',
            text: patched
              ? 'The bunks are empty. The platelets are still stuck to the wall. Proudly.'
              : 'Little bunks, like a capsule hotel. PLATELETS (day crew). Empty: they are out on call.',
          },
        ]);
        return;
      }
      await api.say([
        { who: 'narrator', text: 'Three platelets, fast asleep. Snoring tiny snores.' },
        { who: 'you', text: '!!', mood: 'determined' },
        { who: 'plates', text: '(asleep) ...five more minutes... day crew...' },
        {
          who: 'mito',
          text: '(muffled) Oh, for... Hold still. One jolt of ATP. Do not get used to it.',
        },
      ]);
      audio.play('erupt', { pitch: 1.8, volume: 0.5 });
      api.flash();
      asleep = false;
      for (const p of plates) {
        p.restMood = 'surprised';
        p.character.setMood('surprised');
      }
      await api.say([
        { who: 'narrator', text: '*BZZT*' },
        { who: 'plates', text: '(all three) WE ARE AWAKE. WHAT IS LEAKING.' },
      ]);
      for (const [k, p] of plates.entries()) {
        await hop(api, p, PATCH[k] ?? [0, 0], PATCH_LIFT);
      }
      audio.play('squeak', { pitch: 0.7 });
      tear.set(0);
      patched = true;
      for (const p of plates) {
        p.restMood = 'happy';
        p.character.setMood('happy');
      }
      await api.say([
        {
          who: 'narrator',
          text: 'They stick to the wall. Then to each other. Then to the wall again.',
        },
        { who: 'plates', text: '(all three) TEAM BUILDING.' },
        { who: 'plates', text: '(tiny) leak patched. we are a clot now. we are so proud.' },
        {
          who: 'mac',
          text: '(on the radio) Breach sealed. But something got in first. Small. Shady.',
        },
        {
          who: 'mac',
          text: '(on the radio) Check the departments, rookie. Start with the tired ones.',
        },
      ]);
      api.achieve('clot');
      api.checklist.tick('leak');
    },
  });
  api.addHotspot({
    id: 'wound',
    label: 'The wall',
    // Night only: by day the same patch of wall is the trail's clue.
    active: () => phase() === 'night' || patched,
    at: [WOUND[0], WOUND[1]],
    radius: [110, 90],
    standAt: [WOUND[0], 830],
    use: () =>
      api.say([
        {
          who: 'narrator',
          text:
            phase() === 'night' && !patched
              ? 'A tear in the wall! The fish is leaking. Someone needs to patch this. Platelets?'
              : patched
                ? 'Three platelets, stuck over the tear, holding hands. Very proud.'
                : 'A thin, worn bit of wall. Someone has put up a sign: WET PAINT. It is not paint.',
        },
      ]),
  });
  return { sleep, patch };
}

/** Night falls on the bloodstream: the thin wall tears, and the platelets are asleep. */
async function nightfall(api: SceneApi, plates: { sleep(): void }): Promise<void> {
  plates.sleep();
  await api.cutscene(async () => {
    await api.wait(0.6);
    audio.play('bonk', { pitch: 0.5 });
    api.flash();
    await api.say([
      { who: 'narrator', text: '*rrrRRIP*' },
      { who: 'narrator', text: 'Somewhere down the tunnel, a tearing sound.' },
      {
        who: 'mac',
        text: '(on the radio) Breach! East wall! The thin bit! Something could get in!',
      },
      {
        who: 'mac',
        text: '(on the radio) Leaks are platelet work. Platelets are day crew. Asleep.',
      },
      { who: 'mac', text: '(on the radio) Bunks are up the back, east end. Wake them up.' },
    ]);
  });
}

/** The heart, and a few other things to look at. */
function addScenery(api: SceneApi): void {
  let beats = 0;
  api.addHotspot({
    id: 'heart',
    cursor: 'go',
    label: 'The heart',
    at: [HEART[0], HEART[1] - 10],
    radius: [150, 150],
    standAt: [HEART[0] + 30, HEART[1] - 55],
    use: async () => {
      beats++;
      if (beats === 1) {
        await api.say([
          {
            who: 'narrator',
            text: 'A hole in the floor, with flaps. From down in it: ba-dum. Ba-dum.',
          },
          { who: 'narrator', text: 'Every vein in the fish leads here, sooner or later.' },
          { who: 'mito', text: '(muffled) It has been doing that all day. Respect.' },
        ]);
      }
      api.travel('heart');
    },
  });
  api.addHotspot({
    id: 'capillary',
    label: 'Capillary',
    at: [1300, 420],
    radius: [80, 60],
    standAt: [1300, 820],
    use: () =>
      api.say([
        { who: 'narrator', text: 'The little gap in the wall you squeezed in through.' },
        { who: 'narrator', text: 'It is the size of exactly one cell. Very exclusive.' },
      ]),
  });
}
