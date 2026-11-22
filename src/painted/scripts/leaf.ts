import { audio } from '../../audio/audio';
import {
  AIR_POCKET,
  DEWDROP,
  GREEN_ENERGY,
  LEAF_CLOCK,
  LEAF_LUMI,
  LOOKOUT,
  STARCH,
  STOMA,
  WAITING,
  XYLEM,
} from '../../art/scenes/leaf';
import {
  CHLO_LOOK,
  CHLORO_LOOK,
  EUGLENA_LOOK,
  GUARD_LOOK,
  HR_LOOK,
  LUMI_LOOK,
} from '../../render/blob/cell-look';
import { ellipse, type Drawing } from '../../render/blob/blob-decals';
import type { Actor } from '../actor';
import { idPhotoKind, setIdPhoto } from '../cast';
import { TIME_CLOCK_SIZE, timeClock } from '../props';
import type { SceneApi } from '../scene-api';
import type { Px } from '../walk';
import { hop } from './moves';

/**
 * Scene 5, "Inside the Leaf" (Act 2, Tuesday, from 11:00): Facilities' head office. Get
 * past the guard cells (security, and also the doors), help Chlo's Green Energy team hit
 * the quarterly sugar target (photosynthesis: light, water and CO₂; they have all the
 * light they could want), and Chlo moves in with you.
 * Five o'clock: Green Energy goes home (no light, no work), but a leaf never closes.
 * Punch in for the night shift. The doors (the guard cells) shut for the night, Lumi
 * does her rounds, and the night crew's job is the one plants really do at night: unpack
 * the day's sugar (stored as starch) and post it down the phloem to the rest of the plant.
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
  { id: 'starch', label: "Unpack the day's sugar" },
  { id: 'post', label: 'Post it down the phloem' },
] as const;

/** Hours each task takes: 11:00 in, five o'clock when the sugar's made; nine to five at night. */
const HOURS: Partial<Record<string, number>> = { co2: 2, water: 2, sugar: 2, starch: 4, post: 4 };

/** Where the day is up to: the day shift, five o'clock, the night shift, five AM, morning. */
type Phase = 'day' | 'five' | 'night' | 'dawn' | 'done';

interface LeafState {
  /** The guard cells have let him in. */
  open: boolean;
  /** Chlo has explained the sugar target. */
  briefed: boolean;
  delivered: Set<'co2' | 'water'>;
  /** Chlo's inside him now. */
  chlo: boolean;
  /** Sunrise: the elevator's open to him. */
  upstairs: boolean;
  phase: Phase;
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
    open: false,
    briefed: false,
    delivered: new Set(),
    chlo: false,
    upstairs: false,
    phase: 'day',
  };
  addGuards(api, state);
  addChlo(api, state);
  addTeam(api);
  addSupplies(api, state);
  addXylem(api, state);
  addLobby(api, state);
  addStarch(api);
  addLumi(api);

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
  api.checklist.show('Tuesday · the leaf', TASKS);
  if (skipTo >= 0) state.open = true;
  if (skipTo >= 0) api.checklist.tick('in');
  if (skipTo >= 1) {
    state.briefed = true;
    state.chlo = true;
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
    api.checklist.tick('starch');
    api.checklist.tick('post');
    api.checklist.show('Five AM', [{ id: 'out', label: 'Punch out' }]);
  }
  if (skipTo < 0) {
    await api.say([
      { who: 'narrator', text: 'The shuttle drops you at the underside of the leaf.' },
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
  await api.until(() => api.checklist.isDone('post') && !api.isBusy());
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
      { who: 'guards', text: '(from the door) Closing for the night! Stomata shut in the dark!' },
      { who: 'narrator', text: 'Somewhere in the dark, something starts to glow.' },
    ]);
  });
}

/**
 * The guard cells: the two kidney-shaped cells either side of the stoma, which is the
 * door. They're security, and also the door. They only open when they're swollen with
 * water ("turgid"; please don't say turgid).
 */
function addGuards(api: SceneApi, state: LeafState): void {
  const { player } = api;
  const left = api.addActor(GUARD_LOOK, [STOMA[0] + 70, STOMA[1] - 20], 61);
  const right = api.addActor(GUARD_LOOK, [STOMA[0] + 70, STOMA[1] + 40], 62);
  for (const g of [left, right]) {
    g.facing = -1;
    g.lookAt = () => [player.pos[0], player.pos[1] - 60];
    g.character.setMood('determined');
  }
  let stopped = false;

  /** They check his badge, then: too dry to open. Bring them water (the dewdrop). */
  let checked = false;
  const thirsty = async (): Promise<void> => {
    if (!checked) {
      checked = true;
      await api.say([
        { who: 'guards', text: 'Halt. Stoma Security. Badge?' },
        { who: 'narrator', text: 'You show them your FACILITIES badge.' },
        { who: 'guards', text: '(left) ...It is a Facilities badge.' },
        { who: 'guards', text: '(right) We are Facilities.' },
        { who: 'guards', text: '(left) We are also, technically, the door. Budget.' },
        { who: 'guards', text: '(right) Badge is fine. Problem is us. We are... dry.' },
        { who: 'guards', text: '(left) Guard cells only open when they are full of water.' },
        { who: 'guards', text: '(right) Swollen. Turgid.' },
        { who: 'guards', text: '(left) Do not say turgid.' },
        {
          who: 'guards',
          text: '(right) It is very sunny. We lost a lot of water. We went... limp.',
        },
        { who: 'guards', text: '(left) We are simply too flaccid to open. Do not say flaccid.' },
        {
          who: 'guards',
          text: '(both) Bring us a drink. There is a big dewdrop back in the lobby.',
        },
      ]);
      return;
    }
    await api.say([
      {
        who: 'guards',
        text: '(right) Still flaccid. The dewdrop, back in the lobby. Please. We are wilting.',
      },
    ]);
  };

  const letIn = async (): Promise<void> => {
    api.holding.drop();
    await api.say([{ who: 'narrator', text: 'You offer them the dew. They drink it in. Loudly.' }]);
    audio.play('slurp');
    // They swell up and swing apart, like doors.
    audio.play('boing', { pitch: 0.7 });
    left.size = 1.15;
    right.size = 1.15;
    await Promise.all([
      hop(api, left, [STOMA[0] + 60, STOMA[1] - 95], 0),
      hop(api, right, [STOMA[0] + 60, STOMA[1] + 95], 0),
    ]);
    state.open = true;
    api.checklist.tick('in');
    api.career.helped('guards');
    await api.say([
      { who: 'guards', text: '(left) Ohhh. TURGID.' },
      { who: 'guards', text: '(right) You said it.' },
      { who: 'guards', text: '(both) Welcome to the leaf. Mind the light.' },
      { who: 'guards', text: '(right) We shut at night. And when we are stressed.' },
      { who: 'guards', text: '(left) We are always a little stressed.' },
    ]);
  };

  const meet = (): Promise<void> => (api.holding.has('dew') ? letIn() : thirsty());

  // Walking up to the doors before they've let him in: they stop him, once, and check.
  api.onStep(() => {
    if (state.open || api.isBusy()) return;
    if (player.pos[0] < STOMA[0] - 160) stopped = false;
    if (stopped) return;
    if (player.pos[0] < STOMA[0] - 60) return;
    stopped = true;
    void api.cutscene(async () => {
      player.stop();
      player.pos = [STOMA[0] - 70, player.pos[1]];
      await meet();
    });
  });
  // Until they open, the doors hold him back.
  api.onStep(() => {
    if (state.open) return;
    if (player.pos[0] > STOMA[0] - 60) player.pos = [STOMA[0] - 60, player.pos[1]];
  });
  // Stomata shut at night (it saves water), and open again with the light.
  api.shift.onChange((shift) => {
    if (!state.open) return;
    const night = shift === 'night';
    left.size = night ? 1 : 1.15;
    right.size = night ? 1 : 1.15;
    for (const g of [left, right]) g.character.setMood(night ? 'sleepy' : 'determined');
    void hop(api, left, [STOMA[0] + (night ? 70 : 60), STOMA[1] + (night ? -20 : -95)], 0);
    void hop(api, right, [STOMA[0] + (night ? 70 : 60), STOMA[1] + (night ? 40 : 95)], 0);
  });
  // Shut, they keep him in: there's no going back out to the lobby until morning.
  api.onStep(() => {
    if (!state.open || api.shift.now !== 'night') return;
    if (player.pos[0] < STOMA[0] + 160) player.pos = [STOMA[0] + 160, player.pos[1]];
  });
  api.addHotspot({
    id: 'guards-night',
    cursor: 'talk',
    label: 'Guard cells (shut)',
    shift: 'night',
    at: [STOMA[0] + 70, STOMA[1] - 60],
    radius: [90, 130],
    standAt: [STOMA[0] + 180, STOMA[1]],
    use: () =>
      api.say([
        { who: 'guards', text: '(left) Closed. Night. Stomata shut in the dark.' },
        { who: 'guards', text: '(right) No light, no sugar, no point letting the water out.' },
        { who: 'guards', text: '(left) We open at sunrise. Not a minute before. Union rules.' },
      ]),
  });

  api.addHotspot({
    id: 'guards',
    cursor: 'talk',
    label: 'Guard cells',
    shift: 'day',
    at: [STOMA[0] + 70, STOMA[1] - 60],
    radius: [90, 130],
    standAt: [STOMA[0] - 80, STOMA[1]],
    use: async () => {
      if (!state.open) {
        stopped = true;
        await meet();
        return;
      }
      await api.say([
        { who: 'guards', text: '(left) Still open. Still turgid.' },
        { who: 'guards', text: '(right) You said it.' },
      ]);
    },
  });
}

/** Chlo, team lead of Green Energy: a chloroplast, very busy, very sunny. */
function addChlo(api: SceneApi, state: LeafState): void {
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
    api.holding.drop();
    state.delivered.add(what);
    await api.say([
      what === 'co2'
        ? { who: 'chlo', text: 'CO₂! Fresh from the lounge! Beautiful. Into the machine.' }
        : { who: 'chlo', text: 'Water! Straight up the xylem! Lovely. Into the machine.' },
    ]);
    api.checklist.tick(what);
    if (state.delivered.size === 2) await makeSugar();
  };

  const makeSugar = async (): Promise<void> => {
    await api.say([{ who: 'chlo', text: 'Light: obviously. Water: check. CO₂: check. Aaaand...' }]);
    audio.play('solve');
    await api.say([
      {
        who: 'narrator',
        text: 'The whole cubicle row hums. Something sweet drips down the phloem.',
      },
      { who: 'chlo', text: 'SUGAR! Quarterly target: HIT! You are a natural!' },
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
      if (api.holding.has('co2')) return deliver('co2');
      if (api.holding.has('water')) return deliver('water');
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
            text: 'CO₂: the air pocket, down in the lounge. Water: the blue tube by the elevator.',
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
              ? 'CO₂ from the air pocket, water from the blue xylem tube! Light we have. So much.'
              : missing[0] === 'co2'
                ? 'Just the CO₂ now! Air pocket, down in the lounge!'
                : 'Just the water now! The blue xylem tube, way over by the elevator!',
        },
      ]);
    },
  });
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
      use: () =>
        api.say(
          (api.shift.now === 'night' ? ['Zzz... photons... five more minutes...'] : lines).map(
            (text) => ({ who: 'narrator' as const, text: `"${text}"` }),
          ),
        ),
    });
  });
}

/** The two things Green Energy is short of: a bubble of CO₂, and a cup of xylem water. */
function addSupplies(api: SceneApi, state: LeafState): void {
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
    use: () =>
      take('co2', 'A bubble of CO₂', [
        'An air pocket between the spongy cells. It came in through the stoma.',
        'You scoop up a bubble of CO₂. It is very fizzy.',
        'Somewhere, a guard cell feels a draught.',
      ]),
  });
  api.addHotspot({
    id: 'xylem-tap',
    label: 'Water tap (xylem)',
    at: [XYLEM[0] - 60, XYLEM[1] - 170],
    radius: [60, 90],
    standAt: [XYLEM[0] - 60, XYLEM[1] + 40],
    use: () =>
      take('water', 'A cup of xylem water', [
        'The xylem: a tube of water running up the wall. It only goes up.',
        'You fill a little cup from the tap. The water tries to go up. You hold it down.',
      ]),
  });
}

/** The xylem elevator (up only) and the phloem chute beside it (down only, for sugar). */
function addXylem(api: SceneApi, state: LeafState): void {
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
      if (api.holding.has('starch')) {
        await api.say([
          {
            who: 'narrator',
            text: 'A sign on the chute: SUGAR ONLY. NO STARCH. NIGHT CREW, PLEASE.',
          },
          {
            who: 'narrator',
            text: 'You break the granule down, chain by chain, into little sugars.',
          },
          { who: 'mito', text: '(muffled) I will just take one. For respiration. Night snack.' },
        ]);
        api.holding.drop();
        audio.play('slurp', { pitch: 0.8 });
        await api.say([
          { who: 'narrator', text: '*fwoomp* Down the phloem, to the stem, the roots, the lot.' },
          {
            who: 'narrator',
            text: 'The plant grows overnight on sugar made in the day. Somebody posts it.',
          },
        ]);
        api.checklist.tick('post');
        return;
      }
      await api.say([
        { who: 'narrator', text: 'The phloem: sugar going down, to the rest of the plant.' },
        {
          who: 'narrator',
          text:
            api.shift.now === 'night' && !api.checklist.isDone('post')
              ? "It runs all night. Tonight's sugar isn't packed for it yet."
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
      if (!api.holding.empty) {
        await api.say([{ who: 'narrator', text: 'Your pseudopods are full.' }]);
        return;
      }
      api.holding.take('starch', 'A granule of starch');
      await api.say([
        { who: 'narrator', text: 'You lift out a starch granule. It has rings, like a tree.' },
        {
          who: 'narrator',
          text: "One ring per hour of sunlight. It's the whole of today, in a lump.",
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
 * Lumi, night security, on her rounds: a dinoflagellate, so in a leaf at night she's the
 * only light there is. She was in the vent office on Monday; night security goes
 * wherever the night is.
 */
function addLumi(api: SceneApi): void {
  const lumi = api.addActor(LUMI_LOOK, LEAF_LUMI, 67);
  lumi.shift = 'night';
  lumi.facing = -1;
  lumi.lookAt = () => [api.player.pos[0], api.player.pos[1] - 60];
  let talks = 0;
  api.addHotspot({
    id: 'lumi',
    cursor: 'talk',
    label: 'Night security',
    shift: 'night',
    at: () => [lumi.pos[0], lumi.pos[1] - 60],
    radius: [70, 80],
    standAt: [LEAF_LUMI[0] + 140, LEAF_LUMI[1]],
    use: () => {
      talks++;
      if (talks === 1) {
        return api.say([
          { who: 'lumi', text: 'Halt! Night security. ...Oh. Blink photo. From the vent office.' },
          { who: 'lumi', text: 'They moved me. Night security goes wherever the night is.' },
          { who: 'lumi', text: "In a leaf, at night, I'm the only light. Green Energy hates me." },
          { who: 'lumi', text: 'They keep trying to photosynthesise off me in their sleep.' },
        ]);
      }
      return api.say([
        { who: 'lumi', text: 'Night shift tip: nothing ever happens. That is still the tip.' },
        { who: 'lumi', text: 'Except the sugar. The sugar happens. Go and post it.' },
      ]);
    },
  });
}

/**
 * The lobby, out on the leaf's underside before the stoma: leaf hairs, a giant dewdrop,
 * the shuttle drop-off, a lookout over the edge (the tide pool, far below), and Euglena,
 * waiting for an interview: half plant, half animal, and so in no department at all.
 */
function addLobby(api: SceneApi, state: LeafState): void {
  const { player } = api;
  const euglena = api.addActor(EUGLENA_LOOK, WAITING, 66);
  euglena.facing = -1;
  euglena.lookAt = () => [player.pos[0], player.pos[1] - 60];
  euglena.character.setMood('sad');
  let talks = 0;
  api.addHotspot({
    id: 'euglena',
    cursor: 'talk',
    label: 'Euglena',
    at: () => [euglena.pos[0], euglena.pos[1] - 60],
    radius: [60, 80],
    standAt: [WAITING[0] - 40, WAITING[1] + 130],
    use: async () => {
      talks++;
      if (state.chlo) {
        api.career.helped('euglena');
        euglena.character.setMood('happy');
        euglena.restMood = 'happy';
        await api.say([
          { who: 'euglena', text: 'Wait. You have a mitochondrion AND a chloroplast now?' },
          {
            who: 'euglena',
            text: 'You make your own sugar AND you eat things? So you are both too!',
          },
          { who: 'you', text: '!', mood: 'happy' },
          { who: 'euglena', text: 'And they let you in. ...Maybe there is a department for us.' },
          {
            who: 'euglena',
            text: 'Thank you. I am going to go and swim at something. With purpose.',
          },
        ]);
        return;
      }
      await api.say(
        talks === 1
          ? [
              { who: 'euglena', text: 'Oh! Are you here for the interview too?' },
              {
                who: 'euglena',
                text: "I've been waiting since the last ice age. Which one, I forget.",
              },
              {
                who: 'euglena',
                text: "I'm Euglena. I photosynthesise. But I also swim, and eat things.",
              },
              {
                who: 'euglena',
                text: 'So: plant, or animal? HR cannot decide which department I am in.',
              },
              { who: 'euglena', text: 'They gave me both forms. Both forms say "pick one".' },
            ]
          : [
              {
                who: 'euglena',
                text: 'Still waiting. Between departments. It is a very long hallway.',
              },
            ],
      );
    },
  });
  api.addHotspot({
    id: 'dewdrop',
    label: 'Dewdrop',
    at: [DEWDROP[0], DEWDROP[1] - 40],
    radius: [110, 120],
    standAt: [DEWDROP[0] + 20, DEWDROP[1] + 180],
    use: async () => {
      if (state.open || api.holding.has('dew')) {
        await api.say([
          { who: 'narrator', text: 'A giant drop of dew, clinging to the underside of the leaf.' },
          { who: 'narrator', text: 'You can see yourself in it. Upside down. Still mid-blink.' },
        ]);
        return;
      }
      if (!api.holding.empty) {
        await api.say([{ who: 'narrator', text: 'Your pseudopods are full.' }]);
        return;
      }
      api.holding.take('dew', 'A drop of dew');
      audio.play('drip');
      await api.say([
        { who: 'narrator', text: 'A giant drop of dew, clinging to the underside of the leaf.' },
        { who: 'narrator', text: 'You pinch off a little blob of it. It wobbles. So do you.' },
      ]);
    },
  });
  api.addHotspot({
    id: 'trichome',
    label: 'Leaf hair',
    at: [340, 400],
    radius: [50, 180],
    standAt: [340, 790],
    use: () =>
      api.say([
        {
          who: 'narrator',
          text: 'A trichome. A leaf hair. The underside of the leaf is very fuzzy.',
        },
        {
          who: 'narrator',
          text: 'Nobody talks about it. Facilities would like to keep it that way.',
        },
      ]),
  });
  api.addHotspot({
    id: 'drop-off',
    label: 'Drop-off',
    at: [260, 440],
    radius: [100, 50],
    standAt: [260, 800],
    use: () =>
      api.say([
        { who: 'narrator', text: 'DROP-OFF. Leaf (underside).' },
        {
          who: 'narrator',
          text: 'The shuttle has already drifted off. It goes where the wind goes.',
        },
      ]),
  });
  let looked = false;
  api.addHotspot({
    id: 'lookout',
    label: 'Edge of the leaf',
    at: [LOOKOUT[0], LOOKOUT[1] + 50],
    radius: [180, 70],
    standAt: [LOOKOUT[0] + 40, LOOKOUT[1] - 30],
    use: async () => {
      await api.say([
        {
          who: 'narrator',
          text: 'The edge of the leaf. Way, way down through the water: the tide pool.',
        },
        {
          who: 'narrator',
          text: "Barb's desk is a pink speck. Gary is a beige speck, still lounging.",
        },
        ...(looked
          ? []
          : [
              {
                who: 'narrator' as const,
                text: 'Further down, somewhere in the dark, the vent you were born at.',
              },
              { who: 'you' as const, text: '...', mood: 'happy' as const },
              {
                who: 'narrator' as const,
                text: 'You have come a long way. About three billion years.',
              },
            ]),
      ]);
      looked = true;
    },
  });
}
