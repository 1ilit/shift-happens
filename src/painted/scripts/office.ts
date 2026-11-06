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
  MITO_LOOK,
  PAM_LOOK,
  PRINTER_LOOK,
  RECRUITER_LOOK,
} from '../../render/blob/cell-look';
import type { Actor } from '../actor';
import { LensView } from '../lens-view';
import { setIdPhoto } from '../cast';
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
 */

/** How the vents cycle: each rumbles, erupts, then rests; they take turns left to right. */
const VENT_CYCLE = 5;
const VENT_STAGGER = VENT_CYCLE / 3;
const RUMBLE = 1;
const ERUPT = 1.4;
/** How close counts as "on the vent" when it goes off. */
const VENT_REACH = 135;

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
      { who: 'hr', text: 'Find one by end of day! Chop chop!' },
    ]);
    api.checklist.show('First shift', [{ id: 'energy', label: 'Find an energy department' }]);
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
  const dennis = api.addActor(DENNIS_LOOK, COWORKERS.dennis, 32);
  dennis.character.setMood('sad');
  const gary = api.addActor(GARY_LOOK, [330, 1140], 33);
  for (const a of [pam, dennis, gary]) look(a);
  let pamTalks = 0;
  let dennisTalks = 0;

  api.addHotspot({
    id: 'pam',
    cursor: 'talk',
    label: 'Pam',
    at: () => [pam.pos[0], pam.pos[1] - 50],
    radius: [70, 70],
    standAt: [COWORKERS.pam[0] + 150, COWORKERS.pam[1] + 70],
    use: () => {
      pamTalks++;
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
    at: () => [dennis.pos[0], dennis.pos[1] - 50],
    radius: [70, 70],
    standAt: [COWORKERS.dennis[0] - 30, COWORKERS.dennis[1] - 120],
    use: () => {
      dennisTalks++;
      if (dennisTalks >= 3) {
        api.achieve('doge');
        return api.say([{ who: 'dennis', text: 'such queue. very wait. wow.' }]);
      }
      return api.say(
        dennisTalks === 1
          ? [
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

  api.addHotspot({
    id: 'recruiter',
    cursor: 'talk',
    label: 'The Recruiter',
    at: () => [recruiter.pos[0], recruiter.pos[1] - 80],
    radius: [130, 110],
    standAt: () => [recruiter.pos[0] - 260, recruiter.pos[1]],
    active: () => !state.gone,
    use: () =>
      api.say([{ who: 'recruiter', text: 'Come a liiittle closer! I only want to TALK.' }]),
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
    const t = (((clock - i * VENT_STAGGER) % VENT_CYCLE) + VENT_CYCLE) % VENT_CYCLE;
    if (t < RUMBLE) return (t / RUMBLE) * 0.35;
    if (t < RUMBLE + ERUPT) return 1;
    return 0;
  };

  api.onStep((dt) => {
    clock += dt;
    VENTS.forEach((v, i) => {
      const heat = ventHeat(i);
      glows[i]?.set(heat === 1 ? 0.9 + Math.sin(clock * 30) * 0.1 : heat);
      if (heat < 1) {
        burned.delete(i);
        return;
      }
      if (api.isBusy() || burned.has(i)) return;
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

    if (state.gone || api.isBusy()) return;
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
      state.hits++;
      recruiter.stop();
      recruiter.character.boing(1.2);
      recruiter.character.setMood('surprised');
      const away = Math.sign(recruiter.pos[0] - vent[0]) || 1;
      await hop(api, recruiter, clampToWalkable(OFFICE_LANES, [vent[0] + away * 260, vent[1]]), 0);
      recruiter.size = 1 - state.hits * 0.15;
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
      player.restMood = 'happy';
      player.character.setMood('happy');
      await api.say([{ who: 'narrator', text: 'You feel ENERGISED.' }]);
      api.achieve('powerhouse');
      onFound();
    },
  });
}
