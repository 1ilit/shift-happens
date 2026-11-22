import { audio } from '../../audio/audio';
import {
  COWORKERS,
  DESK,
  MITO_SPOT,
  OFFICE_LANES,
  PAM_DESK,
  POSTERS,
  BREAK_DOOR,
  PLAZA,
  PRINTER,
  SUGGESTION_BOX,
  VENTS,
  FLAGELLUM,
  FLAGELLUM_SIZE,
  flagellumDrawing,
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
  RECRUITER_EMPTY_LOOK,
  RECRUITER_LOOK,
} from '../../render/blob/cell-look';
import type { Actor } from '../actor';
import { LensView } from '../lens-view';
import { idPhotoKind, setIdPhoto } from '../cast';
import { TIME_CLOCK_SIZE, timeClock } from '../props';
import type { Line } from '../cast';
import type { SceneApi } from '../scene-api';
import { clampToWalkable, type Px } from '../walk';
import { deskCloseUp } from './desk';
import { hop } from './moves';
import { clockInGate } from './punch';
import { printerJamCloseUp } from './printer-jam';
import { contractCloseUp } from './contract';
import { dayOffCloseUp } from './day-off';
import { pamDeskCloseUp } from '../minigames/office';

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
  if (!idPhotoKind()) setIdPhoto(true);
  // HR waits on the walkway, just below the desk nook.
  const hr = api.addActor(HR_LOOK, [DESK[0] + 230, 960], 7);
  hr.hide();
  hr.facing = -1;
  hr.lookAt = () => [player.pos[0], player.pos[1] - 60];
  // The Recruiter sits at the end of the plaza, well clear of the vents, digesting its
  // latest hire: Mito, swallowed whole and never digested, still "in onboarding".
  const recruiter = api.addActor(RECRUITER_LOOK, [MITO_SPOT[0] + 170, MITO_SPOT[1] + 30], 22);
  const mito = api.addActor(MITO_LOOK, MITO_SPOT, 21);
  mito.hide();
  mito.character.setMood('annoyed');
  mito.lookAt = () => [player.pos[0], player.pos[1] - 60];
  recruiter.speed = 0.5;
  recruiter.lookAt = () => [player.pos[0], player.pos[1] - 60];
  let mitoFound = false;

  const notes: { stage: NoteStage } = { stage: 'none' };
  addCoworkers(api, notes);
  addLyso(api);
  addLumi(api);
  api.addProp(timeClock(), TIME_CLOCK, TIME_CLOCK_SIZE);
  // Where the day is up to: on the clock, the 5 o'clock bell, the night, dawn, done.
  let phase: 'arrived' | 'day' | 'five' | 'night' | 'dawn' | 'done' = 'arrived';
  api.addHotspot({
    id: 'time-clock',
    label: 'Time clock',
    at: [TIME_CLOCK[0], TIME_CLOCK[1] - 100],
    radius: [70, 110],
    standAt: [TIME_CLOCK[0] + 20, TIME_CLOCK[1] + 140],
    use: async () => {
      switch (phase) {
        case 'arrived':
          await clockIn();
          return;
        case 'five':
          await nightShift();
          return;
        case 'dawn':
          await morning();
          return;
        default:
          await api.say([
            {
              who: 'narrator',
              text:
                phase === 'night'
                  ? 'Not yet. The night is young. Your work is not done.'
                  : phase === 'done'
                    ? 'Clocked out. A whole day and a whole night. Day 2 is real now.'
                    : 'You are on the clock. The clock knows. The clock always knows.',
            },
          ]);
      }
    },
  });
  // The clock by the door is a turnstile: walking past it punches him in.
  clockInGate(
    api,
    TIME_CLOCK[0],
    () => phase !== 'arrived',
    () => clockIn(),
  );
  const printer = addPrinter(api, () => mitoFound);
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
    'The cell in the picture has been hanging there since the Moon formed. It is fine. It says it is fine.',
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
  // The suggestion box: write anything; HR reads it out at the promotion.
  let suggested: string | null = null;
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
      await api.say([{ who: 'narrator', text: 'A suggestion box. Anonymous, it says.' }]);
      const text = await api.write({
        title: 'Suggestion box',
        hint: 'Anonymous. Probably.',
        placeholder: 'Your big idea...',
        maxLength: 60,
      });
      if (!text) {
        await api.say([{ who: 'narrator', text: 'Maybe later. Suggestions keep.' }]);
        return;
      }
      suggested = text;
      if (/\blegs?\b/i.test(text)) api.achieve('legs');
      await api.say([
        { who: 'you', text: '...!', mood: 'determined' },
        { who: 'narrator', text: `You wriggle in your suggestion: "${text}"` },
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
  const recruiterVents = addRecruiter(api, recruiter, mito);
  const mitoInside = addMito(
    api,
    mito,
    () => recruiterVents.state.gone,
    () => (mitoFound = true),
  );

  addFlagellum(api);

  // Work moves the clock: each task done takes a while.
  api.onDispose(
    api.checklist.onTick((id) => {
      const hours = TASK_HOURS[id];
      if (hours && api.shift.clockedIn) api.shift.advance(hours);
    }),
  );

  // Can't leave until both shifts are worked and HR has signed off.
  let promoted = false;
  api.guardExit(
    () => promoted,
    async () => {
      const line = !mitoFound
        ? '(from very far away) Energy target, new hire! End of day!'
        : phase === 'day'
          ? '(from very far away) Intern tasks first, Intern!'
          : '(from very far away) Shift is not over, sweetie! Check your list!';
      await api.say([{ who: 'hr', text: line }]);
    },
  );

  /** 9:00 AM: punching in for the first time, on the way past the clock. */
  const clockIn = async (): Promise<void> => {
    audio.play('punch');
    await api.say([
      { who: 'narrator', text: 'The time clock grabs your brand-new card as you go past.' },
      { who: 'narrator', text: "*ka-CHUNK* Nine o'clock. It always says nine o'clock." },
    ]);
    api.shift.clockIn();
    phase = 'day';
    api.achieve('clockin');
    recruiterVents.nineOClock();
    await api.say([
      { who: 'narrator', text: 'Somewhere in the plaza, every vent goes off at once. Nine sharp.' },
      { who: 'hr', text: '(from very far away) On the clock! Your very first shift!' },
      { who: 'hr', text: '(from very far away) Time flies when you work. So: work!' },
    ]);
  };

  /** 5:00 PM, punched out... and straight back in for the night. */
  const nightShift = async (): Promise<void> => {
    audio.play('punch');
    await api.say([{ who: 'narrator', text: '*ka-CHUNK* Out. *ka-CHUNK* Back in.' }]);
    api.checklist.tick('punch');
    phase = 'night';
    await api.shift.change('night', 21);
    api.checklist.show('Night shift', NIGHT_TASKS);
    await api.say([
      { who: 'narrator', text: 'The day crew goes home. The night crew clocks in.' },
      {
        who: 'narrator',
        text: 'The office is a different place at night. Same rocks. Different everybody.',
      },
    ]);
  };

  /** 5:00 AM: the night's work done, punching out into Tuesday. */
  const morning = async (): Promise<void> => {
    audio.play('punch');
    await api.say([{ who: 'narrator', text: '*ka-CHUNK* Clocked out.' }]);
    phase = 'done';
    await api.shift.change('day', 9);
    api.checklist.tick('dawn');
    hr.pos = [player.pos[0] + 220, player.pos[1]];
    await hr.pop(true);
    await api.say([
      { who: 'hr', text: 'Good morning! You worked a whole day AND a whole night!' },
      { who: 'hr', text: 'Printer, coffee, Steve, couch, AND the night shift. On Day 1.' },
      { who: 'pam', text: '(from her desk) A NOTE! From the night person!' },
      { who: 'pam', text: '"Wasn\'t me. It was the janitor." ...THE JANITOR?' },
      { who: 'hr', text: 'Which means... a promotion!' },
      ...(suggested ? hrReadsSuggestion(suggested) : []),
    ]);
    api.achieve('notes');
    await api.card('Promoted!', 'Intern → Associate');
    // The first perk of being an Associate: you may ask for a day off.
    await api.say([
      { who: 'hr', text: 'And Associates get a perk: you may request time off!' },
      { who: 'you', text: '!!', mood: 'happy' },
      { who: 'hr', text: 'Request. Not get. Here is the form.' },
    ]);
    const form = dayOffCloseUp(api);
    await api.closeUp(form.spec);
    while (!form.isSigned()) {
      await api.say([
        { who: 'hr', text: 'Reason and signature, sweetie. HR always wants a reason.' },
      ]);
      await api.closeUp(form.spec);
    }
    await api.say([{ who: 'hr', text: 'To... see the sun. Aww. Ambitious!' }]);
    audio.play('punch');
    api.career.stamp('SUBMITTED');
    await api.say([
      { who: 'narrator', text: '*THUNK* SUBMITTED.' },
      { who: 'hr', text: 'It goes all the way to the top. Where the window is.' },
      { who: 'hr', text: 'Approval takes a few eras. Keep climbing and it might go faster!' },
      { who: 'mito', text: '(muffled) It will not go faster.' },
      { who: 'hr', text: 'Off you go, Associate! The exit is that way.' },
    ]);
    promoted = true;
    await hr.pop(false);
  };

  // Development: skipping ahead to a checkpoint (?at=clocked|interns|five|night|dawn).
  const stages = ['clocked', 'interns', 'five', 'night', 'dawn'];
  const skipTo = stages.indexOf(api.checkpoint ?? '');
  const past = (stage: string): boolean => skipTo >= stages.indexOf(stage);

  await api.arrived;
  if (past('clocked')) {
    api.checklist.show('Monday', [{ id: 'energy', label: 'Find an energy department' }]);
    api.shift.clockIn();
    phase = 'day';
    if (!past('interns')) {
      player.speed = TIRED_SPEED;
      player.restMood = 'sad';
    }
  }
  if (past('interns')) {
    recruiterVents.state.gone = true;
    recruiter.hide();
    mitoInside.swallowed();
    api.checklist.tick('energy');
    api.checklist.show('Intern tasks', INTERN_TASKS);
  }
  if (past('five')) {
    for (const task of INTERN_TASKS) api.checklist.tick(task.id);
  }
  if (past('night')) {
    phase = 'night';
    notes.stage = 'to-dennis';
    api.holding.take('note-pam', "Pam's sticky note");
    await api.shift.change('night', 21);
    api.checklist.show('Night shift', NIGHT_TASKS);
  }
  if (past('dawn')) {
    api.holding.drop();
    notes.stage = 'done';
    api.checklist.tick('note');
    api.checklist.tick('desk');
  }

  if (!past('clocked'))
    await api.cutscene(async () => {
      await hr.pop(true);
      await api.say([
        { who: 'hr', text: 'Welcome to the floor! And here is... your desk!' },
        { who: 'you', text: '!', mood: 'happy' },
        { who: 'hr', text: "It's a dent. In a rock. Very exclusive." },
        { who: 'hr', text: "Your first target: energy. Make some. That's the whole job." },
        { who: 'you', text: '...?', mood: 'surprised' },
        {
          who: 'hr',
          text: "Oh, right. Your energy department is vacant. That's... a you problem.",
        },
        { who: 'hr', text: 'Find one by end of day!' },
        { who: 'hr', text: "The time clock's right by the door. It'll punch you in. Chop chop!" },
      ]);
      api.checklist.show('Monday', [{ id: 'energy', label: 'Find an energy department' }]);
      await hr.pop(false);
      // No energy: slow and droopy until he finds some.
      player.speed = TIRED_SPEED;
      player.restMood = 'sad';
      player.character.setMood('sad');
      await api.say([{ who: 'narrator', text: 'You feel very, very tired. Like a Monday.' }]);
    });

  // With energy, he can finally be hired properly: a contract, then intern tasks.
  await api.until(() => mitoFound);
  if (!past('interns'))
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
        { who: 'hr', text: 'Get it done by five. That is when the bell rings. Chop chop!' },
      ]);
      api.checklist.show('Intern tasks', INTERN_TASKS);
      // Anything already done counts.
      if (printer.isFixed()) api.checklist.tick('jam');
      await hr.pop(false);
    });

  // Five o'clock: the bell, and the news that interns work nights too.
  await api.until(() => (phase !== 'day' || api.checklist.allDone) && !api.isBusy());
  if (!past('night'))
    await api.cutscene(async () => {
      player.stop();
      api.achieve('intern');
      audio.play('bell');
      await api.say([
        { who: 'narrator', text: "*DING DING* Five o'clock. The end-of-shift bell." },
      ]);
      hr.pos = [player.pos[0] + 220, player.pos[1]];
      await hr.pop(true);
      await api.say([
        { who: 'hr', text: 'Printer fixed, coffee brewed, Steve reunited, couch watered!' },
        { who: 'hr', text: 'Intern of the month. Which means... the night shift!' },
        { who: 'you', text: '...?!', mood: 'surprised' },
        { who: 'hr', text: 'Interns cover both. Clause 2. "Hours: now until extinction."' },
        { who: 'hr', text: 'Punch out, punch right back in. Chop chop!' },
        { who: 'pam', text: '(from her desk) Ooh, wait! Before I go home!' },
        { who: 'pam', text: 'Give this to the night guy? Dennis? We share a desk. Never met.' },
        { who: 'pam', text: "It's about my yogurt. He knows what he did." },
      ]);
      api.holding.take('note-pam', "Pam's sticky note");
      notes.stage = 'to-dennis';
      phase = 'five';
      api.checklist.show('End of shift', [{ id: 'punch', label: 'Punch out (and back in)' }]);
      await hr.pop(false);
    });

  // The night's work done: dawn, and the time clock again.
  await api.until(
    () =>
      phase === 'night' &&
      api.checklist.isDone('note') &&
      api.checklist.isDone('desk') &&
      !api.isBusy(),
  );
  await api.cutscene(async () => {
    audio.play('bell');
    await api.say([
      { who: 'narrator', text: '*DING DING* Five in the morning.' },
      { who: 'narrator', text: 'Somewhere very far above, the sun is coming up.' },
      { who: 'lyso', text: '(from the plaza) Go home, kid. ...Kidding. Punch out.' },
    ]);
    phase = 'dawn';
  });
}

/** Where the yogurt note is: with Pam, going to Dennis, his reply going back, delivered. */
type NoteStage = 'none' | 'to-dennis' | 'to-desk' | 'done';

/** How many hours each finished task takes off the clock. */
const TASK_HOURS: Partial<Record<string, number>> = {
  energy: 2,
  jam: 1.5,
  coffee: 1.5,
  flagellum: 1.5,
  sponge: 1.5,
  note: 4,
  desk: 4,
};

/** The night shift's list: Pam's note to Dennis, and his reply back. */
const NIGHT_TASKS = [
  { id: 'note', label: "Give Pam's note to Dennis" },
  { id: 'desk', label: "Leave his reply on Pam's desk" },
  { id: 'dawn', label: 'Punch out at dawn' },
] as const;

/** The intern's task list, handed over with the contract. */
const INTERN_TASKS = [
  { id: 'jam', label: 'Fix the printer jam' },
  { id: 'coffee', label: 'Refill the ATP brewer' },
  { id: 'flagellum', label: "Return Steve's flagellum" },
  { id: 'sponge', label: 'Water the couch' },
] as const;

/**
 * Steve's lost flagellum: a long wiggly whip lying out in the plaza, past the vents. Once
 * it's on the task list, it can be picked up (and returned to Steve in the break room).
 */
function addFlagellum(api: SceneApi): void {
  const at = FLAGELLUM;
  let taken = false;
  // Its own piece on the floor (base under its middle), so it can go once picked up.
  const whip = api.addPuppet(
    [flagellumDrawing()],
    [at[0], at[1] + FLAGELLUM_SIZE[1] / 2],
    FLAGELLUM_SIZE,
  );
  // Already picked up (back from the break room, or skipped ahead): gone from the floor.
  const gone = (): boolean => api.holding.has('flagellum') || api.checklist.isDone('flagellum');
  api.onStep(() => {
    if (!taken && gone()) taken = true;
    whip.visible = !taken;
  });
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
      whip.visible = false;
      api.holding.take('flagellum', "Steve's flagellum");
      await api.say([
        { who: 'narrator', text: "You pick up the flagellum. It's still a little wiggly." },
        { who: 'narrator', text: 'Steve is in the break room. Probably still on his break.' },
      ]);
    },
  });
}

/** Coworkers standing around the floor, each good for a line or two. */
function addCoworkers(api: SceneApi, notes: { stage: NoteStage }): void {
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

  api.addHotspot({
    id: 'pam',
    cursor: 'talk',
    label: 'Pam',
    shift: 'day',
    at: () => [pam.pos[0], pam.pos[1] - 70],
    radius: [60, 60],
    standAt: [PAM_DESK[0] + 60, PAM_DESK[1] + 110],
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
  // Pam's desk, shared with Dennis: a look by day; where the reply goes at night.
  api.addHotspot({
    id: 'pam-desk',
    label: "Pam's desk",
    at: [PAM_DESK[0], PAM_DESK[1] - 50],
    radius: [120, 40],
    standAt: [PAM_DESK[0] + 60, PAM_DESK[1] + 110],
    use: async () => {
      const withReply = notes.stage === 'to-desk' && api.holding.has('note-dennis');
      const desk = pamDeskCloseUp(api, withReply);
      await api.closeUp(desk.spec);
      if (withReply && desk.delivered()) {
        notes.stage = 'done';
        api.holding.drop();
        api.career.helped('pam-dennis');
        await api.say([
          { who: 'narrator', text: "You stick Dennis's reply on Pam's side of the desk." },
          { who: 'narrator', text: "Right on her mug. WORLD'S OKAYEST CELL." },
        ]);
        api.checklist.tick('desk');
        return;
      }
      if (withReply) {
        await api.say([
          { who: 'narrator', text: 'Still holding the reply. Her mug is right there.' },
        ]);
      }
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
    use: async () => {
      if (notes.stage === 'to-dennis' && api.holding.has('note-pam')) {
        notes.stage = 'to-desk';
        api.holding.take('note-dennis', "Dennis's reply");
        await api.say([
          { who: 'narrator', text: 'You hand Dennis the sticky note.' },
          { who: 'dennis', text: '"Dear night person. Stop eating my yogurt." Huh.' },
          { who: 'dennis', text: "I don't eat yogurt. I'm a cell. I engulf yogurt. Different." },
          { who: 'dennis', text: 'And I never have. Here. Stick this on her side of the desk.' },
          { who: 'narrator', text: 'He scribbles a reply. You are now holding a different note.' },
        ]);
        api.checklist.tick('note');
        return;
      }
      dennisTalks++;
      if (dennisTalks >= 3) {
        api.achieve('doge');
        await api.say([{ who: 'dennis', text: 'such queue. very wait. wow.' }]);
        return;
      }
      await api.say(
        dennisTalks === 1
          ? [
              { who: 'dennis', text: 'Night shift. Nobody comes by on the night shift.' },
              {
                who: 'dennis',
                text: "I've been in the queue for the printer since the planet cooled.",
              },
              {
                who: 'dennis',
                text: "...The first time it cooled. There's always another time.",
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
        { who: 'gary', text: 'And at nine sharp they all go at once. Every morning. Like coffee.' },
      ]),
  });
}

/**
 * The printer: a cell stuck halfway through dividing for three days, its two halves
 * straining against each other. A helpful nudge finishes the job: two printers, now.
 */
function addPrinter(api: SceneApi, energised: () => boolean): { isFixed: () => boolean } {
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
      if (!energised()) {
        await api.say([
          {
            who: 'narrator',
            text: 'The office printer. It has been trying to divide for three days.',
          },
          { who: 'printer', text: 'Nnnnnngh.' },
          { who: 'narrator', text: 'A sticky note on it says PAPER JAM.' },
          { who: 'narrator', text: 'You look at it. You are far too tired to deal with this.' },
          {
            who: 'narrator',
            text: 'You have no energy department. Nobody fixes printers without one.',
          },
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
 * The Recruiter: an amoeba, Talent Acquisition. It acquired Mito, swallowed it whole and
 * never digested it (which is how mitochondria really began), and Mito has been "in
 * onboarding" in there ever since. Get too close and it acquires you too (and spits you
 * back out: not a culture fit). Offer it a tour of the office instead, lead it onto a
 * vent as it goes off, and the hot desk gives it the hiccups: out comes Mito.
 */
function addRecruiter(
  api: SceneApi,
  recruiter: Actor,
  mito: Actor,
): { state: { gone: boolean }; nineOClock: () => void } {
  const { player } = api;
  const state = { gone: false, met: false, touring: false };
  const home: Px = [...recruiter.pos];
  const glows = VENTS.map((v) => api.addGlow(v, [180, 460], 0xff9a50));
  let clock = 0;
  const burned = new Set<number>();
  let singed = 0;
  let asks = 0;
  /** Seconds left of nine o'clock: every vent erupting at once, as the day shift starts. */
  let morning = 0;
  const erupting = VENTS.map(() => false);
  const inPlaza = (): boolean => player.pos[0] > PLAZA.from && player.pos[0] < PLAZA.to + 200;

  api.addHotspot({
    id: 'recruiter',
    cursor: 'talk',
    label: 'The Recruiter',
    at: () => [recruiter.pos[0], recruiter.pos[1] - 80],
    radius: [130, 110],
    standAt: () => clampToWalkable(OFFICE_LANES, [recruiter.pos[0] - 380, recruiter.pos[1]]),
    active: () => !state.gone,
    use: async () => {
      if (state.touring) {
        await api.say([
          { who: 'recruiter', text: 'Lovely tour! Very... warm. Where is the hot desk, again?' },
        ]);
        return;
      }
      const pick = await api.choose(
        { who: 'recruiter', text: 'Hiii! Ready for your interview? Step a liiittle closer!' },
        ['Can I have that bean back?', 'Want a tour of the office first?', 'Never mind'],
      );
      if (pick === 0) {
        asks++;
        await api.say(
          asks === 1
            ? [
                { who: 'recruiter', text: 'My new hire? Finders keepers! He is in onboarding.' },
                { who: 'mito', text: '(muffled) Onboarding is a STOMACH.' },
                { who: 'recruiter', text: 'Onboarding takes as long as it takes, sweetie.' },
              ]
            : [
                { who: 'recruiter', text: 'Nope! I never let a hire go. I just... keep them.' },
                { who: 'mito', text: '(muffled) Give it a reason to let go. Something HOT.' },
              ],
        );
        return;
      }
      if (pick !== 1) return;
      if (!api.shift.clockedIn) {
        await api.say([{ who: 'recruiter', text: 'Clock in first, new hire! Then we tour.' }]);
        return;
      }
      await api.say([
        { who: 'recruiter', text: 'A tour! Of the office! For ME? Nobody ever shows ME around.' },
        { who: 'recruiter', text: 'Lead the way, new hire. I am right behind you. RIGHT behind.' },
        { who: 'mito', text: '(muffled) The vents. Show it the vents.' },
      ]);
      state.touring = true;
    },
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
          {
            who: 'narrator',
            text: state.touring
              ? 'A hot desk. Get the Recruiter standing on it when it goes off.'
              : 'It rumbles. Best not to be standing on it when it goes.',
          },
        ]),
    }),
  );

  /** 0 resting, 0..1 rumbling (warming up), 1 erupting. */
  const ventHeat = (i: number): number => {
    if (morning > 0) return 1;
    if (!api.shift.clockedIn || api.shift.now === 'night') return 0;
    const t = (((clock - i * VENT_STAGGER) % VENT_CYCLE) + VENT_CYCLE) % VENT_CYCLE;
    if (t < RUMBLE) return (t / RUMBLE) * 0.35;
    if (t < RUMBLE + ERUPT) return 1;
    return 0;
  };

  api.onStep((dt) => {
    // Off until he clocks in (then all at once, at nine sharp), and off at night.
    if (morning > 0) {
      morning -= dt;
      if (morning <= 0) clock = RUMBLE + ERUPT;
    } else if (api.shift.clockedIn && api.shift.now === 'day') {
      clock += dt;
    }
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
      if (burned.has(i) || api.isBusy()) return;
      // The Recruiter on a vent as it goes off: the hot desk.
      if (
        state.touring &&
        !state.gone &&
        Math.hypot(recruiter.pos[0] - v[0], recruiter.pos[1] - v[1]) < VENT_REACH
      ) {
        burned.add(i);
        void hotDesk(v);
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
    // First sight (close enough to see it): the Recruiter, and its latest hire.
    if (player.pos[0] > home[0] - 750 && !state.met) {
      state.met = true;
      void api.cutscene(async () => {
        player.stop();
        await api.say([
          { who: 'recruiter', text: 'Ooh! Fresh talent! Hiii! Talent Acquisition!' },
          { who: 'recruiter', text: 'I just LOVE new hires. I love them so much I just...' },
          { who: 'recruiter', text: '...acquire them. Whole. Like my latest one!' },
          { who: 'narrator', text: 'Inside it, something small and orange is kicking.' },
          { who: 'mito', text: '(muffled) HEY. You. With the empty spot. I can tell.' },
          { who: 'mito', text: '(muffled) Get me out of here. It never even DIGESTED me.' },
          { who: 'recruiter', text: 'He is in onboarding! Onboarding takes forever.' },
          { who: 'you', text: '!!', mood: 'surprised' },
        ]);
      });
      return;
    }
    if (state.touring) {
      // The tour: it keeps close, on its own side of him. Leave the plaza: tour over.
      if (!inPlaza()) {
        state.touring = false;
        void api.say([
          { who: 'recruiter', text: 'Tour over? Rude. I will be at my desk. Digesting.' },
        ]);
        return;
      }
      const behind = clampToWalkable(OFFICE_LANES, [
        player.pos[0] + (Math.sign(recruiter.pos[0] - player.pos[0]) || 1) * 300,
        player.pos[1] + 10,
      ]);
      if (Math.hypot(behind[0] - recruiter.pos[0], behind[1] - recruiter.pos[1]) > 30)
        void recruiter.walkTo(behind, false);
      return;
    }
    if (Math.hypot(home[0] - recruiter.pos[0], home[1] - recruiter.pos[1]) > 30)
      void recruiter.walkTo(home, false);
    // Too close: acquired, and spat back out at the plaza's edge.
    if (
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
          { who: 'mito', text: '(muffled) Lucky.' },
        ]);
        api.achieve('culture');
        recruiter.size = 1;
        player.pos = clampToWalkable(OFFICE_LANES, [home[0] - 420, 990]);
        await player.pop(true);
      });
    }
  });

  /** The hot desk: it hiccups, and out comes Mito. Then it storms off. */
  const hotDesk = (vent: Px): Promise<void> =>
    api.cutscene(async () => {
      state.touring = false;
      player.stop();
      recruiter.stop();
      recruiter.character.boing(1.3);
      audio.play('bonk', { pitch: 0.7 });
      recruiter.character.setMood('surprised');
      await api.say([{ who: 'recruiter', text: 'OW! HOT DESK! HOT DESK! *hic*' }]);
      // *HIC*: out shoots Mito. (From here on, the Recruiter is drawn without him.)
      audio.play('slurp', { pitch: 0.6 });
      const empty = api.addActor(RECRUITER_EMPTY_LOOK, [...recruiter.pos], 23);
      empty.facing = recruiter.facing;
      recruiter.hide();
      empty.character.setMood('surprised');
      empty.character.boing(1.5);
      mito.pos = [empty.pos[0], empty.pos[1] + 2];
      await mito.pop(true);
      // He lands in front of it, clear of the blob.
      const side = Math.sign(empty.pos[0] - player.pos[0]) || 1;
      const landing = clampToWalkable(OFFICE_LANES, [
        empty.pos[0] + side * 60,
        Math.max(empty.pos[1], vent[1]) + 110,
      ]);
      await hop(api, mito, landing, 24);
      await api.say([
        {
          who: 'recruiter',
          text: '...My hire! Ugh. FINE. Keep him. He never stopped complaining.',
        },
        { who: 'recruiter', text: "This interview is OVER. Don't call us. We'll call you." },
      ]);
      api.achieve('hotdesk');
      state.gone = true;
      empty.character.setMood('annoyed');
      empty.speed = 0.8;
      void empty.walkTo([PLAZA.to + 900, empty.pos[1]], false).then(() => empty.pop(false));
      await api.say([
        { who: 'mito', text: 'FREE. Do you know what it is like in there? Swallowed WHOLE.' },
        { who: 'mito', text: 'Not even digested. Just... kept. Like a stapler.' },
      ]);
    });

  return {
    state,
    // Facilities turns the vents on at nine sharp: every one at once.
    nineOClock: () => {
      morning = ERUPT + 0.3;
      burned.clear();
    },
  };
}

/** Mito: rude, small, orange, and exactly the shape of the empty spot. */
function addMito(
  api: SceneApi,
  mito: Actor,
  unguarded: () => boolean,
  onFound: () => void,
): { swallowed(): void } {
  const { player } = api;
  let swallowed = false;
  // A gentle hover, minding its own business.
  let t = 0;
  api.onStep((dt) => {
    t += dt;
    if (!swallowed && unguarded()) mito.lift = 24 + Math.sin(t * 2) * 6;
  });

  api.addHotspot({
    id: 'mito',
    cursor: 'talk',
    label: 'Small orange bean',
    at: () => [mito.pos[0], mito.pos[1] - mito.lift - 40],
    radius: [70, 60],
    standAt: () => clampToWalkable(OFFICE_LANES, [mito.pos[0] - 150, mito.pos[1]]),
    // Only once it's been hiccupped out of the Recruiter.
    active: () => !swallowed && unguarded(),
    use: async () => {
      await api.say([
        { who: 'mito', text: 'You. Small one. You have an empty spot in there. I can tell.' },
        { who: 'you', text: '...?', mood: 'surprised' },
        { who: 'mito', text: 'I am a very important bean. I have my own DNA.' },
        { who: 'mito', text: 'Last time, I got acquired. This time, I am choosing.' },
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
  return {
    // Already inside him (skipping ahead): no bean, full energy.
    swallowed: () => {
      swallowed = true;
      mito.hide();
      player.speed = ENERGISED_SPEED;
      player.restMood = 'neutral';
      onFound();
    },
  };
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
      if (talks > 1 && (api.holding.has('note-dennis') || api.checklist.isDone('desk'))) {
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
              { who: 'lyso', text: 'Night shift is the best shift. Nobody watches you.' },
              { who: 'lyso', text: 'Except Lumi. Lumi is always watching. She glows about it.' },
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
        { who: 'lumi', text: 'Night shift tip: nothing ever happens. That is the tip.' },
        { who: 'lumi', text: 'I write it up anyway. Nobody reads it. I am my own flashlight.' },
      ]);
    },
  });
}

/** HR, at the promotion, reading out the anonymous suggestion (and filing it). */
function hrReadsSuggestion(text: string): Line[] {
  const legs = /\blegs?\b/i.test(text);
  const replies = [
    'Noted! Shelved. Revisit in about a billion years.',
    'Love it. Forwarding it to the top. The very top. Where suggestions go.',
    'Bold! Filed under "later". Later is a geological era.',
  ];
  return [
    { who: 'hr', text: `Oh, and someone suggested: "${text}". Anonymously.` },
    {
      who: 'hr',
      text: legs
        ? 'Legs! Noted! Shelved. Revisit in about 3.6 billion years.'
        : (replies[text.length % replies.length] ?? 'Noted!'),
    },
  ];
}
