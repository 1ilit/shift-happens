import { audio } from '../../audio/audio';
import {
  AIR_POCKET,
  DEWDROP,
  GREEN_ENERGY,
  LOOKOUT,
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
} from '../../render/blob/cell-look';
import type { Actor } from '../actor';
import { idPhotoKind, setIdPhoto } from '../cast';
import type { SceneApi } from '../scene-api';
import type { Px } from '../walk';
import { hop } from './moves';

/**
 * Scene 5, "Inside the Leaf" (Act 2, Tuesday, from 11:00): Facilities' head office. Get
 * past the guard cells (security, and also the doors), help Chlo's Green Energy team hit
 * the quarterly sugar target (photosynthesis: light, water and CO₂; they have all the
 * light they could want), and Chlo moves in with you. At five, someone upstairs wants a
 * word: up the xylem to the glass ceiling (the canopy side area).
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

/** Hours each task takes: 11:00 in, five o'clock when the sugar's made. */
const HOURS: Partial<Record<string, number>> = { co2: 2, water: 2, sugar: 2 };

interface LeafState {
  /** The guard cells have let him in. */
  open: boolean;
  /** Chlo has explained the sugar target. */
  briefed: boolean;
  delivered: Set<'co2' | 'water'>;
  /** Chlo's inside him now. */
  chlo: boolean;
  /** Five o'clock: the elevator's open to him. */
  upstairs: boolean;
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
  };
  addGuards(api, state);
  addChlo(api, state);
  addTeam(api);
  addSupplies(api, state);
  addXylem(api, state);
  addLobby(api, state);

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

  // Development: skipping ahead (?at=inside|five).
  const skipTo = ['inside', 'five'].indexOf(api.checkpoint ?? '');
  await api.arrived;
  api.checklist.show('Tuesday · the leaf', TASKS);
  if (skipTo >= 0) state.open = true;
  if (skipTo >= 0) api.checklist.tick('in');
  if (skipTo >= 1) {
    state.briefed = true;
    state.chlo = true;
    for (const id of ['co2', 'water', 'sugar']) api.checklist.tick(id);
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

  // Five o'clock: the sugar's made, and someone upstairs would like a word.
  await api.until(() => api.checklist.isDone('sugar') && !api.isBusy());
  await api.cutscene(async () => {
    player.stop();
    audio.play('bell');
    await api.say([{ who: 'narrator', text: "*DING DING* Five o'clock." }]);
    hr.pos = [player.pos[0] + 220, player.pos[1]];
    await hr.pop(true);
    await api.say([
      { who: 'hr', text: 'What a Tuesday! Two departments in one Associate!' },
      { who: 'hr', text: 'Someone upstairs would like to see you. All the way upstairs.' },
      { who: 'hr', text: 'Take the elevator. The xylem. It only goes up. Like you, sweetie!' },
    ]);
    state.upstairs = true;
    api.checklist.show("Five o'clock", [{ id: 'up', label: 'Ride the xylem up' }]);
    await hr.pop(false);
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

  api.addHotspot({
    id: 'guards',
    cursor: 'talk',
    label: 'Guard cells',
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
    member.character.setMood(i ? 'sad' : 'happy');
    api.addHotspot({
      id: `team-${i}`,
      cursor: 'talk',
      label: 'Green Energy',
      at: [at[0], at[1] - 40],
      radius: [60, 50],
      standAt: [at[0], at[1] + 80],
      use: () => api.say(lines.map((text) => ({ who: 'narrator' as const, text: `"${text}"` }))),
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
    use: () =>
      api.say([
        { who: 'narrator', text: 'The phloem: sugar going down, to the rest of the plant.' },
        { who: 'narrator', text: 'Xylem up, phloem down. Never mix them up. Someone did once.' },
      ]),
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
