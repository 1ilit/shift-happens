import { audio } from '../../audio/audio';
import {
  COWORKERS,
  DESK,
  MITO_SPOT,
  OFFICE_LANES,
  PAM_DESK,
  POSTERS,
  BREAK_DOOR,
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
} from '../../render/blob/cell-look';
import { circle, ellipse, type DecalPen, type Drawing } from '../../render/blob/blob-decals';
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
import { rect } from '../minigames/draw';

/**
 * Scene 3, "First Shift": HR shows the blob his desk and his first target (energy), but
 * he has no energy department, so he's slow and droopy. Out past the vents in the plaza,
 * a grumpy little orange bean is freelancing: Mito. Pitch him the job (no red flags)
 * and he moves in, the powerhouse filling the empty spot inside him. Energy target met; hired, intern tasks, a night shift; promoted.
 *
 * Two shifts: by day, Pam's on and the vents erupt in turn. At night, Dennis and Lyso the
 * janitor are on, and the vents are off until nine sharp, when they all go at once.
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
  // Out at the end of the plaza, a freelancer with no fixed address: Mito.
  const mito = api.addActor(MITO_LOOK, MITO_SPOT, 21);
  mito.character.setMood('annoyed');
  mito.lookAt = () => [player.pos[0], player.pos[1] - 60];
  let mitoFound = false;

  /** The night shift's jobs: junk gathered up for Lyso. */
  const night = { junk: 0 };
  addCoworkers(api);
  addLyso(api, night);
  addJunk(api, night);
  addLumi(api);
  api.addProp(timeClock(), TIME_CLOCK, TIME_CLOCK_SIZE);
  // Where the day is up to: not clocked in yet, the day, the night, done.
  let phase: 'arrived' | 'day' | 'night' | 'done' = 'arrived';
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
  const vents = addVents(api);
  const mitoInside = addMito(api, mito, () => (mitoFound = true));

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
    vents.nineOClock();
    await api.say([
      { who: 'narrator', text: 'Somewhere in the plaza, every vent goes off at once. Nine sharp.' },
      { who: 'hr', text: '(from very far away) On the clock! Your very first shift!' },
      { who: 'hr', text: '(from very far away) Time flies when you work. So: work!' },
    ]);
  };

  /** 5:00 PM: straight on into the night shift. */
  const nightShift = async (): Promise<void> => {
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

  /** 5:00 AM: the night's work done, on into Tuesday. */
  const morning = async (): Promise<void> => {
    phase = 'done';
    await api.shift.change('day', 9);
    hr.pos = [player.pos[0] + 220, player.pos[1]];
    await hr.pop(true);
    await api.say([
      { who: 'hr', text: 'Good morning! You worked a whole day AND a whole night!' },
      { who: 'hr', text: 'Printer, coffee, Steve, couch, AND the night shift. On Day 1.' },
      { who: 'pam', text: '(from her desk) Who cleaned up? The whole office is SPOTLESS.' },
      { who: 'pam', text: 'And Dennis has a picture of the sun on his side. He looks so happy.' },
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
    mitoInside.swallowed();
    api.checklist.tick('energy');
    api.checklist.show('Intern tasks', INTERN_TASKS);
  }
  if (past('five')) {
    for (const task of INTERN_TASKS) api.checklist.tick(task.id);
  }
  if (past('night')) {
    phase = 'night';
    await api.shift.change('night', 21);
    api.checklist.show('Night shift', NIGHT_TASKS);
  }
  if (past('dawn')) {
    night.junk = JUNK.length;
    api.checklist.tick('lyso');
    api.checklist.tick('print');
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
        { who: 'pam', text: '(from her desk) Night shift? Ooh. Say hi to Dennis. We share a desk.' },
        { who: 'pam', text: 'Never met him. He is very tidy. Suspiciously tidy.' },
      ]);
      await hr.pop(false);
      await nightShift();
    });

  // The night's work done: dawn, and the time clock again.
  await api.until(
    () =>
      phase === 'night' &&
      api.checklist.isDone('lyso') &&
      api.checklist.isDone('print') &&
      !api.isBusy(),
  );
  await api.cutscene(async () => {
    audio.play('bell');
    await api.say([
      { who: 'narrator', text: '*DING DING* Five in the morning.' },
      { who: 'narrator', text: 'Somewhere very far above, the sun is coming up.' },
      { who: 'lyso', text: '(from the plaza) Go home, kid. ...Kidding. Mostly.' },
    ]);
    await morning();
  });
}


/** How many hours each finished task takes off the clock. */
const TASK_HOURS: Partial<Record<string, number>> = {
  energy: 2,
  jam: 1.5,
  coffee: 1.5,
  flagellum: 1.5,
  sponge: 1.5,
  lyso: 4,
  print: 4,
};

/** The night shift's list: help the janitor clean up, and get Dennis his print job. */
const NIGHT_TASKS = [
  { id: 'lyso', label: 'Help Lyso clean up' },
  { id: 'print', label: 'Get Dennis his print job' },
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
  // Pam's desk, shared with Dennis.
  api.addHotspot({
    id: 'pam-desk',
    label: "Pam's desk",
    at: [PAM_DESK[0], PAM_DESK[1] - 50],
    radius: [120, 40],
    standAt: [PAM_DESK[0] + 60, PAM_DESK[1] + 110],
    use: () => api.closeUp(pamDeskCloseUp(api, false).spec),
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
      if (api.holding.has('printout')) {
        api.holding.drop();
        dennis.character.setMood('happy');
        dennis.character.boing(1);
        await api.say([
          { who: 'narrator', text: 'You hand Dennis the printout. Job #4,000,001.' },
          { who: 'dennis', text: '...' },
          { who: 'dennis', text: 'The sun. THAT is what I wanted to print. I remember now.' },
          { who: 'dennis', text: 'Night shift. I have never seen it. Not once. Not ever.' },
          { who: 'dennis', text: 'Thank you. It is going right here. On my side of the tape.' },
        ]);
        api.career.helped('dennis');
        api.checklist.tick('print');
        return;
      }
      if (api.shift.now === 'night' && !api.checklist.isDone('print') && dennisTalks > 0) {
        await api.say([
          { who: 'dennis', text: 'If the printer ever coughs up job #4,000,001... that is mine.' },
        ]);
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
        { who: 'gary', text: 'Tip: the vents go off left to right. Walk between the whooshes.' },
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
      if (api.shift.now === 'night') {
        if (api.checklist.isDone('print') || api.holding.has('printout')) {
          await api.say([{ who: 'narrator', text: 'The printer is asleep. Standing up.' }]);
          return;
        }
        audio.play('squelch', { pitch: 0.8 });
        for (const half of halves) half.character.boing(0.8);
        await api.say([
          { who: 'narrator', text: 'In the quiet, with nobody watching, the printer... prints.' },
          { who: 'printer', text: 'Job #4,000,001. Nnnngh... PING.' },
          { who: 'narrator', text: 'Out slides a picture. A big yellow circle, with lines coming off it.' },
        ]);
        api.holding.take('printout', "Dennis's printout");
        return;
      }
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
 * The plaza's hot vents: off until he clocks in (then all at once, at nine sharp), then
 * taking turns left to right, and off at night. Stand on one as it goes and you get a hot
 * little hop aside.
 */
function addVents(api: SceneApi): { nineOClock: () => void } {
  const { player } = api;
  const glows = VENTS.map((v) => api.addGlow(v, [180, 460], 0xff9a50));
  let clock = 0;
  const burned = new Set<number>();
  let singed = 0;
  /** Seconds left of nine o'clock: every vent erupting at once, as the day shift starts. */
  let morning = 0;
  const erupting = VENTS.map(() => false);

  VENTS.forEach((v, i) =>
    api.addHotspot({
      id: `vent-${i}`,
      label: 'Hot vent',
      at: [v[0], v[1] - 20],
      radius: [90, 45],
      standAt: [v[0] - 160, v[1]],
      use: () =>
        api.say([
          { who: 'narrator', text: 'A hot desk. It rumbles. Best not to be sitting at it when it goes.' },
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
  });

  return {
    // Facilities turns the vents on at nine sharp: every one at once.
    nineOClock: () => {
      morning = ERUPT + 0.3;
      burned.clear();
    },
  };
}

/** What you can pitch Mito, and his answer (null: he's in). */
const PITCHES: readonly (readonly [string, string | null])[] = [
  ["We're like a family here!", 'Families eat each other. Next.'],
  ['Rent-free housing. All the sugar you can burn. Keep your own DNA.', null],
  ['Unpaid, but great exposure!', 'I am a bean. Exposure is how beans die.'],
  ["You'll be fully digest... onboarded!", 'I KNEW it.'],
];

/**
 * Mito: rude, small, orange, and exactly the shape of the empty spot. A freelancer, no
 * fixed address. Pitch him the job and he moves in (which is how mitochondria began: a
 * bacterium that got a deal, shelter and food for energy, and kept its own DNA).
 */
function addMito(api: SceneApi, mito: Actor, onFound: () => void): { swallowed(): void } {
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
    at: () => [mito.pos[0], mito.pos[1] - mito.lift - 40],
    radius: [70, 60],
    standAt: () => clampToWalkable(OFFICE_LANES, [mito.pos[0] - 150, mito.pos[1]]),
    active: () => !swallowed,
    use: async () => {
      await api.say([
        { who: 'mito', text: 'What. I am freelancing. Very in demand. Very busy.' },
        { who: 'mito', text: 'You. Small one. You have an empty spot in there. I can tell.' },
        { who: 'you', text: '...!', mood: 'determined' },
        { who: 'mito', text: 'Last time somebody "hired" me, they tried to eat me.' },
      ]);
      // The pitch: red flags get a no; the real deal (shelter and food, and he keeps his
      // own DNA, which is how endosymbiosis went) gets a yes.
      let tries = 0;
      for (;;) {
        tries++;
        const pick = await api.choose(
          { who: 'mito', text: tries === 1 ? 'So. Pitch me.' : 'Try again. Less red.' },
          PITCHES.map(([line]) => line),
        );
        const [, answer] = PITCHES[pick] ?? PITCHES[0] ?? ['', null];
        if (answer === null) break;
        api.achieve('culture');
        await api.say([{ who: 'mito', text: answer }]);
      }
      await api.say([
        { who: 'mito', text: 'Rent-free. My own DNA. All the sugar I can burn.' },
        { who: 'mito', text: 'Last time, I got acquired. This time, I am choosing.' },
        { who: 'you', text: '!', mood: 'happy' },
      ]);
      // He moves in: the bean hops in, there's a muffled thump.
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
      if (tries === 1) api.achieve('hotdesk');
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
 * Lyso, the night janitor: a lysosome, which in a cell is the waste-disposal crew. Bring
 * him the junk the day crew left lying about and he breaks it all down for parts:
 * autophagy, which cells really do most while they rest.
 */
function addLyso(api: SceneApi, night: { junk: number }): void {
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
    use: async () => {
      talks++;
      if (api.checklist.isDone('lyso')) {
        await api.say([
          { who: 'lyso', text: 'Night shift is the best shift. Nobody watches you.' },
          { who: 'lyso', text: 'Except Lumi. Lumi is always watching. She glows about it.' },
        ]);
        return;
      }
      if (night.junk >= JUNK.length) {
        await api.say([{ who: 'narrator', text: 'You hand over the junk. All of it.' }]);
        audio.play('slurp', { pitch: 0.7 });
        lyso.character.boing(1.4);
        await api.say([
          { who: 'narrator', text: '*CHOMP* *crunch* *gulp*' },
          { who: 'lyso', text: 'Ahh. Autophagy. Fancy word for: I eat the old stuff.' },
          { who: 'lyso', text: 'Broken down to parts. Back on the shelf by morning.' },
          { who: 'lyso', text: 'Nothing is wasted. Except the yogurt. That was just lunch.' },
        ]);
        api.career.helped('lyso');
        api.checklist.tick('lyso');
        return;
      }
      if (talks > 1) {
        await api.say([
          {
            who: 'lyso',
            text: night.junk
              ? `${night.junk} down. There is more out there. I can smell it.`
              : 'Junk. Three bits. The day crew leaves it everywhere.',
          },
        ]);
        return;
      }
      await api.say([
        { who: 'lyso', text: 'Night janitor. Lysosome. I break down waste.' },
        { who: 'lyso', text: 'Paperwork. Old organelles. The occasional intern. Kidding. Mostly.' },
        { who: 'lyso', text: 'The day crew left junk everywhere again. Three bits. Fetch?' },
        { who: 'lyso', text: 'Bring it here and I will digest it. It is literally my job.' },
      ]);
    },
  });
}

/** The junk the day crew left lying about: what Lyso wants brought to him. */
const JUNK: readonly { id: string; label: string; at: Px; lines: Line[] }[] = [
  {
    id: 'husk',
    label: 'Worn-out mitochondrion',
    at: [3180, 1070],
    lines: [
      { who: 'narrator', text: 'An old mitochondrion. Worn out. Retired, very permanently.' },
      { who: 'mito', text: '(muffled) ...That is my cousin.' },
      { who: 'mito', text: '(muffled) Was. Was my cousin. Take him to Lyso. He would want that.' },
    ],
  },
  {
    id: 'protein',
    label: 'Misfolded protein',
    at: [1320, 1420],
    lines: [
      { who: 'narrator', text: 'A protein, folded all wrong. Like a fitted sheet.' },
      { who: 'narrator', text: 'Nobody can fold those. You take it for Lyso.' },
    ],
  },
  {
    id: 'yogurt',
    label: 'Yogurt cup',
    at: [860, 1015],
    lines: [
      { who: 'narrator', text: "Pam's yogurt cup. Empty. Licked clean. Engulfed, even." },
      { who: 'narrator', text: 'LABEL YOUR FOOD, it says on the lid. In Pam handwriting.' },
    ],
  },
];

/** The junk, out on the floor at night until it's picked up. */
function addJunk(api: SceneApi, night: { junk: number }): void {
  const drawings: Record<string, Drawing> = { husk, protein: misfolded, yogurt };
  for (const j of JUNK) {
    let taken = false;
    const draw = drawings[j.id];
    if (!draw) continue;
    // Drawn at double size, so it can be spotted in the dark; with a soft glow.
    const prop = api.addPuppet([(pen) => pen.at(0, 0, () => draw(pen), 0, 2)], j.at, [140, 112]);
    const glow = api.addGlow([j.at[0], j.at[1] - 30], [150, 120], 0xfff0b0);
    let t = Math.random() * 6;
    api.onStep((dt) => {
      t += dt;
      const out = api.shift.now === 'night' && !taken && !api.checklist.isDone('lyso');
      prop.visible = out;
      glow.set(out ? 0.35 + Math.sin(t * 3) * 0.2 : 0);
    });
    api.addHotspot({
      id: `junk-${j.id}`,
      label: j.label,
      at: [j.at[0], j.at[1] - 35],
      radius: [80, 55],
      standAt: clampToWalkable(OFFICE_LANES, [j.at[0] - 110, j.at[1]]),
      shift: 'night',
      active: () => !taken && !api.checklist.isDone('lyso'),
      use: async () => {
        taken = true;
        night.junk++;
        audio.play('pickup');
        await api.say([
          ...j.lines,
          {
            who: 'narrator',
            text:
              night.junk >= JUNK.length
                ? 'That is all of it. Off to Lyso, in the plaza.'
                : `Junk for Lyso: ${night.junk} of ${JUNK.length}.`,
          },
        ]);
      },
    });
  }
}

/** A worn-out mitochondrion: a grey, deflated bean, eyes crossed out. */
function husk(pen: DecalPen): void {
  pen.solid(ellipse(0, -0.08, 0.24, 0.12, 0.1), '#b8aaa0');
  const fold = new Path2D();
  fold.moveTo(-0.15, -0.08);
  fold.quadraticCurveTo(-0.05, -0.02, 0.02, -0.1);
  fold.quadraticCurveTo(0.08, -0.03, 0.16, -0.08);
  pen.line(fold, 2);
  for (const ex of [-0.06, 0.06]) {
    const x = new Path2D();
    x.moveTo(ex - 0.02, -0.06);
    x.lineTo(ex + 0.02, -0.02);
    x.moveTo(ex + 0.02, -0.06);
    x.lineTo(ex - 0.02, -0.02);
    pen.line(x, 2);
  }
}

/** A misfolded protein: a tangled scribble of a ribbon. */
function misfolded(pen: DecalPen): void {
  const knot = new Path2D();
  knot.moveTo(-0.2, -0.16);
  knot.bezierCurveTo(-0.1, 0.1, 0.05, -0.2, 0.1, 0.0);
  knot.bezierCurveTo(0.15, 0.15, -0.15, 0.1, -0.05, -0.12);
  knot.bezierCurveTo(0.05, -0.25, 0.22, -0.05, 0.18, -0.18);
  pen.line(knot, 7);
  pen.solid(circle(-0.2, -0.16, 0.025), '#e88ab0');
  pen.solid(circle(0.18, -0.18, 0.025), '#e88ab0');
}

/** Pam's yogurt cup, empty, on its side. */
function yogurt(pen: DecalPen): void {
  const cup = new Path2D();
  cup.moveTo(-0.16, -0.06);
  cup.lineTo(0.12, -0.02);
  cup.lineTo(0.14, -0.2);
  cup.lineTo(-0.12, -0.22);
  cup.closePath();
  pen.solid(cup, '#f6f1e6');
  pen.solid(rect(-0.01, -0.12, 0.2, 0.04), '#f0a8c0', false);
  pen.solid(ellipse(0.13, -0.11, 0.03, 0.09), '#e8e0d0');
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
          {
            who: 'lumi',
            text:
              idPhotoKind() === 'good'
                ? "Nice photo. Suspiciously nice. ...Approved."
                : idPhotoKind() === 'soup'
                  ? "That's a photo of soup. ...Fine. It's very you. Approved."
                  : "That's a photo of a blink. ...Fine. It's very you. Approved.",
          },
          { who: 'lumi', text: "I'm a dinoflagellate. I glow when I'm stressed." },
          { who: 'lumi', text: 'I have been glowing since I got this job.' },
        ]);
      }
      if (talks === 2) {
        return api.say([
          { who: 'lumi', text: 'Lyso wants a hand with the junk. Dennis wants his printout.' },
          { who: 'lumi', text: 'Somebody should help them. Not me. I am security.' },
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
