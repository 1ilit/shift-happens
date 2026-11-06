import { audio } from '../../audio/audio';
import {
  COWORKERS,
  DESK,
  MITO_SPOT,
  OFFICE_LANES,
  POSTERS,
  BREAK_DOOR,
  PLAZA,
  PRINTER,
  SUGGESTION_BOX,
  VENTS,
  FLAGELLUM,
} from '../../art/scenes/office';
import {
  DENNIS_LOOK,
  GARY_LOOK,
  HR_LOOK,
  LUMI_LOOK,
  LYSO_LOOK,
  MITO_LOOK,
  PAM_LOOK,
  PRINTER_LOOK,
  RECRUITER_LOOK,
} from '../../render/blob/cell-look';
import type { Actor } from '../actor';
import { LensView } from '../lens-view';
import { setIdPhoto } from '../cast';
import { TIME_CLOCK_SIZE, timeClock } from '../props';
import type { SceneApi } from '../scene-api';
import { clampToWalkable, type Px } from '../walk';
import { deskCloseUp } from './desk';
import { hop } from './moves';
import { printerJamCloseUp } from './printer-jam';
import { contractCloseUp } from './contract';

/**
 * Scene 3, "First Shift": HR shows the blob his desk and his first target (energy), but
 * he has no energy department, so he's slow and droopy. Across the plaza, the Recruiter
 * prowls around a grumpy little orange bean. Lure the Recruiter onto the vents as they
 * erupt (three hits and it gives up), then swallow the bean: Mito, the powerhouse, fills
 * the empty spot inside him. Energy target met; promoted.
 *
 * Two shifts: by day, Pam's on, the vents erupt in turn and the Recruiter hunts. At night,
 * Dennis and Lyso the janitor are on, the vents are off, and the Recruiter falls asleep
 * wherever it's standing. At nine sharp, every vent goes off at once: if it dozed off on
 * one, it gets a very rude awakening.
 */

/** How the vents cycle: each rumbles, erupts, then rests; they take turns left to right. */
const VENT_CYCLE = 5;
const VENT_STAGGER = VENT_CYCLE / 3;
const RUMBLE = 1;
const ERUPT = 1.4;
/** How close counts as "on the vent" when it goes off. */
const VENT_REACH = 135;
/** The time clock, just behind the walkway by the entrance. */
const TIME_CLOCK: Px = [330, 845];
/** Where Lyso mops on the night shift, between the first two vents. */
const LYSO_SPOT: Px = [2660, 1075];
/** Night security's post, by the entrance. */
const LUMI_SPOT: Px = [150, 880];

/** Tired without an energy department; zippy with one. */
const TIRED_SPEED = 0.8;
const ENERGISED_SPEED = 1.15;

export async function officeScript(api: SceneApi): Promise<void> {
  const { player } = api;
  // He has his ID photo by now (also when jumping straight here).
  setIdPhoto(true);
  // HR waits on the walkway, just below the desk nook.
  const hr = api.addActor(HR_LOOK, [DESK[0] + 230, 960], 7);
  hr.hide();
  hr.facing = -1;
  hr.lookAt = () => [player.pos[0], player.pos[1] - 60];
  const mito = api.addActor(MITO_LOOK, MITO_SPOT, 21);
  mito.character.setMood('annoyed');
  mito.lookAt = () => [player.pos[0], player.pos[1] - 60];
  // Waits just past Mito, well clear of the vents.
  const recruiter = api.addActor(RECRUITER_LOOK, [MITO_SPOT[0] + 170, MITO_SPOT[1] + 30], 22);
  recruiter.speed = 0.5;
  recruiter.lookAt = () => [player.pos[0], player.pos[1] - 60];
  let mitoFound = false;

  addCoworkers(api);
  addLyso(api);
  addLumi(api);
  api.addProp(timeClock(), TIME_CLOCK, TIME_CLOCK_SIZE);
  api.addHotspot({
    id: 'time-clock',
    label: 'Time clock',
    at: [TIME_CLOCK[0], TIME_CLOCK[1] - 100],
    radius: [70, 110],
    standAt: [TIME_CLOCK[0] + 20, TIME_CLOCK[1] + 140],
    use: async () => {
      if (api.shift.unlocked) {
        audio.play('punch');
        await api.say([
          { who: 'narrator', text: '*ka-CHUNK*. Clocked in. Again. Day 1.' },
          { who: 'narrator', text: 'It is always Day 1. Day 2 is scheduled for the Cambrian.' },
        ]);
        return;
      }
      await api.say([
        {
          who: 'narrator',
          text: "The time clock. It says nine o'clock. It always says nine o'clock.",
        },
        { who: 'narrator', text: 'You wriggle your brand-new punch card into the slot.' },
      ]);
      audio.play('punch');
      await api.say([{ who: 'narrator', text: '*ka-CHUNK*' }]);
      api.shift.unlock();
      api.checklist.tick('clock');
      api.achieve('clockin');
      await api.say([
        { who: 'hr', text: '(from very far away) Clocked in! Your very first shift!' },
        {
          who: 'hr',
          text: '(from very far away) We run two: day crew, night crew. Same office, different everybody.',
        },
        {
          who: 'hr',
          text: '(from very far away) Life never stops, sweetie. Neither does Life, Inc.',
        },
        {
          who: 'narrator',
          text: '(Press SHIFT, or click the card in the corner, to change shifts.)',
        },
      ]);
    },
  });
  const printer = addPrinter(api);
  // Motivational posters on the back wall.
  const poster = (id: string, at: Px, lines: string[]): void =>
    api.addHotspot({
      id,
      label: 'Poster',
      at,
      radius: [90, 80],
      standAt: [at[0], 760],
      use: () => api.say(lines.map((text) => ({ who: 'narrator' as const, text }))),
    });
  poster('poster-hang', POSTERS.hang, [
    'HANG IN THERE.',
    'The cell in the picture has been hanging there for 200 million years. It is fine. It says it is fine.',
  ]);
  poster('poster-teamwork', POSTERS.teamwork, [
    'TEAMWORK: "Together, we are a biofilm."',
    'Underneath, smaller: "Individually, we are lunch."',
  ]);
  api.addHotspot({
    id: 'break-room',
    cursor: 'go',
    label: 'Break room',
    at: [BREAK_DOOR[0], BREAK_DOOR[1] - 80],
    radius: [80, 110],
    standAt: [BREAK_DOOR[0], BREAK_DOOR[1] + 20],
    use: () => api.travel('breakroom'),
  });
  // The suggestion box: HR reads the suggestion out at the promotion.
  let suggested = false;
  api.addHotspot({
    id: 'suggestions',
    label: 'Suggestion box',
    at: [SUGGESTION_BOX[0], SUGGESTION_BOX[1] - 60],
    radius: [70, 80],
    standAt: [SUGGESTION_BOX[0] - 120, SUGGESTION_BOX[1]],
    use: async () => {
      if (suggested) {
        await api.say([{ who: 'narrator', text: 'The box is full. It is always full.' }]);
        return;
      }
      suggested = true;
      api.achieve('legs');
      await api.say([
        { who: 'narrator', text: 'A suggestion box. Anonymous, it says.' },
        { who: 'you', text: '...!', mood: 'determined' },
        { who: 'narrator', text: 'You wriggle in a suggestion: LEGS.' },
        { who: 'narrator', text: 'Somewhere, HR feels a disturbance.' },
      ]);
    },
  });
  api.addHotspot({
    id: 'desk',
    label: 'Your desk',
    at: [DESK[0], DESK[1] - 20],
    radius: [130, 60],
    standAt: [DESK[0], DESK[1] + 190],
    use: () => api.closeUp(deskCloseUp(api)),
  });
  const recruiterState = addRecruiter(api, recruiter);
  addMito(
    api,
    mito,
    () => recruiterState.gone,
    () => (mitoFound = true),
  );

  addFlagellum(api);

  // Can't leave until the intern tasks are done and HR has signed off.
  let promoted = false;
  api.guardExit(
    () => promoted,
    async () => {
      await api.say([
        {
          who: 'hr',
          text: mitoFound
            ? '(from very far away) Intern tasks first, Intern!'
            : '(from very far away) Energy target, new hire! End of day!',
        },
      ]);
    },
  );

  await api.arrived;
  await api.cutscene(async () => {
    await hr.pop(true);
    await api.say([
      { who: 'hr', text: 'Welcome to the floor! And here is... your desk!' },
      { who: 'you', text: '!', mood: 'happy' },
      { who: 'hr', text: "It's a dent. In a rock. Very exclusive." },
      { who: 'hr', text: "Your first target: energy. Make some. That's the whole job." },
      { who: 'you', text: '...?', mood: 'surprised' },
      { who: 'hr', text: "Oh, right. Your energy department is vacant. That's... a you problem." },
      { who: 'hr', text: 'Find one by end of day! Or end of night. We run both.' },
      { who: 'hr', text: "But first: clock in! Time clock's right by the door. Chop chop!" },
    ]);
    api.checklist.show('First shift', [
      { id: 'clock', label: 'Clock in' },
      { id: 'energy', label: 'Find an energy department' },
    ]);
    await hr.pop(false);
    // No energy: slow and droopy until he finds some.
    player.speed = TIRED_SPEED;
    player.restMood = 'sad';
    player.character.setMood('sad');
    await api.say([{ who: 'narrator', text: 'You feel very, very tired. Like a Monday.' }]);
  });

  // With energy, he can finally be hired properly: a contract, then intern tasks.
  await api.until(() => mitoFound);
  await api.cutscene(async () => {
    api.checklist.tick('energy');
    hr.pos = [player.pos[0] + 200, player.pos[1]];
    await hr.pop(true);
    await api.say([
      { who: 'hr', text: 'Energy department: FILLED! Look at you, a whole eukaryote!' },
      { who: 'mito', text: '(muffled) Do not call me a department.' },
      { who: 'hr', text: 'Which means you can finally be HIRED. Properly. With paperwork!' },
      { who: 'hr', text: 'Read it carefully. Or do not. Nobody does.' },
    ]);
    const contract = contractCloseUp(api);
    await api.closeUp(contract.spec);
    while (!contract.isSigned()) {
      await api.say([
        { who: 'hr', text: 'You have to sign it, sweetie. Sign here, here, and... here.' },
      ]);
      await api.closeUp(contract.spec);
    }
    api.achieve('hired');
    await api.card('Hired!', 'Intern (unpaid)');
    await api.say([
      { who: 'hr', text: 'Welcome aboard, Intern! Here is your task list.' },
      { who: 'hr', text: 'Find me by the exit when it is done. Chop chop!' },
    ]);
    api.checklist.show('Intern tasks', INTERN_TASKS);
    // Anything already done counts.
    if (printer.isFixed()) api.checklist.tick('jam');
    await hr.pop(false);
  });

  // The sign-off: HR waits by the exit for the finished task list.
  await api.until(() => api.checklist.allDone && player.pos[0] > SIGN_OFF_X);
  await api.cutscene(async () => {
    player.stop();
    api.achieve('intern');
    hr.pos = [player.pos[0] + 220, player.pos[1]];
    await hr.pop(true);
    await api.say([
      { who: 'hr', text: 'Printer fixed, coffee brewed, Steve reunited, couch watered!' },
      { who: 'hr', text: 'Intern of the month. And it is only Day 1. It is always Day 1.' },
      { who: 'hr', text: 'Which means... a promotion!' },
      ...(suggested
        ? [
            { who: 'hr' as const, text: "Oh, and someone suggested 'legs'. Anonymously." },
            { who: 'hr' as const, text: 'Noted! Shelved. Revisit in about 500 million years.' },
          ]
        : []),
    ]);
    audio.play('bell');
    await api.say([{ who: 'narrator', text: '*DING DING* The end-of-shift bell.' }]);
    await api.card('Promoted!', 'Intern → Associate');
    await api.say([{ who: 'hr', text: 'Off you go, Associate! The exit is that way.' }]);
    promoted = true;
    await hr.pop(false);
  });
}

/** The intern's task list, handed over with the contract. */
const INTERN_TASKS = [
  { id: 'jam', label: 'Fix the printer jam' },
  { id: 'coffee', label: 'Refill the ATP brewer' },
  { id: 'flagellum', label: "Return Steve's flagellum" },
  { id: 'sponge', label: 'Water the couch' },
] as const;

/** Walking past here with the task list done brings HR over for the sign-off. */
const SIGN_OFF_X = 4000;

/**
 * Steve's lost flagellum: a long wiggly whip lying out in the plaza, past the vents. Once
 * it's on the task list, it can be picked up (and returned to Steve in the break room).
 */
function addFlagellum(api: SceneApi): void {
  const at = FLAGELLUM;
  let taken = false;
  api.addHotspot({
    id: 'flagellum',
    label: 'Something wiggly',
    at: [at[0], at[1] - 10],
    radius: [90, 40],
    standAt: [at[0], at[1] - 110],
    active: () => !taken,
    use: async () => {
      if (!api.checklist.has('flagellum')) {
        await api.say([
          { who: 'narrator', text: 'A long, wiggly whip, lying on the floor. A flagellum.' },
          { who: 'narrator', text: 'Someone is missing this. Someone is going in circles.' },
        ]);
        return;
      }
      if (!api.holding.empty) {
        await api.say([
          {
            who: 'narrator',
            text: 'Your pseudopods are full. Deliver what you are carrying first.',
          },
        ]);
        return;
      }
      taken = true;
      api.holding.take('flagellum', "Steve's flagellum");
      await api.say([
        { who: 'narrator', text: "You pick up the flagellum. It's still a little wiggly." },
        { who: 'narrator', text: 'Steve is in the break room. Probably still on his break.' },
      ]);
    },
  });
}

/** Coworkers standing around the floor, each good for a line or two. */
function addCoworkers(api: SceneApi): void {
  const { player } = api;
  const look = (a: Actor): void => {
    a.lookAt = () => [player.pos[0], player.pos[1] - 60];
  };
  const pam = api.addActor(PAM_LOOK, COWORKERS.pam, 31);
  pam.shift = 'day';
  const dennis = api.addActor(DENNIS_LOOK, COWORKERS.dennis, 32);
  dennis.shift = 'night';
  dennis.character.setMood('sad');
  const gary = api.addActor(GARY_LOOK, [330, 1140], 33);
  for (const a of [pam, dennis, gary]) look(a);
  let pamTalks = 0;
  let dennisTalks = 0;
  // Pam (days) and Dennis (nights) share a desk and have never met; you carry the notes.
  let notes: 'none' | 'to-dennis' | 'to-pam' | 'done' = 'none';

  api.addHotspot({
    id: 'pam',
    cursor: 'talk',
    label: 'Pam',
    shift: 'day',
    at: () => [pam.pos[0], pam.pos[1] - 50],
    radius: [70, 70],
    standAt: [COWORKERS.pam[0] + 150, COWORKERS.pam[1] + 70],
    use: () => {
      pamTalks++;
      if (notes === 'to-pam' && api.holding.has('note-dennis')) {
        notes = 'done';
        api.holding.drop();
        api.achieve('notes');
        return api.say([
          { who: 'pam', text: 'A reply! From the night person! Read it, read it!' },
          { who: 'narrator', text: '"Dear day person. Wasn\'t me. It was the janitor."' },
          { who: 'pam', text: 'The JANITOR? The janitor ate my yogurt?' },
          { who: 'pam', text: 'Is that even allowed? Is that a lysosome thing?' },
        ]);
      }
      if (notes === 'none' && pamTalks >= 2) {
        if (!api.holding.empty) {
          return api.say([
            { who: 'pam', text: 'I need a favour, but you look busy. And full. Come back empty!' },
          ]);
        }
        notes = 'to-dennis';
        api.holding.take('note-pam', "Pam's sticky note");
        return api.say([
          { who: 'pam', text: 'Oh! Can you give this to the night shift? To Dennis?' },
          { who: 'pam', text: "We share a desk. I've never met him. He works nights." },
          { who: 'pam', text: "It's about my yogurt. He knows what he did." },
          { who: 'narrator', text: 'You take the sticky note. It is very sticky.' },
        ]);
      }
      return api.say(
        pamTalks === 1
          ? [
              { who: 'pam', text: 'Ooh, new! Hi! Did you hear?' },
              { who: 'pam', text: 'The Recruiter acquired Steve. Just... slurp. Gone.' },
              {
                who: 'pam',
                text: 'He came back out, but he was never the same. He works in the break room now.',
              },
              { who: 'pam', text: "Don't let it touch you. And DON'T go near the bean." },
            ]
          : api.checklist.isDone('energy') || api.checklist.has('jam')
            ? [
                { who: 'pam', text: 'Wait. Wait wait wait.' },
                { who: 'pam', text: 'Is this... a eukaryote?' },
                { who: 'you', text: '!', mood: 'happy' },
                { who: 'pam', text: 'I am telling EVERYONE.' },
              ]
            : [{ who: 'pam', text: 'The bean is SO rude. I love it.' }],
      );
    },
  });
  api.addHotspot({
    id: 'dennis',
    cursor: 'talk',
    label: 'Dennis',
    shift: 'night',
    at: () => [dennis.pos[0], dennis.pos[1] - 50],
    radius: [70, 70],
    standAt: [COWORKERS.dennis[0] - 30, COWORKERS.dennis[1] - 120],
    use: () => {
      if (notes === 'to-dennis' && api.holding.has('note-pam')) {
        notes = 'to-pam';
        api.holding.take('note-dennis', "Dennis's reply");
        return api.say([
          { who: 'narrator', text: 'You hand Dennis the sticky note.' },
          { who: 'dennis', text: '"Dear night person. Stop eating my yogurt." Huh.' },
          { who: 'dennis', text: "I don't eat yogurt. I'm a cell. I engulf yogurt. Different." },
          { who: 'dennis', text: 'And I never have. Here. Give her this.' },
          { who: 'narrator', text: 'He scribbles a reply. You are now holding a different note.' },
        ]);
      }
      dennisTalks++;
      if (dennisTalks >= 3) {
        api.achieve('doge');
        return api.say([{ who: 'dennis', text: 'such queue. very wait. wow.' }]);
      }
      return api.say(
        dennisTalks === 1
          ? [
              { who: 'dennis', text: 'Night shift. Nobody comes by on the night shift.' },
              { who: 'dennis', text: "I've been in the queue for the printer since the Cambrian." },
              {
                who: 'dennis',
                text: "...Not this Cambrian. The one before. There's always another one.",
              },
              { who: 'dennis', text: "I don't even remember what I wanted to print." },
            ]
          : [{ who: 'dennis', text: 'Still waiting. The queue is a state of mind.' }],
      );
    },
  });
  api.addHotspot({
    id: 'gary',
    cursor: 'talk',
    label: 'Gary',
    at: () => [gary.pos[0], gary.pos[1] - 40],
    radius: [80, 60],
    standAt: [430, 1040],
    use: () =>
      api.say([
        { who: 'gary', text: 'Told you. Eventually.' },
        { who: 'gary', text: "Tip: the vents go off left to right. The big one can't count." },
        { who: 'gary', text: 'And at nine sharp they all go at once. Ask anyone who naps on one.' },
      ]),
  });
}

/**
 * The printer: a cell stuck halfway through dividing for three days, its two halves
 * straining against each other. A helpful nudge finishes the job: two printers, now.
 */
function addPrinter(api: SceneApi): { isFixed: () => boolean } {
  const { player } = api;
  const halves = [-1, 1].map((side) => {
    const half = api.addActor(PRINTER_LOOK, [PRINTER[0] + side * 30, PRINTER[1]], 40 + side);
    half.facing = -side;
    half.character.setMood('determined');
    return half;
  });
  let divided = false;
  // Straining: a shudder every couple of seconds.
  let strain = 0;
  api.onStep((dt) => {
    strain += dt;
    if (divided || strain < 1.8) return;
    strain = 0;
    for (const half of halves) half.character.boing(0.5);
  });

  api.addHotspot({
    id: 'printer',
    cursor: 'talk',
    label: 'The printer',
    at: [PRINTER[0], PRINTER[1] - 50],
    radius: [110, 70],
    standAt: [PRINTER[0] + 140, PRINTER[1] - 20],
    use: async () => {
      if (divided) {
        await api.say([
          { who: 'narrator', text: 'Two printers. Twice the paper jams.' },
          { who: 'printer', text: '(both halves) PC LOAD LETTER.' },
        ]);
        return;
      }
      await api.say([
        {
          who: 'narrator',
          text: 'The office printer. It has been trying to divide for three days.',
        },
        { who: 'printer', text: 'Nnnnnngh.' },
        { who: 'narrator', text: 'A sticky note on it says PAPER JAM. You open it up.' },
      ]);
      const jam = printerJamCloseUp(api);
      await api.closeUp(jam.spec);
      if (!jam.isFixed()) {
        await api.say([{ who: 'printer', text: '(still jammed) Nnnnngh.' }]);
        return;
      }
      player.character.boing(0.8);
      divided = true;
      await Promise.all(
        halves.map((half, i) =>
          hop(api, half, [PRINTER[0] + (i === 0 ? -95 : 95), PRINTER[1] + 6], 0),
        ),
      );
      for (const half of halves) half.character.setMood('happy');
      await api.say([
        { who: 'printer', text: 'Thank you!' },
        { who: 'printer', text: '(the other half) Thank you!' },
        { who: 'narrator', text: 'Now there are two printers. Neither of them works.' },
        { who: 'printer', text: '(both halves) PC LOAD LETTER.' },
        { who: 'narrator', text: 'Nobody knows what that means. Nobody ever has.' },
      ]);
      api.achieve('jam');
      if (api.checklist.has('jam')) api.checklist.tick('jam');
    },
  });
  return { isFixed: () => divided };
}

/**
 * The Recruiter: prowls the plaza, slides after the blob when he comes in, and swallows
 * him if it catches him (then spits him back out at the plaza's edge: not a culture fit).
 * The vents erupt in turn; caught on one, it shrinks back. Three hits and it gives up.
 */
function addRecruiter(api: SceneApi, recruiter: Actor): { gone: boolean } {
  const { player } = api;
  const state = { gone: false, hits: 0, met: false };
  const home: Px = [...recruiter.pos];
  const glows = VENTS.map((v) => api.addGlow(v, [180, 460], 0xff9a50));
  let clock = 0;
  const burned = new Set<number>();
  let singed = 0;
  /** Seconds left of nine o'clock: every vent erupting at once, as the day shift starts. */
  let morning = 0;
  const erupting = VENTS.map(() => false);
  let asleep = false;
  const sleep = (on: boolean): void => {
    asleep = on;
    recruiter.stop();
    recruiter.character.setMood(on ? 'sleepy' : 'neutral');
  };
  api.shift.onChange((shift) => {
    if (state.gone) return;
    if (shift === 'night') {
      sleep(true);
      return;
    }
    morning = ERUPT + 0.3;
    burned.clear();
  });
  if (api.shift.now === 'night') sleep(true);

  api.addHotspot({
    id: 'recruiter',
    cursor: 'talk',
    label: 'The Recruiter',
    at: () => [recruiter.pos[0], recruiter.pos[1] - 80],
    radius: [130, 110],
    standAt: () => [recruiter.pos[0] - 260, recruiter.pos[1]],
    active: () => !state.gone,
    use: () =>
      api.say(
        asleep
          ? [
              { who: 'recruiter', text: '(asleep) ...mmm... synergy... ...circle back...' },
              { who: 'narrator', text: 'It is fast asleep. It is right where it stopped.' },
            ]
          : [{ who: 'recruiter', text: 'Come a liiittle closer! I only want to TALK.' }],
      ),
  });
  VENTS.forEach((v, i) =>
    api.addHotspot({
      id: `vent-${i}`,
      label: 'Hot vent',
      at: [v[0], v[1] - 20],
      radius: [90, 45],
      standAt: [v[0] - 160, v[1]],
      use: () =>
        api.say([
          { who: 'narrator', text: 'It rumbles. Best not to be standing on it when it goes.' },
        ]),
    }),
  );

  /** 0 resting, 0..1 rumbling (warming up), 1 erupting. */
  const ventHeat = (i: number): number => {
    if (morning > 0) return 1;
    if (api.shift.now === 'night') return 0;
    const t = (((clock - i * VENT_STAGGER) % VENT_CYCLE) + VENT_CYCLE) % VENT_CYCLE;
    if (t < RUMBLE) return (t / RUMBLE) * 0.35;
    if (t < RUMBLE + ERUPT) return 1;
    return 0;
  };

  api.onStep((dt) => {
    // The cycle is paused at night (the vents are off), and picks up after nine o'clock.
    if (morning > 0 && !api.isBusy()) {
      morning -= dt;
      if (morning <= 0) clock = RUMBLE + ERUPT;
    } else if (api.shift.now === 'day') {
      clock += dt;
    }
    if (asleep && api.shift.now === 'day' && morning <= 0 && !api.isBusy()) sleep(false);
    VENTS.forEach((v, i) => {
      const heat = ventHeat(i);
      glows[i]?.set(heat === 1 ? 0.9 + Math.sin(clock * 30) * 0.1 : heat);
      // A whoosh as it goes off, louder the closer he is.
      if (heat === 1 && !erupting[i]) {
        const near = 1 - Math.abs(player.pos[0] - v[0]) / 1600;
        if (near > 0) audio.play('erupt', { volume: near, pitch: 0.9 + i * 0.1 });
      }
      erupting[i] = heat === 1;
      if (heat < 1) {
        burned.delete(i);
        return;
      }
      if (burned.has(i)) return;
      // Nine o'clock waits for the shift change to finish.
      if (api.isBusy()) return;
      // The Recruiter caught on an erupting vent (only counts once it's after you).
      if (
        state.met &&
        !state.gone &&
        Math.hypot(recruiter.pos[0] - v[0], recruiter.pos[1] - v[1]) < VENT_REACH
      ) {
        burned.add(i);
        void hitRecruiter(v);
        return;
      }
      // The blob caught on one: a hot little hop aside.
      if (Math.hypot(player.pos[0] - v[0], (player.pos[1] - v[1]) * 1.5) < VENT_REACH * 0.8) {
        burned.add(i);
        void api.cutscene(async () => {
          player.stop();
          player.character.boing(1);
          const away = Math.sign(player.pos[0] - v[0]) || -1;
          await hop(
            api,
            player,
            clampToWalkable(OFFICE_LANES, [v[0] + away * 200, player.pos[1]]),
            0,
          );
          if (singed++ === 0) await api.say([{ who: 'narrator', text: 'Hot hot hot!' }]);
        });
      }
    });

    if (state.gone || api.isBusy() || asleep) return;
    const inPlaza = player.pos[0] > PLAZA.from && player.pos[0] < PLAZA.to + 200;
    // First sight: the Recruiter introduces itself.
    if (inPlaza && !state.met) {
      state.met = true;
      void api.cutscene(async () => {
        player.stop();
        recruiter.stop();
        await api.say([
          { who: 'recruiter', text: 'Ooh! Fresh talent! Hiii! Talent Acquisition!' },
          { who: 'recruiter', text: 'I just LOVE new hires. I love them so much I could just...' },
          { who: 'recruiter', text: '...acquire them. Hold still! This is the interview!' },
          { who: 'you', text: '!!', mood: 'surprised' },
        ]);
      });
      return;
    }
    // Slide after the blob while he's in the plaza; otherwise drift back home.
    const target: Px = inPlaza && state.met ? player.pos : home;
    if (Math.hypot(target[0] - recruiter.pos[0], target[1] - recruiter.pos[1]) > 30) {
      void recruiter.walkTo(target, false);
    }
    // Caught: swallowed, and spat back out at the plaza's edge.
    if (
      inPlaza &&
      Math.hypot(player.pos[0] - recruiter.pos[0], (player.pos[1] - recruiter.pos[1]) * 1.5) < 150
    ) {
      void api.cutscene(async () => {
        player.stop();
        recruiter.stop();
        audio.play('slurp', { pitch: 0.8 });
        await player.pop(false);
        recruiter.character.boing(1);
        recruiter.size = 1.12;
        await api.say([
          { who: 'recruiter', text: 'Mmmf! Welcome to the tea... hm.' },
          { who: 'recruiter', text: 'Bleh. Not a culture fit.' },
        ]);
        api.achieve('culture');
        recruiter.size = 1;
        player.pos = clampToWalkable(OFFICE_LANES, [PLAZA.from - 120, 990]);
        await player.pop(true);
        await recruiter.walkTo(home, false);
      });
    }
  });

  const hitRecruiter = (vent: Px): Promise<void> =>
    api.cutscene(async () => {
      const rudeAwakening = asleep;
      if (asleep) {
        sleep(false);
        // One rude awakening per morning: the blast is over once it's up.
        morning = 0;
        clock = RUMBLE + ERUPT;
      }
      state.hits++;
      recruiter.stop();
      recruiter.character.boing(1.2);
      audio.play('bonk', { pitch: 0.7 });
      recruiter.character.setMood('surprised');
      const away = Math.sign(recruiter.pos[0] - vent[0]) || 1;
      await hop(api, recruiter, clampToWalkable(OFFICE_LANES, [vent[0] + away * 260, vent[1]]), 0);
      recruiter.size = 1 - state.hits * 0.15;
      if (rudeAwakening) {
        api.achieve('snooze');
        await api.say([
          { who: 'recruiter', text: '...five more minutes... AAAH! HOT! HOT!' },
          { who: 'recruiter', text: 'Who schedules an eruption at NINE SHARP?!' },
        ]);
      }
      const lines = [
        [{ who: 'recruiter' as const, text: 'OW! Hot desk! HOT DESK!' }],
        [{ who: 'recruiter' as const, text: 'Okay, this is a very hostile work environment.' }],
        [
          { who: 'recruiter' as const, text: 'FINE. This interview is OVER.' },
          { who: 'recruiter' as const, text: "Don't call us. We'll call you. We won't." },
        ],
      ][state.hits - 1];
      if (lines) await api.say(lines);
      recruiter.character.setMood('annoyed');
      if (state.hits >= 3) {
        state.gone = true;
        api.achieve('hotdesk');
        recruiter.speed = 0.8;
        await recruiter.walkTo([PLAZA.to + 900, recruiter.pos[1]], false);
        await recruiter.pop(false);
      }
    });

  return state;
}

/** Mito: rude, small, orange, and exactly the shape of the empty spot. */
function addMito(api: SceneApi, mito: Actor, unguarded: () => boolean, onFound: () => void): void {
  const { player } = api;
  let swallowed = false;
  // A gentle hover, minding its own business.
  let t = 0;
  api.onStep((dt) => {
    t += dt;
    if (!swallowed) mito.lift = 24 + Math.sin(t * 2) * 6;
  });

  api.addHotspot({
    id: 'mito',
    cursor: 'talk',
    label: 'Small orange bean',
    at: () => [mito.pos[0], mito.pos[1] - 60],
    radius: [70, 60],
    standAt: [MITO_SPOT[0] - 150, MITO_SPOT[1]],
    active: () => !swallowed,
    use: async () => {
      if (!unguarded() && api.shift.now === 'night') {
        await api.say([
          { who: 'mito', text: "Shh. It's asleep. If you wake it, I'm telling HR." },
          {
            who: 'mito',
            text: 'Also, I do not take meetings after hours. Come back when it is gone.',
          },
        ]);
        return;
      }
      if (!unguarded()) {
        await api.say([
          { who: 'mito', text: "Don't even think about it." },
          { who: 'recruiter', text: 'Hands off my bean, new hire! I saw it first!' },
        ]);
        return;
      }
      await api.say([
        { who: 'mito', text: "Don't even think about it." },
        { who: 'you', text: '...', mood: 'determined' },
        { who: 'mito', text: 'I mean it. I am a very important bean. I have my own DNA.' },
        { who: 'you', text: '!', mood: 'happy' },
      ]);
      // He swallows it: the bean hops in, there's a muffled thump.
      swallowed = true;
      await hop(api, mito, [player.pos[0], player.pos[1] + 1], 60);
      audio.play('slurp', { pitch: 1.3 });
      await mito.pop(false);
      player.character.boing(1.3);
      await api.say([
        { who: 'narrator', text: '*thump*' },
        { who: 'mito', text: '(muffled) Wow. Okay. Great. I live in here now.' },
      ]);
      const lens = new LensView(api.overlay, { withMito: true });
      lens.show();
      await api.say([
        { who: 'narrator', text: 'Inside you, the empty spot... is not empty anymore.' },
        { who: 'mito', text: 'For the record: I am the powerhouse of the cell. You are welcome.' },
      ]);
      lens.dispose();
      player.speed = ENERGISED_SPEED;
      // A happy moment, then his normal, wide-open eye (a squint that stays looks stuck).
      player.restMood = 'neutral';
      player.character.setMood('happy');
      await api.say([{ who: 'narrator', text: 'You feel ENERGISED.' }]);
      api.achieve('powerhouse');
      onFound();
    },
  });
}

/**
 * Lyso, the night janitor: a lysosome, which in a cell is the waste-disposal crew. Mops
 * the plaza on the night shift, and knows when the vents come back on.
 */
function addLyso(api: SceneApi): void {
  const lyso = api.addActor(LYSO_LOOK, LYSO_SPOT, 34);
  lyso.shift = 'night';
  lyso.facing = -1;
  lyso.lookAt = () => [api.player.pos[0], api.player.pos[1] - 60];
  let talks = 0;
  // Mopping: a little shuffle every few seconds.
  let t = 0;
  api.onStep((dt) => {
    t += dt;
    if (t > 2.4) {
      t = 0;
      lyso.character.boing(0.4);
    }
  });
  api.addHotspot({
    id: 'lyso',
    cursor: 'talk',
    label: 'Night janitor',
    shift: 'night',
    at: () => [lyso.pos[0], lyso.pos[1] - 50],
    radius: [70, 70],
    standAt: [LYSO_SPOT[0] - 150, LYSO_SPOT[1] - 40],
    use: () => {
      talks++;
      if (api.achieved('notes') && talks > 1) {
        return api.say([
          { who: 'lyso', text: 'The yogurt? ...Look. I am a lysosome.' },
          { who: 'lyso', text: 'I break things down. It is literally in my job description.' },
          { who: 'lyso', text: 'Page one. "Digests stuff." Tell Pam I said sorry. And yum.' },
        ]);
      }
      return api.say(
        talks === 1
          ? [
              { who: 'lyso', text: 'Night janitor. Lysosome. I break down waste.' },
              {
                who: 'lyso',
                text: 'Paperwork. Old organelles. The occasional intern. Kidding. Mostly.',
              },
              {
                who: 'lyso',
                text: 'Vents are off at night. I mop them. Facilities turns them back on at nine.',
              },
              { who: 'lyso', text: 'All at once. Very loud. Do not stand on one.' },
            ]
          : [
              {
                who: 'lyso',
                text: 'The big one? It sleeps wherever it stops. Usually somewhere warm.',
              },
              { who: 'lyso', text: 'Mm. Somewhere warm. At nine. ...Not my department.' },
            ],
      );
    },
  });
}

/** Lumi, night security: a dinoflagellate, so she glows. Hints, and a little attitude. */
function addLumi(api: SceneApi): void {
  const lumi = api.addActor(LUMI_LOOK, LUMI_SPOT, 35);
  lumi.shift = 'night';
  lumi.facing = 1;
  lumi.lookAt = () => [api.player.pos[0], api.player.pos[1] - 60];
  let talks = 0;
  api.addHotspot({
    id: 'lumi',
    cursor: 'talk',
    label: 'Night security',
    shift: 'night',
    at: () => [lumi.pos[0], lumi.pos[1] - 60],
    radius: [70, 80],
    standAt: [LUMI_SPOT[0] + 120, LUMI_SPOT[1] + 110],
    use: () => {
      talks++;
      if (talks === 1) {
        return api.say([
          { who: 'lumi', text: 'Halt! Night security. Badge, please.' },
          { who: 'you', text: '...?', mood: 'surprised' },
          { who: 'lumi', text: "That's a photo of a blink. ...Fine. It's very you. Approved." },
          { who: 'lumi', text: "I'm a dinoflagellate. I glow when I'm stressed." },
          { who: 'lumi', text: 'I have been glowing since I got this job.' },
        ]);
      }
      if (talks === 2) {
        return api.say([
          { who: 'lumi', text: 'Pam and Dennis share a desk. Never met. Day crew, night crew.' },
          { who: 'lumi', text: 'Somebody should pass them a note. Not me. I am security.' },
        ]);
      }
      return api.say([
        { who: 'lumi', text: 'The big one in the plaza sleeps wherever it stops. Every night.' },
        { who: 'lumi', text: 'I write it up. Nobody reads it. I am my own flashlight, and still.' },
      ]);
    },
  });
}
