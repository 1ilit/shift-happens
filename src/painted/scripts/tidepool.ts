import { audio } from '../../audio/audio';
import {
  ANEMONE_SIZE,
  ANEMONES,
  anemoneDrawing,
  RECEPTION,
  SHALLOWS,
  SHUTTLE_SIGN,
  SHUTTLE_STOP,
  SUN,
  SUN_ROCK,
  TIDEPOOL_CLOCK,
  TIDEPOOL_SIZE,
} from '../../art/scenes/tidepool';
import {
  BARB_LOOK,
  GARY_HAT_LOOK,
  GARY_SUN_LOOK,
  HR_LOOK,
  VELELLA_LOOK,
} from '../../render/blob/cell-look';
import { idPhotoKind, setIdPhoto } from '../cast';
import { TIME_CLOCK_SIZE, timeClock } from '../props';
import { badgeCloseUp, parasolCloseUp, shuttleHopCloseUp } from '../minigames/tidepool';
import type { SceneApi } from '../scene-api';
import { clockInGate } from './punch';
import { dayCard } from '../shift';
import type { Px } from '../walk';
import { hop } from './moves';
import { addTidepoolExtras } from './tidepool-extras';

/**
 * Scene 4, "Tide Pool Lobby" (Act 2, Tuesday): transferred up to Facilities, into a sunny
 * tide pool. The sun is right up there, a huge blur through the water ("not for
 * Associates"). The company's building, a floating leaf, rides the surface; the leaf
 * shuttle runs at eleven.
 *
 * - Clock in at the time clock (9:00).
 * - Get a badge from Barb at reception, who needs the visitor log signed. Gary has it:
 *   he's wearing it as a sun hat, and swaps it for some shade (a sea-lettuce parasol from
 *   the shallows). Each hand-off takes an hour.
 * - At eleven the leaf shuttle pulls in; hop on and ride up to the leaf.
 */

const ENERGISED_SPEED = 1.15;
/** Where HR pops up to say hello. */
const HR_SPOT: Px = [520, 820];
/** Barb sits on top of her desk rock. */
const DESK_TOP = 84;
/** Gary lounges on his sunny rock. */
const ROCK_TOP = 34;

const CHECKLIST = [
  { id: 'badge', label: 'Get a Facilities badge' },
  { id: 'shuttle', label: 'Catch the leaf shuttle (11:00)' },
] as const;

/** How many hours each hand-off takes. */
const HOURS: Partial<Record<string, number>> = { badge: 1 };

export async function tidepoolScript(api: SceneApi): Promise<void> {
  const { player } = api;
  if (!idPhotoKind()) setIdPhoto(true);
  // Mito's inside him now: no more Monday droop.
  player.speed = ENERGISED_SPEED;
  player.restMood = 'neutral';

  const hr = api.addActor(HR_LOOK, HR_SPOT, 7);
  hr.hide();
  hr.facing = -1;
  hr.lookAt = () => [player.pos[0], player.pos[1] - 60];

  /** Where the morning's errand chain is: log missing → shade wanted → log in hand → signed. */
  const errand: Errand = { stage: 'start' };
  let clocked = false;
  let shuttleHere = false;
  let boarded = false;

  for (const [i, at] of ANEMONES.entries()) addAnemone(api, at, i);
  addTidepoolExtras(api);
  addTimeClock(
    api,
    () => {
      clocked = true;
    },
    () => clocked,
  );
  addBarb(api, errand, () => clocked);
  addGary(api, errand);
  addSeaLettuce(api, errand);
  const shuttle = addShuttle(
    api,
    () => shuttleHere,
    () => {
      boarded = true;
    },
  );
  api.addHotspot({
    id: 'sun',
    label: 'The sun',
    at: [SUN[0], 140],
    radius: [380, 150],
    standAt: [SUN[0], 800],
    use: () =>
      api.say([
        { who: 'narrator', text: 'Up there, through the water: a great soft blur of gold.' },
        { who: 'narrator', text: 'It is so much bigger than it looked from the vent.' },
        { who: 'you', text: '...', mood: 'happy' },
        { who: 'mito', text: '(muffled) Stop staring. You will get us both promoted.' },
      ]),
  });

  api.onDispose(
    api.checklist.onTick((id) => {
      const hours = HOURS[id];
      if (hours) api.shift.advance(hours);
    }),
  );

  api.guardExit(
    () => boarded,
    async () => {
      await api.say([
        {
          who: 'narrator',
          text: shuttleHere
            ? 'The shuttle is right here. Hop on!'
            : 'The path ends at the shuttle stop. The leaf is up there, out of reach.',
        },
      ]);
    },
  );

  // Development: skipping ahead (?at=clocked|shuttle).
  const skipTo = ['clocked', 'shuttle'].indexOf(api.checkpoint ?? '');

  await api.arrived;
  if (skipTo >= 0) {
    api.checklist.show('Tuesday', CHECKLIST);
    api.shift.clockIn();
    clocked = true;
  }
  if (skipTo >= 1) {
    errand.stage = 'signed';
    // Gary's hour of shade, then the badge's: eleven o'clock.
    api.shift.advance(1);
    api.checklist.tick('badge');
  }
  if (skipTo < 0) await api.card(...dayCard(1, 'Act 2 · Facilities'));
  if (skipTo < 0)
    await api.cutscene(async () => {
      await hr.pop(true);
      await api.say([
        { who: 'hr', text: 'Good morning, Associate! Fresh promotion, fresh transfer!' },
        { who: 'hr', text: 'Big night? You punched out and three billion years went by.' },
        { who: 'hr', text: 'Happens to everyone. Still Day 1 in my book!' },
        { who: 'hr', text: 'Welcome to Facilities! We look after the building.' },
        { who: 'hr', text: 'The building is a leaf. It floats up there. On the surface.' },
      ]);
      const look = player.lookAt;
      player.lookAt = () => [SUN[0], 0];
      await api.wait(0.6);
      await api.say([
        { who: 'narrator', text: 'Up above, through the water, a huge soft blur of gold.' },
        { who: 'narrator', text: 'The light from the vent. It was this. It was always this.' },
        { who: 'you', text: '!!', mood: 'surprised' },
        { who: 'hr', text: "Don't stare, sweetie. The sun is not for Associates." },
        {
          who: 'hr',
          text: 'The leaf runs on it, though! Facilities keeps the lights on. Literally.',
        },
      ]);
      player.lookAt = look;
      await api.say([
        { who: 'hr', text: 'Clock in on your way, get your badge from Barb, catch the shuttle.' },
        { who: 'hr', text: 'It comes at eleven. It is a jellyfish. Do not ask.' },
        { who: 'mito', text: '(muffled) It is very bright here. I hate it.' },
      ]);
      api.checklist.show('Tuesday', CHECKLIST);
      await hr.pop(false);
    });

  // Eleven o'clock: the badge is done, and the shuttle drifts in.
  await api.until(() => api.checklist.isDone('badge') && !api.isBusy());
  await api.cutscene(async () => {
    audio.play('bell');
    await api.say([{ who: 'narrator', text: "*toot toot* Eleven o'clock." }]);
    shuttle.arrive();
    await api.wait(2.4);
    shuttleHere = true;
    await api.say([{ who: 'shuttle', text: 'LEAF SHUTTLE. Now boarding. Mind the tentacles.' }]);
  });

  await api.until(() => boarded);
  await api.cutscene(async () => {
    api.checklist.tick('shuttle');
    // Up onto the top of its bell (it hovers, so that's a fair way up).
    await hop(api, player, [SHUTTLE_STOP[0] + 60, SHUTTLE_STOP[1] + 2], HOVER + RIDE);
    await api.say([
      { who: 'shuttle', text: 'Next stop: the leaf. All the way up. Hold on to something.' },
      { who: 'you', text: '...', mood: 'determined' },
      { who: 'narrator', text: 'You have nothing to hold on to. You hold on anyway.' },
    ]);
    // Up and away, toward the light.
    await Promise.all([shuttle.depart(), riseWith(api)]);
    void player.walkTo([TIDEPOOL_SIZE.width + 200, player.pos[1]], false);
  });
}

/**
 * A sea anemone: sways about, and shuts tight when poked (or when someone walks right
 * up to it), then slowly opens again.
 */
function addAnemone(api: SceneApi, at: Px, index: number): void {
  const puppet = api.addPuppet([anemoneDrawing(true), anemoneDrawing(false)], at, ANEMONE_SIZE);
  let t = index * 1.7;
  /** Seconds until it dares open again (0: open). */
  let shut = 0;
  /** Time since it last changed, for the squash. */
  let since = 1;
  const close = (): void => {
    if (shut <= 0) {
      audio.play('squelch', { pitch: 0.9 + Math.random() * 0.3 });
      since = 0;
    }
    shut = 2.2 + Math.random() * 1.2;
  };
  api.onStep((dt) => {
    t += dt;
    since += dt;
    const [px, py] = api.player.pos;
    if (Math.hypot(px - at[0], (py - at[1]) * 1.6) < 95 && api.player.moving) close();
    if (shut > 0) {
      shut -= dt;
      if (shut <= 0) since = 0;
    }
    const open = shut <= 0;
    puppet.show(open ? 0 : 1);
    // A boing as it changes, then a gentle sway while it's open.
    const boing = Math.exp(-since * 6) * Math.sin(since * 22) * 0.18;
    puppet.scale(1 - boing * 0.6, 1 + boing);
    puppet.tilt(open ? Math.sin(t * 1.3) * 0.06 + Math.sin(t * 0.7) * 0.03 : 0);
  });
  api.addPoke({
    at: [at[0], at[1] - ANEMONE_SIZE[1] / 2],
    radius: [ANEMONE_SIZE[0] / 2, ANEMONE_SIZE[1] / 2],
    poke: close,
  });
}

/**
 * The time clock, standing by the path like a turnstile: walking past it punches him in
 * for Tuesday. Clicking it afterwards is just for a look.
 */
function addTimeClock(api: SceneApi, onPunched: () => void, punched: () => boolean): void {
  api.addProp(timeClock(), TIDEPOOL_CLOCK, TIME_CLOCK_SIZE);
  clockInGate(api, TIDEPOOL_CLOCK[0], punched, async () => {
    audio.play('punch');
    await api.say([
      { who: 'narrator', text: 'The time clock grabs your card as you squeeze past. *ka-CHUNK*' },
      { who: 'narrator', text: 'There is a little barnacle living in the card slot. It waves.' },
    ]);
    api.shift.clockIn();
    onPunched();
  });
  api.addHotspot({
    id: 'time-clock',
    label: 'Time clock',
    at: [TIDEPOOL_CLOCK[0], TIDEPOOL_CLOCK[1] - 100],
    radius: [70, 110],
    standAt: [TIDEPOOL_CLOCK[0] + 20, TIDEPOOL_CLOCK[1] + 130],
    use: () =>
      api.say([
        {
          who: 'narrator',
          text: punched()
            ? 'You are on the clock. Tuesday is happening. The barnacle is eating your card.'
            : 'The time clock. A little barnacle lives in the card slot. It is feeding.',
        },
      ]),
  });
}

interface Errand {
  stage: 'start' | 'find-log' | 'want-shade' | 'have-frond' | 'have-log' | 'signed';
}

/**
 * Barb, reception: a barnacle, glued head-first to her desk since she was a larva. She
 * eats with her legs. She'll do your badge once the visitor log's signed (Gary has it).
 */
function addBarb(api: SceneApi, errand: Errand, clocked: () => boolean): void {
  // Feet just in front of the desk's base (so she's drawn over it), lifted onto its top.
  const barb = api.addActor(BARB_LOOK, [RECEPTION[0], RECEPTION[1] + 14], 51);
  barb.lift = DESK_TOP;
  barb.lookAt = () => [api.player.pos[0], api.player.pos[1] - 60];
  let talks = 0;
  // Kicking a bit of breakfast into her mouth, every so often.
  let t = 0;
  api.onStep((dt) => {
    t += dt;
    if (t > 3.1) {
      t = 0;
      barb.character.boing(0.35);
    }
  });
  api.addHotspot({
    id: 'barb',
    cursor: 'talk',
    label: 'Barb (Reception)',
    at: () => [barb.pos[0], barb.pos[1] - DESK_TOP - 50],
    radius: [80, 70],
    standAt: [RECEPTION[0], RECEPTION[1] + 125],
    use: async () => {
      talks++;
      if (!clocked()) {
        await api.say([
          { who: 'barb', text: 'Morning, hon. Clock in first. Time clock, back by the entrance.' },
          { who: 'barb', text: "I'd point, but I'm a barnacle. I'd have to point with my legs." },
        ]);
        return;
      }
      if (errand.stage === 'have-log') {
        const name = await api.write({
          title: 'Visitor log',
          hint: 'Sign in. Name, please. (It is a little sunburnt.)',
          placeholder: 'Your name...',
          maxLength: 24,
        });
        const trimmed = name?.trim();
        const signed = trimmed === undefined || trimmed === '' ? 'a blob' : trimmed;
        api.holding.drop();
        errand.stage = 'signed';
        await api.say([
          { who: 'barb', text: `"${signed}." Cute.` },
          {
            who: 'narrator',
            text: 'Barb kicks the log, a stamp, and a blank badge. With her legs.',
          },
          {
            who: 'barb',
            text: 'Here is your badge, hon. Facilities. Do not lose it. You have no pockets.',
          },
        ]);
        audio.play('punch', { pitch: 1.3 });
        await api.closeUp(badgeCloseUp(api, signed));
        await api.say([{ who: 'narrator', text: 'It sticks right on. You are Facilities now.' }]);
        api.checklist.tick('badge');
        return;
      }
      if (errand.stage === 'signed') {
        await api.say([
          { who: 'barb', text: 'Shuttle stop is at the end of the path, hon. Mind the sunbeam.' },
        ]);
        return;
      }
      if (errand.stage === 'start') {
        errand.stage = 'find-log';
        await api.say([
          { who: 'barb', text: "Welcome to Facilities, hon. I'm Barb. Reception." },
          {
            who: 'barb',
            text: "I'd get up, but I'm a barnacle. I glued my head to this desk as a larva.",
          },
          { who: 'barb', text: 'Best decision I ever made. Great benefits. No commute.' },
          { who: 'barb', text: 'I eat with my legs, by the way. Do not make it weird.' },
          { who: 'barb', text: 'Badge? Sure. Sign the visitor log first.' },
          { who: 'barb', text: '...It drifted off. Last I saw, Gary was wearing it. As a hat.' },
        ]);
        return;
      }
      await api.say([
        talks % 2
          ? { who: 'barb', text: 'Log first, hon. Gary has it. On his head. By the sunny rock.' }
          : { who: 'barb', text: 'Legs. I have them. Do not suggest them. I have heard.' },
      ]);
    },
  });
}

/**
 * Gary, on his break (since the last Snowball Earth), sunbathing in sunglasses, wearing the visitor
 * log as a hat. He'll swap it for some shade.
 */
function addGary(api: SceneApi, errand: Errand): void {
  const spot: Px = [SUN_ROCK[0] - 10, SUN_ROCK[1] + 4];
  const hatted = api.addActor(GARY_HAT_LOOK, spot, 52);
  const shaded = api.addActor(GARY_SUN_LOOK, spot, 53);
  for (const g of [hatted, shaded]) {
    g.lift = ROCK_TOP;
    g.restMood = 'happy';
    g.character.setMood('happy');
  }
  shaded.hide();
  api.addHotspot({
    id: 'gary',
    cursor: 'talk',
    label: 'Gary',
    at: [spot[0], spot[1] - ROCK_TOP - 40],
    radius: [90, 60],
    standAt: [SUN_ROCK[0], SUN_ROCK[1] + 130],
    use: async () => {
      if (errand.stage === 'have-frond') {
        await api.say([
          { who: 'gary', text: 'Ooh, leafy. Hold it over me. I wriggle. Fair warning.' },
        ]);
        const shade = parasolCloseUp();
        await api.closeUp(shade.spec);
        if (!shade.done()) {
          await api.say([{ who: 'gary', text: 'Still toasty. Come back with that parasol.' }]);
          return;
        }
        api.holding.drop();
        errand.stage = 'have-log';
        await hatted.pop(false);
        await shaded.pop(true);
        api.holding.take('log', 'The visitor log (a little sunburnt)');
        api.career.helped('gary-shade');
        await api.say([
          { who: 'gary', text: 'Ahh. Shade. You get it.' },
          { who: 'gary', text: "Here. The hat's yours. ...It was a log. I knew that." },
        ]);
        // An hour of lounging, negotiating and parasol-propping.
        api.shift.advance(1);
        return;
      }
      if (errand.stage === 'want-shade' || errand.stage === 'find-log') {
        errand.stage = 'want-shade';
        await api.say([
          { who: 'gary', text: 'Oh. You. Still climbing?' },
          {
            who: 'gary',
            text: "I'm on my break. Since the last Snowball Earth. Still warming up.",
          },
          { who: 'gary', text: "The hat? Found it. Tardigrades don't burn. I just like hats." },
          { who: 'gary', text: "Tell you what. Get me some shade, and it's yours." },
          { who: 'gary', text: 'Something leafy. From the shallows, up the back.' },
        ]);
        return;
      }
      await api.say([
        { who: 'gary', text: 'Mm. Sun. The whole reason anyone climbs anything.' },
        { who: 'gary', text: 'Then you get there, and it is just... warm. Nice, though.' },
      ]);
    },
  });
}

/** Sea lettuce in the shallows: big, flat, leafy. A parasol, if you squint. */
function addSeaLettuce(api: SceneApi, errand: Errand): void {
  api.addHotspot({
    id: 'sea-lettuce',
    label: 'Sea lettuce',
    at: [SHALLOWS[0], SHALLOWS[1] - 45],
    radius: [150, 50],
    standAt: [SHALLOWS[0], SHALLOWS[1] + 20],
    use: async () => {
      if (errand.stage !== 'want-shade') {
        await api.say([
          { who: 'narrator', text: 'Sea lettuce. Big, flat, wavy, very green.' },
          { who: 'narrator', text: 'It photosynthesises. It looks extremely pleased about it.' },
        ]);
        return;
      }
      if (!api.holding.empty) {
        await api.say([{ who: 'narrator', text: 'Your pseudopods are full.' }]);
        return;
      }
      errand.stage = 'have-frond';
      api.holding.take('frond', 'A sea-lettuce parasol');
      await api.say([
        { who: 'narrator', text: 'You pick the biggest, flattest frond. A perfect parasol.' },
        { who: 'narrator', text: 'The sea lettuce does not mind. It has plenty.' },
      ]);
    },
  });
}

/**
 * The leaf shuttle: a by-the-wind sailor. It drifts down to the stop at eleven, and
 * floats back up to the surface with whoever's on board.
 */
/** How high the shuttle hovers over the floor at the stop. */
const HOVER = 45;
/** How far above the shuttle's feet the blob sits when riding on top of its bell. */
const RIDE = 190;

function addShuttle(
  api: SceneApi,
  here: () => boolean,
  board: () => void,
): { arrive(): void; depart(): Promise<void> } {
  const shuttle = api.addActor(VELELLA_LOOK, [SHUTTLE_STOP[0] + 60, SHUTTLE_STOP[1]], 54);
  shuttle.facing = -1;
  shuttle.lookAt = () => [api.player.pos[0], api.player.pos[1] - 60];
  shuttle.lift = 900;
  shuttle.hide();
  let bob = 0;
  let floating = false;
  api.onStep((dt) => {
    bob += dt;
    if (floating) return;
    // It hovers: a jellyfish doesn't stand on its tentacles.
    if (shuttle.visible) shuttle.lift = HOVER + Math.sin(bob * 2) * 6;
  });
  api.addHotspot({
    id: 'shuttle',
    cursor: 'go',
    label: 'Leaf shuttle',
    at: () => [shuttle.pos[0], shuttle.pos[1] - shuttle.lift - 110],
    radius: [160, 120],
    standAt: [SHUTTLE_STOP[0] - 240, SHUTTLE_STOP[1]],
    active: () => here(),
    use: async () => {
      const hop = shuttleHopCloseUp(api);
      await api.closeUp(hop.spec);
      if (hop.aboard()) board();
    },
  });
  api.addHotspot({
    id: 'shuttle-sign',
    label: 'Shuttle stop',
    at: [SHUTTLE_SIGN[0], SHUTTLE_SIGN[1] - 200],
    radius: [120, 60],
    standAt: [SHUTTLE_SIGN[0], SHUTTLE_SIGN[1] + 110],
    use: () =>
      api.say([
        { who: 'narrator', text: 'LEAF SHUTTLE. Every 2 hrs (ish).' },
        {
          who: 'narrator',
          text: 'Underneath, in pencil: "it is a jellyfish. it goes where the wind goes."',
        },
      ]),
  });
  return {
    arrive: () => {
      void shuttle.pop(true);
      // Drifting down from the surface.
      floating = true;
      const stop = api.onStep((dt) => {
        shuttle.lift = Math.max(HOVER, shuttle.lift - dt * 420);
        if (shuttle.lift <= HOVER) {
          floating = false;
          stop();
        }
      });
    },
    depart: () =>
      new Promise((resolve) => {
        floating = true;
        const stop = api.onStep((dt) => {
          shuttle.lift += dt * 260;
          if (shuttle.lift > 900) {
            stop();
            resolve();
          }
        });
      }),
  };
}

/** The blob rides up with the shuttle: lifted along with it until it's gone. */
function riseWith(api: SceneApi): Promise<void> {
  const { player } = api;
  return new Promise((resolve) => {
    const stop = api.onStep((dt) => {
      player.lift += dt * 260;
      if (player.lift > 900 + RIDE) {
        stop();
        resolve();
      }
    });
  });
}
