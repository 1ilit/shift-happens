import { audio } from '../../audio/audio';
import { DEWDROP, LOBBY_STOMA, LOOKOUT, WAITING } from '../../art/scenes/leaf';
import { EUGLENA_LOOK, GUARD_LOOK } from '../../render/blob/cell-look';
import { idPhotoKind, setIdPhoto } from '../cast';
import type { SceneApi } from '../scene-api';
import { hop } from './moves';

/**
 * Scene 5, the leaf's lobby (Act 2, Tuesday, 11:00): off the shuttle onto the leaf's
 * underside, out in the water. Leaf hairs, a giant dewdrop, a lookout over the edge (the
 * tide pool, far below), and at the far end, across the path, the two guard cells of the
 * stoma: security, and also the door. They're too dry to open; bring them dew, they swell
 * up and swing apart, and the way into the leaf is open.
 */

const ENERGISED_SPEED = 1.15;

const TASKS = [
  { id: 'in', label: 'Get past security' },
  { id: 'co2', label: 'Bring CO₂ to Green Energy' },
  { id: 'water', label: 'Bring water to Green Energy' },
  { id: 'sugar', label: 'Hit the sugar target' },
] as const;

export async function leafLobbyScript(api: SceneApi): Promise<void> {
  const { player } = api;
  if (!idPhotoKind()) setIdPhoto(true);
  player.speed = ENERGISED_SPEED;
  player.restMood = 'neutral';
  // Straight here (for testing), the clock still says eleven.
  if (!api.shift.clockedIn) api.shift.clockIn();
  if (api.shift.hour < 11) api.shift.advance(11 - api.shift.hour);

  let open = false;
  addGuards(
    api,
    () => open,
    () => (open = true),
  );
  addLobby(api, () => open);
  addEuglena(api);
  api.guardExit(
    () => open,
    () => api.say([{ who: 'guards', text: '(both) Halt. Stoma Security. Nobody gets in dry.' }]),
  );

  await api.arrived;
  api.checklist.show('Tuesday · the leaf', TASKS);
  await api.say([
    { who: 'narrator', text: 'The shuttle drops you at the underside of the leaf.' },
    { who: 'narrator', text: 'It is fuzzy down here. And very, very bright.' },
    { who: 'mito', text: '(muffled) I hate it already.' },
  ]);
}

/**
 * The guard cells: the two kidney-shaped cells of the stoma, standing across the path
 * at the lobby's far end. They're security, and also the door. They only open when
 * they're swollen with water ("turgid"; please don't say turgid).
 */
function addGuards(api: SceneApi, open: () => boolean, onOpen: () => void): void {
  const { player } = api;
  const [sx, sy] = LOBBY_STOMA;
  const left = api.addActor(GUARD_LOOK, [sx, sy - 20], 61);
  const right = api.addActor(GUARD_LOOK, [sx, sy + 40], 62);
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
          text: '(both) Bring us a drink. There is a big dewdrop back there.',
        },
      ]);
      return;
    }
    await api.say([
      {
        who: 'guards',
        text: '(right) Still flaccid. The dewdrop, back there. Please. We are wilting.',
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
      hop(api, left, [sx - 10, sy - 95], 0),
      hop(api, right, [sx - 10, sy + 95], 0),
    ]);
    onOpen();
    api.checklist.tick('in');
    api.career.helped('guards');
    await api.say([
      { who: 'guards', text: '(left) Ohhh. TURGID.' },
      { who: 'guards', text: '(right) You said it.' },
      { who: 'guards', text: '(both) Welcome to the leaf. Mind the light. In you go.' },
      { who: 'guards', text: '(right) We shut at night. And when we are stressed.' },
      { who: 'guards', text: '(left) We are always a little stressed.' },
    ]);
  };

  const meet = (): Promise<void> => (api.holding.has('dew') ? letIn() : thirsty());

  // Walking up to them before they've let him in: they stop him, once, and check.
  api.onStep(() => {
    if (open() || api.isBusy()) return;
    if (player.pos[0] < sx - 160) stopped = false;
    if (stopped) return;
    if (player.pos[0] < sx - 60) return;
    stopped = true;
    void api.cutscene(async () => {
      player.stop();
      player.pos = [sx - 70, player.pos[1]];
      await meet();
    });
  });
  // Until they open, they hold him back.
  api.onStep(() => {
    if (open()) return;
    if (player.pos[0] > sx - 60) player.pos = [sx - 60, player.pos[1]];
  });

  api.addHotspot({
    id: 'guards',
    cursor: 'talk',
    label: 'Guard cells',
    at: [sx, sy - 60],
    radius: [90, 150],
    standAt: [sx - 90, sy],
    use: async () => {
      if (!open()) {
        stopped = true;
        await meet();
        return;
      }
      await api.say([
        { who: 'guards', text: '(left) Still open. Still turgid.' },
        { who: 'guards', text: '(right) In you go. The leaf is that way.' },
      ]);
    },
  });
}

/** The lobby: the dewdrop, leaf hairs, the shuttle drop-off, and a lookout over the edge. */
function addLobby(api: SceneApi, open: () => boolean): void {
  api.addHotspot({
    id: 'dewdrop',
    label: 'Dewdrop',
    at: [DEWDROP[0], DEWDROP[1] - 40],
    radius: [110, 120],
    standAt: [DEWDROP[0] + 20, DEWDROP[1] + 180],
    use: async () => {
      if (open() || api.holding.has('dew')) {
        await api.say([
          { who: 'narrator', text: 'A giant drop of dew, clinging to the underside of the leaf.' },
          {
            who: 'narrator',
            text:
              idPhotoKind() === 'good'
                ? 'You can see yourself in it. Upside down. Still looking employable.'
                : idPhotoKind() === 'soup'
                  ? 'You can see yourself in it. Upside down. Rippling. Like your ID photo.'
                  : 'You can see yourself in it. Upside down. Still mid-blink.',
          },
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

/**
 * Euglena, waiting for an interview: she photosynthesises, but she also swims and eats
 * things, so HR can't decide if she's a plant or an animal, and she's in no department
 * at all. Tell her she can be both.
 */
function addEuglena(api: SceneApi): void {
  const { player } = api;
  const euglena = api.addActor(EUGLENA_LOOK, WAITING, 66);
  euglena.facing = -1;
  euglena.lookAt = () => [player.pos[0], player.pos[1] - 60];
  euglena.character.setMood('sad');
  let talks = 0;
  let cheered = false;
  api.addHotspot({
    id: 'euglena',
    cursor: 'talk',
    label: 'Euglena',
    at: () => [euglena.pos[0], euglena.pos[1] - 60],
    radius: [60, 80],
    standAt: [WAITING[0] - 40, WAITING[1] + 130],
    use: async () => {
      talks++;
      if (cheered) {
        await api.say([
          { who: 'euglena', text: 'Both. I am both. I am telling everyone.' },
          { who: 'euglena', text: 'The dewdrop knows. The leaf hairs know.' },
        ]);
        return;
      }
      if (talks === 1)
        await api.say([
          { who: 'euglena', text: 'Oh! Are you here for the interview too?' },
          {
            who: 'euglena',
            text: "I've been waiting since the last ice age. Which one, I forget.",
          },
          {
            who: 'euglena',
            text: "I'm Euglena. I photosynthesise. But I also swim, and eat things.",
          },
          { who: 'euglena', text: 'They gave me both forms. Both forms say "pick one".' },
        ]);
      const pick = await api.choose(
        { who: 'euglena', text: 'So be honest with me. Plant, or animal?' },
        ['Plant', 'Animal', 'Why not both?'],
      );
      if (pick === 0) {
        await api.say([
          { who: 'euglena', text: 'Plant. Right. So I just... sit here. In the sun.' },
          { who: 'euglena', text: 'I have a flagellum. It feels like a waste.' },
        ]);
        return;
      }
      if (pick === 1) {
        await api.say([
          { who: 'euglena', text: 'Animal. Okay. So I give up the photosynthesis.' },
          { who: 'euglena', text: 'But I am SO good at it. Look at me. I am green.' },
        ]);
        return;
      }
      cheered = true;
      api.career.helped('euglena');
      euglena.character.setMood('happy');
      euglena.restMood = 'happy';
      await api.say([
        { who: 'euglena', text: '...Both?' },
        { who: 'you', text: '!', mood: 'happy' },
        { who: 'mito', text: '(muffled) For the record, he already has one of me in there.' },
        { who: 'euglena', text: 'You can be BOTH. Nobody told me you could be both.' },
        { who: 'euglena', text: 'I am going to go and swim at something. With purpose.' },
      ]);
    },
  });
}
