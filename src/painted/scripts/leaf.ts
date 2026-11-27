import { audio } from '../../audio/audio';
import {
  AIR_POCKET,
  GREEN_ENERGY,
  LEAF_CLOCK,
  STARCH,
  STOMA,
  VEIN_Y,
  VEINS,
  XYLEM,
} from '../../art/scenes/leaf';
import {
  CHLO_LOOK,
  CHLORO_LOOK,
  GUARD_LOOK,
  GUARD_NIGHT_LOOK,
  HR_LOOK,
} from '../../render/blob/cell-look';
import { circle, ellipse, type Drawing } from '../../render/blob/blob-decals';
import type { Actor } from '../actor';
import { idPhotoKind, setIdPhoto } from '../cast';
import { TIME_CLOCK_SIZE, timeClock } from '../props';
import type { Puppet, SceneApi } from '../scene-api';
import type { Px } from '../walk';
import { hop } from './moves';
import { co2CloseUp, xylemTapCloseUp } from '../minigames/leaf';
import { guttationCloseUp, repairCloseUp, starchCloseUp } from '../minigames/leaf-night';

/**
 * Scene 6, "Inside the Leaf" (Act 2, Tuesday, from 11:00): Facilities' head office. In
 * past the guard cells (see the lobby, leaf-lobby.ts), help Chlo's Green Energy team hit
 * the quarterly sugar target (photosynthesis: light, water and CO₂; they have all the
 * light they could want), and Chlo moves in with you.
 * Five o'clock: Green Energy goes home (no light, no work), but a leaf never closes.
 * Punch in for the night shift. Security changes shift too: the day guards go home and
 * the night pair (limp, which is how a stoma shuts) take the door. The night crew's jobs
 * are the ones plants really do in the dark: ration the day's starch down the phloem so
 * it lasts till dawn, let off the water pressure the roots keep pumping up (guttation),
 * and repair the parts the sun wore out in the sleeping chloroplasts (D1).
 * Five AM: punch out. At sunrise, someone upstairs wants a word: up the xylem to the
 * glass ceiling (the canopy side area).
 */

const ENERGISED_SPEED = 1.15;
/** Where HR pops up. */
const HR_SPOT: Px = [1900, 840];

const TASKS = [
  { id: 'in', label: 'Get past security' },
  { id: 'co2', label: 'Bring CO₂ to Green Energy' },
  { id: 'water', label: 'Bring water to Green Energy' },
  { id: 'sugar', label: 'Hit the sugar target' },
] as const;

const NIGHT_TASKS = [
  { id: 'starch', label: 'Turn the starch into sugar' },
  { id: 'vent', label: 'Let off the water pressure' },
  { id: 'repair', label: "Fix Green Energy's machines" },
] as const;

/** Hours each task takes: 11:00 in, five o'clock when the sugar's made; nine to five at night. */
const HOURS: Partial<Record<string, number>> = {
  co2: 2,
  water: 2,
  sugar: 2,
  starch: 4,
  vent: 2,
  repair: 2,
};

/** Where the day is up to: the day shift, five o'clock, the night shift, five AM, morning. */
type Phase = 'day' | 'five' | 'night' | 'dawn' | 'done';

interface LeafState {
  /** Chlo has explained the sugar target. */
  briefed: boolean;
  delivered: Set<'co2' | 'water'>;
  /** Chlo's inside him now. */
  chlo: boolean;
  /** Sunrise: the elevator's open to him. */
  upstairs: boolean;
  phase: Phase;
  /** The xylem tap's on: water's coming along the belts. */
  waterOn: boolean;
  /** Water and CO₂ both in: sugar's coming off the line. */
  sugarOn: boolean;
}

export async function leafScript(api: SceneApi): Promise<void> {
  const { player } = api;
  if (!idPhotoKind()) setIdPhoto(true);
  player.speed = ENERGISED_SPEED;
  player.restMood = 'neutral';
  // Straight here (for testing), the clock still says eleven.
  if (!api.shift.clockedIn) api.shift.clockIn();
  if (api.shift.hour < 11) api.shift.advance(11 - api.shift.hour);

  const hr = api.addActor(HR_LOOK, HR_SPOT, 7);
  hr.hide();
  hr.facing = -1;
  hr.lookAt = () => [player.pos[0], player.pos[1] - 60];

  const state: LeafState = {
    briefed: false,
    delivered: new Set(),
    chlo: false,
    upstairs: false,
    phase: 'day',
    waterOn: false,
    sugarOn: false,
  };
  addGuards(api);
  const green = addChlo(api, state);
  addTeam(api);
  addSupplies(api, state, green);
  addXylem(api, state);
  addStarch(api);
  addVeinFlow(api, state);

  // The time clock: in for the night at five, out at five in the morning.
  api.addProp(timeClock(), LEAF_CLOCK, TIME_CLOCK_SIZE);
  api.addHotspot({
    id: 'time-clock',
    label: 'Time clock',
    at: [LEAF_CLOCK[0], LEAF_CLOCK[1] - 100],
    radius: [70, 110],
    standAt: [LEAF_CLOCK[0] + 20, LEAF_CLOCK[1] + 140],
    use: async () => {
      if (state.phase === 'five') {
        audio.play('punch');
        await api.say([{ who: 'narrator', text: '*ka-CHUNK* Out. *ka-CHUNK* Back in.' }]);
        api.checklist.tick('punch');
        state.phase = 'night';
        await api.shift.change('night', 21);
        api.checklist.show('Night shift', NIGHT_TASKS);
        await nightfall(api);
        return;
      }
      if (state.phase === 'dawn') {
        await morning();
        return;
      }
      await api.say([
        {
          who: 'narrator',
          text:
            state.phase === 'night'
              ? 'Night shift. The clock ticks very quietly, so as not to wake Green Energy.'
              : 'The leaf has a time clock too. Of course it does. You are on the clock.',
        },
      ]);
    },
  });

  /** Five AM, punched out: sunrise, and someone upstairs would like a word. */
  const morning = async (): Promise<void> => {
    audio.play('punch');
    await api.say([{ who: 'narrator', text: '*ka-CHUNK* Clocked out.' }]);
    api.checklist.tick('out');
    state.phase = 'done';
    await api.shift.change('day', 6);
    hr.pos = [player.pos[0] + 220, player.pos[1]];
    await hr.pop(true);
    await api.say([
      { who: 'hr', text: 'Good morning! A day AND a night in Facilities! Look at you go!' },
      { who: 'hr', text: 'Someone upstairs would like to see you. All the way upstairs.' },
      { who: 'hr', text: 'Take the elevator. The xylem. It only goes up. Like you, sweetie!' },
      {
        who: 'hr',
        text: 'Quick, before sunrise. The view up there is lovely. Not that you get it.',
      },
    ]);
    state.upstairs = true;
    api.checklist.show('Sunrise', [{ id: 'up', label: 'Ride the xylem up' }]);
    await hr.pop(false);
  };

  api.onDispose(
    api.checklist.onTick((id) => {
      const hours = HOURS[id];
      if (hours) api.shift.advance(hours);
    }),
  );
  api.guardExit(
    () => false,
    () =>
      api.say([{ who: 'narrator', text: 'You are inside a leaf. There is no way out but up.' }]),
  );

  // Development: skipping ahead (?at=inside|five|night|dawn).
  const skipTo = ['inside', 'five', 'night', 'dawn'].indexOf(api.checkpoint ?? '');
  await api.arrived;
  // Back on the list (a new scene clears it): security's done, out in the lobby.
  api.checklist.show('Tuesday · the leaf', TASKS);
  api.checklist.tick('in');
  if (skipTo >= 1) {
    state.briefed = true;
    state.chlo = true;
    state.waterOn = true;
    state.sugarOn = true;
    for (const id of ['co2', 'water', 'sugar']) api.checklist.tick(id);
  }
  if (skipTo >= 2) {
    state.phase = 'night';
    player.pos = [LEAF_CLOCK[0] + 20, LEAF_CLOCK[1] + 140];
    api.checklist.show("Five o'clock", [{ id: 'punch', label: 'Punch in for the night shift' }]);
    api.checklist.tick('punch');
    await api.shift.change('night', 21);
    api.checklist.show('Night shift', NIGHT_TASKS);
  }
  if (skipTo >= 3) {
    state.phase = 'dawn';
    for (const id of ['starch', 'vent', 'repair']) api.checklist.tick(id);
    api.checklist.show('Five AM', [{ id: 'out', label: 'Punch out' }]);
  }
  if (skipTo < 0) {
    await api.say([
      { who: 'narrator', text: 'You squeeze in between the guard cells.' },
      {
        who: 'narrator',
        text: 'Inside, everything glows green and gold. The light is everywhere.',
      },
      { who: 'mito', text: '(muffled) Still bright. Still hate it.' },
    ]);
  }

  // Five o'clock: the sugar's made. The day crew goes home; Facilities doesn't.
  await api.until(() => api.checklist.isDone('sugar') && !api.isBusy());
  if (state.phase === 'day')
    await api.cutscene(async () => {
      player.stop();
      audio.play('bell');
      await api.say([{ who: 'narrator', text: "*DING DING* Five o'clock." }]);
      hr.pos = [player.pos[0] + 220, player.pos[1]];
      await hr.pop(true);
      await api.say([
        { who: 'hr', text: 'What a Tuesday! Two departments in one Associate!' },
        { who: 'hr', text: 'Green Energy clocks off at sunset. No light, no work. Lucky them.' },
        { who: 'hr', text: 'But a leaf never really closes. Facilities runs nights!' },
        { who: 'hr', text: 'Punch in at the clock by the door, sweetie. Night shift!' },
        { who: 'you', text: '...', mood: 'sad' },
      ]);
      state.phase = 'five';
      api.checklist.show("Five o'clock", [{ id: 'punch', label: 'Punch in for the night shift' }]);
      await hr.pop(false);
    });

  // Five in the morning: the night's work done.
  await api.until(
    () => NIGHT_TASKS.every((task) => api.checklist.isDone(task.id)) && !api.isBusy(),
  );
  if (state.phase === 'night')
    await api.cutscene(async () => {
      player.stop();
      audio.play('bell');
      await api.say([
        { who: 'narrator', text: '*DING DING* Five AM. The night shift is over.' },
        { who: 'mito', text: '(muffled) Already? I was just getting going.' },
      ]);
      state.phase = 'dawn';
      api.checklist.show('Five AM', [{ id: 'out', label: 'Punch out' }]);
    });
}

/** Sunset in the leaf: the light goes, Green Energy powers down, and Mito perks up. */
async function nightfall(api: SceneApi): Promise<void> {
  await api.cutscene(async () => {
    await api.say([
      { who: 'narrator', text: 'The light through the ceiling goes orange, then pink, then out.' },
      {
        who: 'narrator',
        text: 'All along the cubicle row, the chloroplasts power down. Asleep at their desks.',
      },
      { who: 'chlo', text: '(muffled) No light... no work... night night...' },
      { who: 'mito', text: '(muffled) Finally. The night shift. MY shift.' },
      {
        who: 'mito',
        text: '(muffled) Plants stop making sugar after dark. I never stop burning it.',
      },
      { who: 'narrator', text: 'Over at the door, security changes shift too.' },
      { who: 'guards', text: '(left) That is us. Twelve hours turgid. Night, lads.' },
      { who: 'nightguards', text: '(yawning) Evening. We will take it from here.' },
      { who: 'nightguards', text: '(slumping together) There. Door shut. Job done.' },
      {
        who: 'narrator',
        text: 'Tonight: make the starch last, let off the water pressure, fix the machines.',
      },
    ]);
  });
}

/**
 * Stoma security, just inside the stoma (they let him in out in the lobby). By day, the
 * day pair: swollen and standing apart, the door open between them. At night they go
 * home and the night pair take over: limp, slumped together, door shut (stomata close in
 * the dark to save water; guard cells shut by going floppy).
 */
function addGuards(api: SceneApi): void {
  const { player } = api;
  const pair = (look: typeof GUARD_LOOK, spots: [Px, Px], shift: 'day' | 'night'): void => {
    spots.forEach((spot, i) => {
      const g = api.addActor(look, spot, 61 + i + (shift === 'night' ? 2 : 0));
      g.shift = shift;
      g.facing = 1;
      g.lookAt = () => [player.pos[0], player.pos[1] - 60];
      g.size = shift === 'night' ? 1 : 1.15;
      g.character.setMood(shift === 'night' ? 'sleepy' : 'determined');
      g.restMood = shift === 'night' ? 'sleepy' : 'determined';
    });
  };
  pair(
    GUARD_LOOK,
    [
      [STOMA[0] - 10, STOMA[1] - 95],
      [STOMA[0] - 10, STOMA[1] + 95],
    ],
    'day',
  );
  pair(
    GUARD_NIGHT_LOOK,
    [
      [STOMA[0], STOMA[1] - 20],
      [STOMA[0], STOMA[1] + 40],
    ],
    'night',
  );
  let nightTalks = 0;
  api.addHotspot({
    id: 'guards-night',
    cursor: 'talk',
    label: 'Night security',
    shift: 'night',
    at: [STOMA[0], STOMA[1] - 60],
    radius: [90, 130],
    standAt: [STOMA[0] + 180, STOMA[1]],
    use: () => {
      nightTalks++;
      return api.say(
        nightTalks === 1
          ? [
              { who: 'nightguards', text: '(left) Night security. Same job as the day lot.' },
              { who: 'nightguards', text: '(right) Less water. Guard cells go limp at night.' },
              { who: 'nightguards', text: '(left) Limp means shut. Shut means secure.' },
              { who: 'nightguards', text: '(right) We are the most secure people in the leaf.' },
              { who: 'nightguards', text: '(left) We are also the least turgid. Do not say it.' },
            ]
          : [
              { who: 'nightguards', text: '(left) Door is shut. Till sunrise.' },
              { who: 'nightguards', text: '(right) Then the day lot swell up and open it.' },
              { who: 'nightguards', text: '(left) Not a minute before. Union rules.' },
            ],
      );
    },
  });
  api.addHotspot({
    id: 'guards',
    cursor: 'talk',
    label: 'Guard cells',
    shift: 'day',
    at: [STOMA[0], STOMA[1] - 60],
    radius: [90, 150],
    standAt: [STOMA[0] + 200, STOMA[1]],
    use: () =>
      api.say([
        { who: 'guards', text: '(left) Still open. Still turgid.' },
        { who: 'guards', text: '(right) You said it.' },
      ]),
  });
}

/** Chlo, team lead of Green Energy: a chloroplast, very busy, very sunny. */
function addChlo(api: SceneApi, state: LeafState): { waterArrived(): Promise<void> } {
  const { player } = api;
  const spot: Px = [GREEN_ENERGY[0] + 60, GREEN_ENERGY[1] + 30];
  const chlo = api.addActor(CHLO_LOOK, spot, 63);
  chlo.facing = -1;
  chlo.lookAt = () => [player.pos[0], player.pos[1] - 60];
  chlo.character.setMood('happy');
  let bob = 0;
  api.onStep((dt) => {
    bob += dt;
    if (!state.chlo) chlo.lift = 10 + Math.sin(bob * 2.4) * 5;
  });

  const deliver = async (what: 'co2' | 'water'): Promise<void> => {
    if (what === 'co2') api.holding.drop();
    state.delivered.add(what);
    await api.say([
      what === 'co2'
        ? { who: 'chlo', text: 'CO₂! Fresh from the lounge! Beautiful. Into the machine.' }
        : {
            who: 'chlo',
            text: '(from Green Energy) WATER! Coming down the line! Lovely. Into the machine.',
          },
    ]);
    api.checklist.tick(what);
    if (state.delivered.size === 2) await startSugar();
  };

  /** Light, water, CO₂: the line starts turning out sugar. */
  const startSugar = async (): Promise<void> => {
    await api.say([{ who: 'chlo', text: 'Light: obviously. Water: check. CO₂: check. Aaaand...' }]);
    audio.play('solve');
    state.sugarOn = true;
    await api.say([
      {
        who: 'narrator',
        text: 'The whole cubicle row hums. Down on the line, sugar starts rolling out.',
      },
      { who: 'chlo', text: 'SUGAR! Come here, come here! I need to talk to you!' },
    ]);
  };

  /** The sugar's flowing: Chlo, delighted, moves in with you. */
  const makeSugar = async (): Promise<void> => {
    await api.say([
      { who: 'chlo', text: 'Look at it go! Quarterly target: HIT! You are a natural!' },
      { who: 'chlo', text: "Honestly? You've got great... internal space. Lots of room in there." },
      { who: 'chlo', text: "I'm transferring. To you. Effective immediately." },
      { who: 'you', text: '?!', mood: 'surprised' },
    ]);
    await hop(api, chlo, [player.pos[0], player.pos[1] + 1], 60);
    audio.play('slurp', { pitch: 1.5 });
    await chlo.pop(false);
    state.chlo = true;
    player.character.boing(1.3);
    await api.say([
      { who: 'narrator', text: '*thump*' },
      { who: 'mito', text: '(muffled) Excuse me. EXCUSE me. I was here first.' },
      { who: 'chlo', text: '(muffled) Plenty of room! Ooh, is that a nucleus? Very nice.' },
      { who: 'mito', text: '(muffled) Another one. Wonderful. I am not sharing the light.' },
      { who: 'narrator', text: 'You feel... photosynthetic. A little greener around the edges.' },
    ]);
    api.achieve('chlo');
    api.checklist.tick('sugar');
  };

  api.addHotspot({
    id: 'chlo',
    cursor: 'talk',
    label: 'Chlo (Green Energy)',
    at: () => [chlo.pos[0], chlo.pos[1] - chlo.lift - 40],
    radius: [80, 60],
    standAt: [GREEN_ENERGY[0], GREEN_ENERGY[1] + 60],
    active: () => !state.chlo,
    use: async () => {
      if (state.sugarOn) return makeSugar();
      if (api.holding.has('co2')) return deliver('co2');
      if (!state.briefed) {
        state.briefed = true;
        await api.say([
          { who: 'chlo', text: "Ooh, a new Associate! Hi! I'm Chlo, Green Energy. Team lead!" },
          {
            who: 'chlo',
            text: 'We turn sunlight into sugar. That is the whole company, basically.',
          },
          { who: 'chlo', text: 'Problem: quarterly sugar target, and we are SHORT.' },
          { who: 'chlo', text: 'Photosynthesis needs three things. Light, water, CO₂.' },
          { who: 'chlo', text: 'Light? We are DROWNING in light. Water and CO₂, we need.' },
          {
            who: 'chlo',
            text: 'Water comes in on the belts. When someone turns it on. Nobody has.',
          },
          {
            who: 'chlo',
            text: 'CO₂ is around here somewhere. Floating about. Leaves breathe, you know.',
          },
          { who: 'you', text: '...?', mood: 'surprised' },
          {
            who: 'chlo',
            text: 'The sun? Never seen it. We get the light, not the view. Chop chop!',
          },
        ]);
        return;
      }
      const missing = (['co2', 'water'] as const).filter((x) => !state.delivered.has(x));
      await api.say([
        {
          who: 'chlo',
          text:
            missing.length === 2
              ? 'Water and CO₂! Light we have. So much light.'
              : missing[0] === 'co2'
                ? 'Just the CO₂ now! It floats about somewhere. Find some!'
                : 'Just the water now! The belts are still empty. Somebody turn it on!',
        },
      ]);
    },
  });
  return { waterArrived: () => deliver('water') };
}

/** The rest of Green Energy, at their desks in the palisade: a line or two each. */
function addTeam(api: SceneApi): void {
  const { player } = api;
  const team: [Px, string[]][] = [
    [
      [GREEN_ENERGY[0] - 130, GREEN_ENERGY[1] + 20],
      [
        'Thylakoid stacks, all day. Light in, energy out.',
        'Ever seen the sun? No. Nobody here has. We just catch what comes through.',
      ],
    ],
    [
      [GREEN_ENERGY[0] + 190, GREEN_ENERGY[1] + 40],
      [
        'I am in the shade of the cubicle in front. I get the light second-hand.',
        'Like gossip. Warm gossip.',
      ],
    ],
  ];
  team.forEach(([at, lines], i) => {
    const member: Actor = api.addActor(CHLORO_LOOK, at, 64 + i);
    member.lookAt = () => [player.pos[0], player.pos[1] - 60];
    const mood = i ? 'sad' : 'happy';
    member.character.setMood(mood);
    member.restMood = mood;
    // No light, no work: asleep at their desks all night.
    api.shift.onChange((shift) => {
      member.restMood = shift === 'night' ? 'sleepy' : mood;
      member.character.setMood(member.restMood);
    });
    api.addHotspot({
      id: `team-${i}`,
      cursor: 'talk',
      label: 'Green Energy',
      at: [at[0], at[1] - 40],
      radius: [60, 50],
      standAt: [at[0], at[1] + 80],
      // At night, until the maintenance is done, the desk is the task instead.
      active: () => api.shift.now === 'day' || api.checklist.isDone('repair'),
      use: async () => {
        await api.say(
          (api.shift.now === 'night' ? ['Zzz... photons... five more minutes...'] : lines).map(
            (text) => ({ who: 'narrator' as const, text: `"${text}"` }),
          ),
        );
      },
    });
    api.addHotspot({
      id: `repair-${i}`,
      label: 'Overnight maintenance',
      at: [at[0], at[1] - 40],
      radius: [70, 60],
      standAt: [at[0], at[1] + 80],
      shift: 'night',
      active: () => !api.checklist.isDone('repair'),
      use: () => repair(api),
    });
    // A pulsing glow and a bobbing warning tag over the sleeping desks while their
    // machines need fixing.
    const glow = api.addGlow([at[0], at[1] - 40], [170, 150], 0xffc86a);
    const tagAt: Px = [at[0], at[1] - 70];
    const tag = api.addPuppet([warningTag()], tagAt, [44, 56], at[1] + 200);
    let t = i * 1.7;
    api.onStep((dt) => {
      t += dt;
      const wanted = api.shift.now === 'night' && !api.checklist.isDone('repair');
      glow.set(wanted ? 0.55 + Math.sin(t * 4) * 0.35 : 0);
      tag.visible = wanted;
      tag.moveTo([tagAt[0], tagAt[1] - Math.abs(Math.sin(t * 3)) * 8]);
    });
  });
}

/** A little amber "needs fixing" tag, with a point at the bottom. */
function warningTag(): Drawing {
  return (pen) => {
    const tag = new Path2D();
    tag.roundRect(-0.18, -0.13, 0.36, 0.38, 0.09);
    tag.moveTo(-0.07, -0.12);
    tag.lineTo(0, -0.26);
    tag.lineTo(0.07, -0.12);
    pen.solid(tag, '#f6b94a');
    pen.text('!', 0, 0.06, 0.3);
  };
}

/** Overnight maintenance on the sleeping team's photosystems. */
async function repair(api: SceneApi): Promise<void> {
  await api.say([
    { who: 'narrator', text: 'Green Energy, asleep at their desks. Their machines are not well.' },
    {
      who: 'mito',
      text: '(muffled) A day of sunlight cracks the D1 parts. Somebody fixes them overnight.',
    },
    { who: 'mito', text: '(muffled) The cracked ones pop up. Whack them. Not the shiny new ones.' },
  ]);
  const game = repairCloseUp();
  await api.closeUp(game.spec);
  if (!game.done()) {
    await api.say([{ who: 'narrator', text: 'Still a few cracked ones knocking about in there.' }]);
    return;
  }
  await api.say([
    { who: 'narrator', text: 'Every photosystem, good as new. Nobody stirred.' },
    { who: 'narrator', text: 'Tomorrow the sun will break them again. That is the job.' },
  ]);
  api.checklist.tick('repair');
}

/** The two things Green Energy is short of: a bubble of CO₂, and a cup of xylem water. */
function addSupplies(
  api: SceneApi,
  state: LeafState,
  green: { waterArrived(): Promise<void> },
): void {
  const take = async (id: 'co2' | 'water', label: string, lines: string[]): Promise<void> => {
    if (!state.briefed) {
      await api.say([{ who: 'narrator', text: lines[0] ?? '' }]);
      return;
    }
    if (state.delivered.has(id) || api.holding.has(id)) {
      await api.say([{ who: 'narrator', text: 'Green Energy has plenty of that now.' }]);
      return;
    }
    if (!api.holding.empty) {
      await api.say([{ who: 'narrator', text: 'Your pseudopods are full.' }]);
      return;
    }
    api.holding.take(id, label);
    await api.say(lines.slice(1).map((text) => ({ who: 'narrator' as const, text })));
  };
  api.addHotspot({
    id: 'air-pocket',
    label: 'Air pocket',
    at: [AIR_POCKET[0], AIR_POCKET[1] - 20],
    radius: [130, 60],
    standAt: [AIR_POCKET[0], AIR_POCKET[1] - 40],
    use: async () => {
      if (!state.briefed || state.delivered.has('co2') || api.holding.has('co2')) {
        await take('co2', 'A jar of CO₂', [
          'An air pocket between the spongy cells. Gas floats about in it, fizzing.',
        ]);
        return;
      }
      if (!api.holding.empty) {
        await api.say([{ who: 'narrator', text: 'Your pseudopods are full.' }]);
        return;
      }
      const catcher = co2CloseUp(api);
      await api.closeUp(catcher.spec);
      if (!catcher.caught()) return;
      await take('co2', 'A jar of CO₂', [
        '',
        'A jar of CO₂, fizzing away. Somewhere, a guard cell feels a draught.',
      ]);
    },
  });
  api.addHotspot({
    id: 'xylem-tap',
    label: 'Water tap (xylem)',
    at: [TAP[0] - 10, TAP[1] - 20],
    radius: [70, 70],
    standAt: [XYLEM[0] - 60, XYLEM[1] + 40],
    use: async () => {
      if (api.shift.now === 'night') {
        if (api.checklist.isDone('vent')) {
          await api.say([{ who: 'narrator', text: 'The gauges are calm. Drip... drip...' }]);
          return;
        }
        await api.say([
          { who: 'narrator', text: 'The pipes are groaning. Every gauge on the xylem is rising.' },
          {
            who: 'narrator',
            text: 'The roots pump water up all night, and with the stomata shut, none gets out.',
          },
          { who: 'narrator', text: 'It has to go somewhere. Out the pores on the edge, ideally.' },
        ]);
        const game = guttationCloseUp();
        await api.closeUp(game.spec);
        if (!game.done()) {
          await api.say([{ who: 'narrator', text: 'Still groaning. Still rising.' }]);
          return;
        }
        await api.say([
          { who: 'narrator', text: "Tomorrow, people will call those drops 'dew'. Let them." },
        ]);
        api.checklist.tick('vent');
        return;
      }
      if (!state.briefed) {
        await api.say([
          { who: 'narrator', text: 'A tap on the xylem: a tube of water running up the wall.' },
          { who: 'narrator', text: 'It is off. A label says: GREEN ENERGY SUPPLY. ASK CHLO.' },
        ]);
        return;
      }
      if (state.waterOn) {
        await api.say([
          { who: 'narrator', text: 'Running. The belts carry the water along to Green Energy.' },
        ]);
        return;
      }
      const tap = xylemTapCloseUp();
      await api.closeUp(tap.spec);
      if (!tap.opened()) {
        await api.say([{ who: 'narrator', text: 'Still not joined up. The ticket stays open.' }]);
        return;
      }
      await api.say([{ who: 'narrator', text: 'Somewhere inside the wall, a pipe goes CLUNK.' }]);
      state.waterOn = true;
      audio.play('slurp', { pitch: 0.6 });
      await api.say([
        {
          who: 'narrator',
          text: 'Water starts dropping onto the belts and riding off along them.',
        },
      ]);
      await green.waterArrived();
    },
  });
}

/** The xylem elevator (up only) and the phloem chute beside it (down only, for sugar). */
function addXylem(api: SceneApi, state: LeafState): void {
  addTubeFlow(api, state);
  api.addHotspot({
    id: 'elevator',
    cursor: 'go',
    label: 'Elevator (xylem, up)',
    at: [XYLEM[0] - 60, XYLEM[1] - 55],
    radius: [50, 60],
    standAt: [XYLEM[0] - 60, XYLEM[1] + 40],
    use: async () => {
      if (!state.upstairs) {
        await api.say([
          {
            who: 'narrator',
            text: 'The xylem elevator. UP ONLY. A little sign: EXECUTIVES & WATER.',
          },
          { who: 'narrator', text: 'You are neither. Yet.' },
        ]);
        return;
      }
      audio.play('erupt', { pitch: 1.6, volume: 0.6 });
      api.checklist.tick('up');
      api.travel('canopy');
    },
  });
  api.addHotspot({
    id: 'phloem',
    label: 'Phloem (down)',
    at: [XYLEM[0] + 70, XYLEM[1] - 200],
    radius: [45, 120],
    standAt: [XYLEM[0] + 60, XYLEM[1] + 40],
    use: async () => {
      await api.say([
        { who: 'narrator', text: 'The phloem: sugar going down, to the rest of the plant.' },
        {
          who: 'narrator',
          text:
            api.shift.now === 'night' && !api.checklist.isDone('starch')
              ? 'It runs all night, on whatever the starch basket sends it.'
              : 'Xylem up, phloem down. Never mix them up. Someone did once.',
        },
      ]);
    },
  });
}

/**
 * The starch basket in the Green Energy nook. By day the team makes more sugar than it
 * can ship, so it packs the rest as starch; at night someone has to unpack it and post
 * it down the phloem. (Leaves really do this.) That someone is the night shift.
 */
function addStarch(api: SceneApi): void {
  api.addProp(starchBasket(), STARCH, [110, 90]);
  api.addHotspot({
    id: 'starch',
    label: 'Starch basket',
    at: [STARCH[0], STARCH[1] - 45],
    radius: [60, 50],
    standAt: [GREEN_ENERGY[0], GREEN_ENERGY[1] + 60],
    use: async () => {
      if (api.shift.now !== 'night') {
        await api.say([
          {
            who: 'narrator',
            text: 'STARCH. The sugar Green Energy makes but cannot ship, packed for later.',
          },
          {
            who: 'narrator',
            text: 'Someone unpacks it at night. Not them. They are asleep by then.',
          },
        ]);
        return;
      }
      if (api.checklist.isDone('starch')) {
        await api.say([{ who: 'narrator', text: 'Empty. Green Energy will refill it tomorrow.' }]);
        return;
      }
      await api.say([
        { who: 'narrator', text: 'The whole of today, in a basket. As starch. It cannot travel.' },
        { who: 'narrator', text: 'By dawn it has to be sugar, and on its way to the roots.' },
        { who: 'mito', text: '(muffled) And me. I am the rest of the plant too. Sort of.' },
      ]);
      const game = starchCloseUp();
      await api.closeUp(game.spec);
      if (!game.done()) {
        await api.say([{ who: 'narrator', text: 'Still all starch. The night is young.' }]);
        return;
      }
      await api.say([
        { who: 'narrator', text: 'Starch cannot travel. Sugar can. So every night, the leaf' },
        {
          who: 'narrator',
          text: 'snips the whole day back into sugar, two at a time. In the dark.',
        },
      ]);
      api.checklist.tick('starch');
    },
  });
}

/** A woven basket of starch granules (pale, with growth rings). */
function starchBasket(): Drawing {
  return (pen) => {
    const grains: [number, number, number, number][] = [
      [-0.24, 0.08, 0.2, 0.16],
      [0.06, 0.16, 0.22, 0.18],
      [0.3, 0.06, 0.18, 0.15],
    ];
    for (const [x, y, rx, ry] of grains) {
      pen.solid(ellipse(x, y, rx, ry, -0.2), '#f4efdc');
      pen.line(ellipse(x + 0.02, y - 0.01, rx * 0.6, ry * 0.6, -0.2), 1.2);
      pen.line(ellipse(x + 0.03, y - 0.02, rx * 0.25, ry * 0.25, -0.2), 1.2);
    }
    const basket = new Path2D();
    basket.moveTo(-0.5, 0.02);
    basket.lineTo(0.5, 0.02);
    basket.lineTo(0.42, -0.44);
    basket.lineTo(-0.42, -0.44);
    basket.closePath();
    pen.solid(basket, '#c9a46a');
    const weave = new Path2D();
    for (const y of [-0.12, -0.28]) {
      weave.moveTo(-0.46, y);
      weave.lineTo(0.46, y);
    }
    pen.line(weave, 1.2);
    pen.text('STARCH', 0, -0.2, 0.12);
  };
}

/**
 * The veins, working like conveyor belts. They're always running (little slats going
 * by), but empty until there's something to carry: once the xylem tap's on, water
 * drops ride along the bottom towards Green Energy; once Green Energy has water and
 * CO₂, sugar cubes ride along the top, away from it, out to the rest of the plant.
 */
function addVeinFlow(api: SceneApi, state: LeafState): void {
  const SPEED = 70;
  const GAP = 150;
  const MARGIN = 50;
  const nook = GREEN_ENERGY[0];
  interface Rider {
    puppet: Puppet;
    x: number;
    dir: 1 | -1;
    x0: number;
    x1: number;
    y: number;
    /** On yet? (Slats always; water once the tap's on; sugar once it's being made.) */
    on: () => boolean;
    /** Seconds it's been on: things come off the source end and fill the belt from there. */
    since: number;
  }
  const items: Rider[] = [];
  for (const [x0, x1] of VEINS) {
    // Water heads in, towards Green Energy; sugar heads out, away from it.
    const toward: 1 | -1 = (x0 + x1) / 2 < nook ? 1 : -1;
    for (let x = x0 + MARGIN; x < x1 - MARGIN; x += GAP / 2) {
      items.push({
        puppet: api.addPuppet([beltSlat()], [x, VEIN_Y + 22], [10, 46], VEIN_Y),
        x,
        dir: toward,
        x0,
        x1,
        y: VEIN_Y + 22,
        on: () => true,
        since: Infinity,
      });
    }
    let n = 0;
    for (let x = x0 + MARGIN; x < x1 - MARGIN; x += GAP) {
      items.push({
        puppet: api.addPuppet(
          [CANDIES[n++ % CANDIES.length] ?? sugarCube()],
          [x, VEIN_Y + 3],
          [52, 52],
          VEIN_Y,
        ),
        x,
        dir: toward === 1 ? -1 : 1,
        x0,
        x1,
        // A bigger frame (room for a tilted lollipop), so set a little lower.
        y: VEIN_Y + 3,
        on: () => state.sugarOn,
        since: 0,
      });
      items.push({
        puppet: api.addPuppet([waterDrop()], [x + GAP / 2, VEIN_Y + 22], [22, 26], VEIN_Y),
        x: x + GAP / 2,
        dir: toward,
        x0,
        x1,
        y: VEIN_Y + 22,
        on: () => state.waterOn,
        since: 0,
      });
    }
  }
  api.onStep((dt) => {
    for (const it of items) {
      it.x += it.dir * SPEED * dt;
      const lo = it.x0 + MARGIN;
      const hi = it.x1 - MARGIN;
      if (it.x > hi) it.x = lo + (it.x - hi);
      if (it.x < lo) it.x = hi - (lo - it.x);
      it.puppet.moveTo([it.x, it.y]);
      if (it.on()) it.since += dt;
      // Only what's come off the source end since it was turned on (so the belt fills up
      // from there), and tucked out of sight at the cut ends.
      const fromSource = it.dir > 0 ? it.x - lo : hi - it.x;
      it.puppet.visible =
        it.on() && fromSource <= it.since * SPEED && it.x > lo + 6 && it.x < hi - 6;
    }
  });
}

/** A slat of the belt, going by: a faint dark tick, so it looks like it's running. */
function beltSlat(): Drawing {
  return (pen) => {
    const slat = new Path2D();
    slat.rect(-0.014, -0.22, 0.028, 0.44);
    pen.solid(slat, 'rgba(96, 74, 56, 0.75)', false);
  };
}

/** A little sugar cube, white with a sparkle. */
function sugarCube(): Drawing {
  return (pen) => {
    const cube = new Path2D();
    cube.roundRect(-0.1, -0.13, 0.2, 0.2, 0.03);
    pen.solid(cube, '#fbf8ee');
    pen.solid(ellipse(-0.04, 0.02, 0.025, 0.015), '#ffffff', false);
  };
}

/** A little drop of water. */
function waterDrop(): Drawing {
  return (pen) => {
    const drop = new Path2D();
    drop.moveTo(0, 0.12);
    drop.bezierCurveTo(0.03, 0.06, 0.08, 0.0, 0.08, -0.05);
    drop.arc(0, -0.05, 0.08, 0, Math.PI, true);
    drop.bezierCurveTo(-0.08, 0.0, -0.03, 0.06, 0, 0.12);
    pen.solid(drop, '#9ed6ee');
  };
}

/** The tap on the side of the xylem tube: where the water comes out. */
const TAP: Px = [XYLEM[0] - 128, 420];
/** Where the tap's drip lands: on the far end of the belt, where the water sets off. */
const DRIP_X = (VEINS[VEINS.length - 1]?.[1] ?? XYLEM[0]) - 62;

/**
 * The xylem and phloem, working: bubbles of water rising up the xylem (it only goes
 * up), sugar cubes sliding down the phloem, and a brass tap on the xylem's side that
 * drips, and glows while Green Energy is waiting on water.
 */
function addTubeFlow(api: SceneApi, state: LeafState): void {
  const [tx] = [XYLEM[0] - 60];
  const px = XYLEM[0] + 70;
  const sortY = XYLEM[1] + 21;
  // Bubbles, rising.
  const bubbles = Array.from({ length: 9 }, (_, i) => ({
    puppet: api.addPuppet([bubble()], [tx, 0], [18, 18], sortY),
    x: tx + (((i * 37) % 50) - 25),
    y: (i / 9) * 520,
    wobble: i * 1.3,
  }));
  // Sugar, sliding down.
  const sugar = Array.from({ length: 5 }, (_, i) => ({
    puppet: api.addPuppet([CANDIES[i % CANDIES.length] ?? sugarCube()], [px, 0], [52, 52], sortY),
    y: (i / 5) * 520,
  }));
  // The tap, and a drip falling from it.
  api.addProp(tapDrawing(), [TAP[0], TAP[1] + 20], [120, 80]);
  const drip = api.addPuppet([waterDrop()], TAP, [16, 20], sortY);
  const glow = api.addGlow([TAP[0] - 10, TAP[1] - 10], [140, 140], 0x9ed6ff);
  let dripY = 0;
  let t = 0;
  api.onStep((dt) => {
    t += dt;
    for (const b of bubbles) {
      b.y -= dt * 110;
      if (b.y < 10) b.y += 520;
      b.puppet.moveTo([b.x + Math.sin(t * 3 + b.wobble) * 6, b.y]);
    }
    for (const c of sugar) {
      c.y += dt * 60;
      if (c.y > 530) c.y -= 520;
      c.puppet.moveTo([px, c.y]);
      // Sweets only go down it once Green Energy's making them.
      c.puppet.visible = state.sugarOn;
    }
    // Dripping onto the end of the belt, only while the tap's on.
    const fall = VEIN_Y + 22 - (TAP[1] + 4);
    dripY += dt * (60 + dripY * 3);
    if (dripY > fall) dripY = 0;
    drip.moveTo([DRIP_X, TAP[1] + 4 + dripY]);
    drip.visible = state.waterOn && dripY > 2;
    const wanted = state.briefed && !state.waterOn;
    glow.set(wanted ? 0.55 + Math.sin(t * 4) * 0.35 : 0);
  });
}

/** A bubble of water, rising. */
function bubble(): Drawing {
  return (pen) => {
    pen.solid(circle(0, 0, 0.07), '#e4f6fc');
    pen.solid(circle(-0.025, 0.025, 0.02), '#ffffff', false);
  };
}

/** The tap: a brass spout sticking out of the tube, with a little wheel on top. */
function tapDrawing(): Drawing {
  return (pen) =>
    pen.at(
      0,
      0,
      () => {
        const pipe = new Path2D();
        pipe.moveTo(0.3, 0.05);
        pipe.lineTo(-0.1, 0.05);
        pipe.quadraticCurveTo(-0.3, 0.05, -0.3, -0.12);
        pipe.lineTo(-0.2, -0.12);
        pipe.quadraticCurveTo(-0.2, -0.05, -0.1, -0.05);
        pipe.lineTo(0.3, -0.05);
        pipe.closePath();
        pen.solid(pipe, '#d8b060');
        pen.solid(circle(0.05, 0.12, 0.06), '#c84c5a');
        pen.solid(circle(0.05, 0.12, 0.02), '#f3eee2', false);
      },
      0,
      1.7,
    );
}

/** A wrapped sweet: a round middle with twisted wrapper ends. */
function wrappedCandy(color: string): Drawing {
  return (pen) => {
    for (const side of [-1, 1]) {
      const end = new Path2D();
      end.moveTo(side * 0.08, 0);
      end.lineTo(side * 0.2, 0.08);
      end.lineTo(side * 0.17, 0);
      end.lineTo(side * 0.2, -0.08);
      end.closePath();
      pen.solid(end, color);
    }
    pen.solid(ellipse(0, 0, 0.1, 0.075), color);
    pen.solid(ellipse(-0.03, 0.025, 0.03, 0.015), '#ffffff', false);
  };
}

/** A lollipop: a swirly disc on a stick. */
function lollipop(color: string): Drawing {
  // Lying at a jaunty angle, like it's been dropped there.
  return (pen) => pen.at(0, 0.02, () => lollipopUpright(color)(pen), -0.6);
}

function lollipopUpright(color: string): Drawing {
  return (pen) => {
    const stick = new Path2D();
    stick.rect(-0.012, -0.22, 0.024, 0.16);
    pen.solid(stick, '#f6f2ea');
    pen.solid(circle(0, 0.04, 0.11), color);
    const swirl = new Path2D();
    for (let k = 0; k <= 30; k++) {
      const a = k * 0.5;
      const r = 0.008 + k * 0.0028;
      const x = Math.cos(a) * r;
      const y = 0.04 + Math.sin(a) * r;
      if (k === 0) swirl.moveTo(x, y);
      else swirl.lineTo(x, y);
    }
    pen.line(swirl, 1.6);
  };
}

/** A bonbon: a round chocolate with a drizzle on top. */
function bonbon(): Drawing {
  return (pen) => {
    pen.solid(ellipse(0, -0.02, 0.12, 0.1), '#8a5a3c');
    const drizzle = new Path2D();
    drizzle.moveTo(-0.08, 0.02);
    drizzle.quadraticCurveTo(-0.04, 0.07, 0, 0.02);
    drizzle.quadraticCurveTo(0.04, 0.07, 0.08, 0.02);
    pen.line(drizzle, 2);
    pen.solid(circle(0, 0.08, 0.025), '#e0606c');
  };
}

/** The sweets Green Energy turns out: sugar, but make it fun. */
const CANDIES: readonly Drawing[] = [
  wrappedCandy('#f28cb0'),
  lollipop('#f6b04a'),
  bonbon(),
  wrappedCandy('#8cc8f0'),
  lollipop('#b49cf0'),
];
