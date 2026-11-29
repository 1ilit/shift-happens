import { audio } from '../../audio/audio';
import {
  BEACH_CLOCK,
  GARY_ROCK,
  HR_DESK,
  STROMATOLITE,
  SUN_RISE,
  SUNRISE_SPOT,
  TIK_SPOT,
  WATERLINE,
  WRACK,
} from '../../art/scenes/beach';
import {
  CEO_LOOK,
  DENNIS_LOOK,
  EUGLENA_LOOK,
  GARY_LOOK,
  HR_LOOK,
  PAM_LOOK,
  RUBY_LOOK,
  STEVE_LOOK,
  SUN_LOOK,
  TIK_LOOK,
  type CellLook,
} from '../../render/blob/cell-look';
import type { Actor } from '../actor';
import { idPhotoKind, setIdPhoto } from '../cast';
import type { EndingSpec } from '../ending';
import { TIME_CLOCK_SIZE, timeClock } from '../props';
import type { SceneApi } from '../scene-api';
import { dayCard } from '../shift';
import type { Px } from '../walk';
import { hop } from './moves';

/**
 * Scene 7, "The Corner Office" (Act 4, Thursday): the very top. He comes up out of the
 * water and there is sky, overcast, the sun hidden somewhere behind the clouds. Final
 * review with the Founder at five.
 *
 * - Clock in.
 * - Find his time-off request: escalated, then lost in the mail. Everything washes up
 *   on the wrack line eventually.
 * - Tik, Head of Expansion (a lobe-finned fish), is meant to walk onto land, but HR has
 *   legs "under advisement". Get them signed off at HR's temporary desk.
 * - Five o'clock: the Founder, a cyanobacterium on top of a stromatolite it built itself,
 *   makes the offer. The corner office (the window is painted on), or the day off.
 * The day off: Friday, the first sunny day. The sun comes up over the beach, and whoever
 * he helped on the way up comes to watch it with him.
 */

const ENERGISED_SPEED = 1.15;
const HR_SPOT: Px = [1450, 830];
/** The Founder sits on top of the stromatolite. */
const CEO_SPOT: Px = [STROMATOLITE[0], STROMATOLITE[1] + 10];
const CEO_LIFT = 420;
/** Where he stands for the review: in front of the stromatolite. */
const REVIEW_SPOT: Px = [STROMATOLITE[0] - 60, 840];

const TASKS = [
  { id: 'request', label: 'Find your time-off request' },
  { id: 'tik', label: 'Help Expansion' },
] as const;

/** Hours each task takes: nine, to noon, to five. */
const HOURS: Partial<Record<string, number>> = { request: 3, tik: 5 };

export async function beachScript(api: SceneApi): Promise<void> {
  const { player } = api;
  if (!idPhotoKind()) setIdPhoto(true);
  player.speed = ENERGISED_SPEED;
  player.restMood = 'neutral';

  const hr = api.addActor(HR_LOOK, HR_SPOT, 7);
  hr.hide();
  hr.facing = -1;
  hr.lookAt = () => [player.pos[0], player.pos[1] - 60];

  let clocked = false;
  let five = false;
  let reviewed = false;

  api.addProp(timeClock(), BEACH_CLOCK, TIME_CLOCK_SIZE);
  api.addHotspot({
    id: 'time-clock',
    label: 'Time clock',
    at: [BEACH_CLOCK[0], BEACH_CLOCK[1] - 100],
    radius: [70, 110],
    standAt: [BEACH_CLOCK[0] + 20, BEACH_CLOCK[1] + 140],
    use: async () => {
      if (clocked) {
        await api.say([{ who: 'narrator', text: 'On the clock. Thursday. Final review day.' }]);
        return;
      }
      audio.play('punch');
      await api.say([
        { who: 'narrator', text: '*ka-CHUNK* Thursday, 9:00 AM.' },
        { who: 'narrator', text: 'The clock is half out of the water. It is a little rusty.' },
      ]);
      api.shift.clockIn();
      clocked = true;
    },
  });
  addWrack(api, () => clocked);
  addTik(api, () => clocked);
  addHrDesk(api, () => clocked);
  addGary(api);
  const ceo = api.addActor(CEO_LOOK, CEO_SPOT, 91);
  ceo.lift = CEO_LIFT;
  ceo.facing = -1;
  ceo.lookAt = () => [player.pos[0], player.pos[1] - 60];
  ceo.hide();

  api.addHotspot({
    id: 'corner-office',
    cursor: 'go',
    label: 'Corner office',
    at: [STROMATOLITE[0], STROMATOLITE[1] - 220],
    radius: [220, 220],
    standAt: REVIEW_SPOT,
    use: async () => {
      if (!five) {
        await api.say([
          { who: 'narrator', text: 'A stubby tower of stripy rock. A stromatolite.' },
          {
            who: 'narrator',
            text: 'A brass plate: CORNER OFFICE. Below, smaller: by appointment. 5 PM.',
          },
          { who: 'narrator', text: 'And a window! A big one. With the sun in it. ...Hm.' },
        ]);
        return;
      }
      if (reviewed) return;
      reviewed = true;
      await review(api, hr, ceo);
    },
  });
  api.addHotspot({
    id: 'sky',
    label: 'The sky',
    at: [2400, 160],
    radius: [1200, 150],
    standAt: [2400, 830],
    use: () =>
      api.say([
        { who: 'narrator', text: 'Sky. Actual sky. No water in the way. Just clouds.' },
        { who: 'narrator', text: 'The sun is up there somewhere, behind them. You can feel it.' },
        { who: 'chlo', text: '(muffled) I can feel it too! Ooh, it tickles.' },
      ]),
  });

  api.onDispose(
    api.checklist.onTick((id) => {
      const hours = HOURS[id];
      if (hours) api.shift.advance(hours);
    }),
  );
  api.guardExit(
    () => false,
    () => api.say([{ who: 'narrator', text: 'The beach goes on, but your review is here.' }]),
  );

  // Development: skipping ahead (?at=clocked|five).
  const skipTo = ['clocked', 'five'].indexOf(api.checkpoint ?? '');
  await api.arrived;
  if (skipTo >= 0) {
    api.checklist.show('Thursday', TASKS);
    api.shift.clockIn();
    clocked = true;
  }
  if (skipTo >= 1) {
    api.checklist.tick('request');
    api.checklist.tick('tik');
  }
  if (skipTo < 0) {
    await api.card(...dayCard(3, 'Act 4 · The Corner Office'));
    await api.cutscene(async () => {
      await api.say([
        { who: 'narrator', text: 'Out of the gills, you drift. Up through the open sea.' },
        { who: 'narrator', text: 'Up. And up. And then... your head pops out of the water.' },
        { who: 'narrator', text: 'Air. Wind. And above it all, no water at all: SKY.' },
        { who: 'you', text: '!!!', mood: 'surprised' },
        { who: 'narrator', text: 'It is overcast.' },
        { who: 'you', text: '...', mood: 'sad' },
        { who: 'chlo', text: '(muffled) LIGHT! Even through clouds! I am AWAKE!' },
        { who: 'mito', text: '(muffled) Wonderful. She is awake.' },
      ]);
      await hr.pop(true);
      await api.say([
        {
          who: 'hr',
          text: 'Good morning! You drifted off and a hundred and sixty-five million years went by!',
        },
        { who: 'hr', text: 'Still Day 1, though. Big day! Final review!' },
        {
          who: 'hr',
          text: 'The Founder sees people at five. The corner office, over on dry land.',
        },
        { who: 'hr', text: 'I punched you in. Expansion needs a hand. And your request, sweetie.' },
        { who: 'you', text: '?', mood: 'surprised' },
        { who: 'hr', text: 'It got escalated, so it got lost. Things get lost at the top.' },
        { who: 'hr', text: 'Everything washes up on the wrack line eventually. Check there!' },
      ]);
      audio.play('punch');
      api.shift.clockIn();
      clocked = true;
      await api.say([{ who: 'narrator', text: '*ka-CHUNK* Thursday, 9:00 AM.' }]);
      api.checklist.show('Thursday', TASKS);
      await hr.pop(false);
    });
  }

  // Five o'clock: the Founder will see you now.
  await api.until(
    () => api.checklist.isDone('request') && api.checklist.isDone('tik') && !api.isBusy(),
  );
  await api.cutscene(async () => {
    player.stop();
    audio.play('bell');
    await api.say([{ who: 'narrator', text: "*DING DING* Five o'clock." }]);
    hr.pos = [player.pos[0] + 220, player.pos[1]];
    await hr.pop(true);
    await api.say([
      { who: 'hr', text: "Five o'clock! The Founder will see you now." },
      { who: 'hr', text: 'The corner office. On dry land. Wipe your feet. You have no feet.' },
    ]);
    five = true;
    api.checklist.show("Five o'clock", [{ id: 'review', label: 'Final review (corner office)' }]);
    await hr.pop(false);
  });
}

/** The wrack line: lost mail washes up here. His request is in it. */
function addWrack(api: SceneApi, clocked: () => boolean): void {
  api.addHotspot({
    id: 'wrack',
    label: 'Lost mail',
    at: [WRACK[0] - 20, WRACK[1] - 50],
    radius: [200, 70],
    standAt: [WRACK[0] + 40, WRACK[1]],
    use: async () => {
      if (!clocked() || api.checklist.isDone('request')) {
        await api.say([
          { who: 'narrator', text: 'The wrack line: seaweed, driftwood, and a lot of lost mail.' },
          { who: 'narrator', text: 'A memo from 2.1 billion years ago: "re: the oxygen thing."' },
        ]);
        return;
      }
      await api.say([
        {
          who: 'narrator',
          text: 'You dig through the seaweed. Memos. Forms. A soggy birthday card.',
        },
        { who: 'narrator', text: 'And there: your time-off request. Reason: TO SEE THE SUN.' },
        {
          who: 'narrator',
          text: 'Stamped SUBMITTED, PENDING, ESCALATED. A bit damp. Still yours.',
        },
        { who: 'you', text: '!', mood: 'happy' },
        { who: 'narrator', text: 'You tuck it under your badge.' },
      ]);
      audio.play('paper');
      api.checklist.tick('request');
    },
  });
}

/**
 * Tik, Head of Expansion: a lobe-finned fish, at the water's edge. The plan is to walk
 * onto land. He has the fins for it (nearly legs). What he doesn't have is sign-off.
 */
function addTik(api: SceneApi, clocked: () => boolean): void {
  const { player } = api;
  const tik = api.addActor(TIK_LOOK, TIK_SPOT, 92);
  tik.facing = 1;
  tik.lookAt = () => [player.pos[0], player.pos[1] - 60];
  tik.restMood = 'sad';
  tik.character.setMood('sad');
  let asked = false;
  let ashore = false;
  api.addHotspot({
    id: 'tik',
    cursor: 'talk',
    label: 'Tik (Expansion)',
    at: () => [tik.pos[0], tik.pos[1] - 50],
    radius: [90, 60],
    standAt: () => [tik.pos[0] - 150, tik.pos[1] + 5],
    use: async () => {
      if (ashore) {
        await api.say([
          { who: 'tik', text: 'I am ON LAND. It is so dry. I hate it. I LOVE it.' },
          { who: 'tik', text: 'Somebody is going to build a whole company up here one day.' },
        ]);
        return;
      }
      if (api.holding.has('memo')) {
        api.holding.drop();
        await api.say([
          { who: 'narrator', text: 'You hand Tik the memo. LEGS: APPROVED.' },
          { who: 'tik', text: 'Approved. APPROVED. Okay. Okay okay okay.' },
          { who: 'tik', text: 'One small step for a fish...' },
        ]);
        tik.restMood = 'determined';
        tik.character.setMood('determined');
        for (const dx of [90, 180]) {
          await hop(api, tik, [WATERLINE + dx - 120, tik.pos[1] - 6], 0);
          await api.wait(0.2);
        }
        ashore = true;
        tik.restMood = 'happy';
        tik.character.setMood('happy');
        await api.say([
          { who: 'tik', text: '...one giant leap for... for EXPANSION!' },
          { who: 'narrator', text: 'Tik is standing on dry land. Wheezing. Beaming.' },
          {
            who: 'tik',
            text: 'You know what? Legs. Somebody should get legs. I am going to grow some.',
          },
        ]);
        api.achieve('smallstep');
        api.career.helped('tik');
        api.checklist.tick('tik');
        return;
      }
      if (!clocked()) {
        await api.say([
          { who: 'tik', text: 'Oh, hello. Clock in first! Then come back. I am... thinking.' },
        ]);
        return;
      }
      if (asked) {
        await api.say([
          { who: 'tik', text: 'HR has to sign off on the legs. Their desk is up the back.' },
        ]);
        return;
      }
      asked = true;
      await api.say([
        { who: 'tik', text: "Hi. Tik. Head of Expansion. I'm a lobe-finned fish." },
        { who: 'tik', text: 'The big plan: go up there. On land. Nobody has ever done it.' },
        { who: 'tik', text: 'Look at these fins. Chunky. Bony. They are basically legs.' },
        { who: 'tik', text: 'But HR says legs are "under advisement". I need sign-off.' },
        { who: 'tik', text: 'I cannot walk out there without a memo. What if I get in trouble?' },
        { who: 'tik', text: 'Could you ask HR? Temporary desk, up the back. On a rock.' },
      ]);
    },
  });
}

/** HR's temporary desk: legs, approved. (Someone suggested them in a suggestion box once.) */
function addHrDesk(api: SceneApi, clocked: () => boolean): void {
  let stamped = false;
  api.addHotspot({
    id: 'hr-desk',
    label: 'HR (temporary desk)',
    at: [HR_DESK[0], HR_DESK[1] - 60],
    radius: [130, 80],
    standAt: [HR_DESK[0], HR_DESK[1] + 40],
    use: async () => {
      if (!clocked() || stamped || api.checklist.isDone('tik')) {
        await api.say([
          { who: 'narrator', text: 'HR (temporary desk). A rock with a stapler on it.' },
          { who: 'narrator', text: 'A sticky note: "back in 5 mins". It is from the Ordovician.' },
        ]);
        return;
      }
      if (!api.holding.empty) {
        await api.say([{ who: 'narrator', text: 'Your pseudopods are full.' }]);
        return;
      }
      const visionary = api.achieved('legs');
      await api.say([
        { who: 'narrator', text: 'Under the stapler: a file marked LEGS (under advisement).' },
        {
          who: 'narrator',
          text: 'Inside: one suggestion-box card, very old. It just says "legs".',
        },
        visionary
          ? { who: 'you', text: '!!!', mood: 'surprised' }
          : { who: 'narrator', text: 'Under it, about a billion years of meeting notes.' },
        visionary
          ? { who: 'narrator', text: 'Your handwriting. 3.6 billion years early.' }
          : { who: 'narrator', text: 'The last note says: "fine. whatever. approved."' },
      ]);
      audio.play('punch');
      api.holding.take('memo', 'Memo: LEGS: APPROVED');
      stamped = true;
      await api.say([
        {
          who: 'narrator',
          text: "*THUNK* You stamp it yourself. HR's stamp was just lying there.",
        },
      ]);
    },
  });
}

/** Gary: of course Gary is here. He's a tardigrade. He's always here. */
function addGary(api: SceneApi): void {
  const gary = api.addActor(GARY_LOOK, [GARY_ROCK[0] - 10, GARY_ROCK[1] + 4], 93);
  gary.lift = 34;
  gary.restMood = 'happy';
  gary.character.setMood('happy');
  gary.lookAt = () => [api.player.pos[0], api.player.pos[1] - 60];
  let talks = 0;
  api.addHotspot({
    id: 'gary',
    cursor: 'talk',
    label: 'Gary',
    at: [GARY_ROCK[0], GARY_ROCK[1] - 70],
    radius: [90, 60],
    standAt: [GARY_ROCK[0], 830],
    use: async () => {
      talks++;
      if (talks > 1) {
        await api.say([{ who: 'gary', text: 'Day off. Not the office. Trust me.' }]);
        return;
      }
      api.career.helped('gary');
      await api.say([
        { who: 'gary', text: 'Oh. You. Made it all the way up, huh.' },
        {
          who: 'gary',
          text: "Me? I'm a tardigrade. I've been here the whole time. You just keep running into me.",
        },
        { who: 'gary', text: 'Seeing the boss? Big review?' },
        {
          who: 'gary',
          text: 'Little tip. They will offer you the office. Everybody gets offered the office.',
        },
        { who: 'gary', text: 'I had the office once. Sixteen hundred million years. Nice office.' },
        { who: 'gary', text: '...The window is painted on.' },
        { who: 'you', text: '...', mood: 'sad' },
        { who: 'gary', text: 'Ask for the day off. Then come and find me. We will lie on a rock.' },
      ]);
    },
  });
}

/** Five o'clock, the corner office: the Founder, the review, and the offer. */
async function review(api: SceneApi, hr: Actor, ceo: Actor): Promise<void> {
  const { player } = api;
  await api.cutscene(async () => {
    api.checklist.tick('review');
    player.lookAt = () => [ceo.pos[0], ceo.pos[1] - CEO_LIFT];
    hr.pos = [REVIEW_SPOT[0] - 180, REVIEW_SPOT[1] + 10];
    await hr.pop(true);
    hr.lookAt = () => [ceo.pos[0], ceo.pos[1] - CEO_LIFT];
    await api.say([
      { who: 'hr', text: "Founder? Your five o'clock is here!" },
      { who: 'narrator', text: 'On top of the stromatolite, something very small sits up.' },
    ]);
    await ceo.pop(true);
    await api.say([
      { who: 'ceo', text: 'So. You are the Associate who wants to see the sun.' },
      { who: 'ceo', text: 'I am the Founder. Cyanobacterium. I started this company.' },
      { who: 'ceo', text: 'Three and a half billion years ago. In a puddle.' },
      {
        who: 'ceo',
        text: 'I invented making oxygen out of sunlight. Biggest restructuring in history.',
      },
      { who: 'ceo', text: 'Poisoned most of the competition. Great quarter.' },
      { who: 'ceo', text: 'I built this office myself. One layer a year. Every stripe is me.' },
      { who: 'hr', text: "Isn't the Founder wonderful?" },
      { who: 'ceo', text: 'HR is my intern. Since the Archean.' },
      { who: 'hr', text: '...Unpaid!', mood: 'happy' },
      { who: 'ceo', text: 'Let us see your file.' },
      { who: 'ceo', text: 'Born at a vent. Onboarded. Acquired a mitochondrion.' },
      { who: 'mito', text: '(muffled) Against my will. I would like that noted.' },
      { who: 'ceo', text: 'Night shift. Promoted. Took on a chloroplast. Security. Overtime.' },
      { who: 'chlo', text: '(muffled) Hi!' },
    ]);
    const helped = api.career.helpedWho.length;
    await api.say(
      helped >= 5
        ? [
            { who: 'ceo', text: 'And it says here you helped... a great many coworkers.' },
            { who: 'ceo', text: 'That is not in your job description. Interesting.' },
          ]
        : helped >= 2
          ? [{ who: 'ceo', text: 'You helped a few coworkers on the way up. Noted.' }]
          : [{ who: 'ceo', text: 'You did not help anybody on the way up. Efficient.' }],
    );
    await api.say([
      { who: 'ceo', text: 'Now. Your request. "To see the sun."' },
      { who: 'ceo', text: 'Here is my offer.' },
      {
        who: 'ceo',
        text: 'The corner office. Executive level. My office, one day. It has a window.',
      },
      { who: 'ceo', text: 'Or: one day off. Friday. Unpaid. Back to work on Monday.' },
    ]);
    const pick = await api.choose({ who: 'ceo', text: 'Well?' }, [
      'Take the corner office',
      'Just the day off, please',
    ]);
    api.achieve('founder');
    if (pick === 0) {
      await api.say([
        { who: 'ceo', text: 'Excellent. Congratulations, Executive.' },
        { who: 'hr', text: 'Ooh! A corner office! With a window!' },
      ]);
      await player.walkTo([STROMATOLITE[0] + 95, STROMATOLITE[1] + 20], false);
      await player.pop(false);
      await api.say([
        { who: 'narrator', text: 'You step inside. It is cosy. It is quiet.' },
        { who: 'narrator', text: 'You go to the window. You press up against it.' },
        { who: 'narrator', text: '...It is painted on.' },
      ]);
      await api.ending(CORNER_OFFICE, 'endoffice');
      return;
    }
    await api.say([
      { who: 'ceo', text: '...' },
      { who: 'ceo', text: 'Nobody has ever picked that.' },
      { who: 'ceo', text: 'Everybody wants the office. The window.' },
      {
        who: 'ceo',
        text: 'I have been up here three and a half billion years. I have never been outside.',
      },
    ]);
    audio.play('punch');
    api.career.stamp('APPROVED');
    await api.say([
      { who: 'narrator', text: '*THUNK* APPROVED.' },
      { who: 'ceo', text: 'Go on, then. Tell me what it is like.' },
      { who: 'you', text: '!!!', mood: 'happy' },
    ]);
    await Promise.all([hr.pop(false), ceo.pop(false)]);
    await dayOff(api);
  });
}

/** Friday: the first sunny day. The clouds go, the sun comes up, and his people come. */
async function dayOff(api: SceneApi): Promise<void> {
  const { player } = api;
  await api.card(...dayCard(4, 'Day off'));
  api.shift.advance(13);
  // Off the clock: no checklist, no time badge.
  api.checklist.hide();
  const badge = api.overlay.querySelector<HTMLElement>('.shift-badge');
  if (badge) badge.hidden = true;
  api.tint(0xffd0a0);
  audio.music('canopy');
  const sun = api.addGlow(SUN_RISE, [1400, 1100], 0xffc060);
  // The sun itself, peeking up over the horizon and climbing into the sky.
  const disc = api.addActor(SUN_LOOK, [SUN_RISE[0] - 120, 372], 99);
  disc.size = 2.6;
  disc.lift = 0;
  disc.hide();
  void disc.pop(true);
  disc.restMood = 'happy';
  let rise = 0;
  api.onStep((dt) => {
    rise = Math.min(1, rise + dt / 7);
    sun.set(rise);
    disc.lift = rise * 70;
  });
  player.lookAt = () => [SUN_RISE[0], SUN_RISE[1]];
  await player.walkTo(SUNRISE_SPOT);
  await api.say([
    { who: 'narrator', text: 'Friday. No clock. No checklist. No badge.' },
    { who: 'narrator', text: 'The clouds pull apart, like curtains.' },
  ]);
  await api.wait(2);
  await api.say([
    { who: 'narrator', text: 'And there it is. Coming up over the edge of the world.' },
    { who: 'narrator', text: 'No water. No wax. No paint. The sun.' },
    { who: 'you', text: '...', mood: 'happy' },
    { who: 'mito', text: '(muffled) ...Fine. It is nice. It is very nice.' },
    { who: 'chlo', text: '(muffled) I am going to make SO much sugar.' },
  ]);

  // Whoever he looked after on the way up comes to watch it with him.
  const helped = new Set(api.career.helpedWho);
  const guests: [boolean, CellLook, string][] = [
    [helped.has('gary') || helped.has('gary-shade'), GARY_LOOK, 'Gary brought a rock to lie on.'],
    [helped.has('steve'), STEVE_LOOK, 'Steve came. He is still on his break.'],
    [helped.has('pam-dennis'), PAM_LOOK, 'Pam came, and so did Dennis. Same time. For once.'],
    [helped.has('pam-dennis'), DENNIS_LOOK, ''],
    [helped.has('euglena'), EUGLENA_LOOK, 'Euglena swam up. With purpose.'],
    [helped.has('ruby'), RUBY_LOOK, 'Ruby took the day off too. Her first. Ever.'],
    [helped.has('tik'), TIK_LOOK, 'Tik walked. On legs. Nearly.'],
  ];
  const coming = guests.filter(([came]) => came);
  for (const [k, [, look]] of coming.entries()) {
    const row = k % 2;
    const at: Px = [
      SUNRISE_SPOT[0] - 170 - Math.floor(k / 2) * 150,
      SUNRISE_SPOT[1] + (row ? 50 : -40),
    ];
    const guest = api.addActor(look, at, 100 + k);
    guest.hide();
    guest.facing = 1;
    guest.lookAt = () => [SUN_RISE[0], SUN_RISE[1]];
    guest.restMood = 'happy';
    void guest.pop(true);
    await api.wait(0.35);
  }
  const notes = coming.map(([, , line]) => line).filter((line) => line);
  if (notes.length) {
    await api.say([
      { who: 'narrator', text: 'And then, one by one, they came.' },
      ...notes.map((text) => ({ who: 'narrator' as const, text })),
    ]);
  }
  await api.wait(1.5);
  const company =
    coming.length >= 4
      ? 'Everyone you had helped on the way up came to watch it with you.'
      : coming.length >= 1
        ? 'A few coworkers came to watch it with you.'
        : 'Just you. And Mito. And Chlo. That is still three.';
  await api.ending(
    {
      title: 'The Day Off',
      lines: [
        'Friday. The first sunny day.',
        'You sat at the end of the beach and watched the sun come up. The real one.',
        company,
        'It was warm. It was enough.',
        'On Monday, you clocked back in. Same time next week.',
      ],
    },
    'enddayoff',
  );
}

const CORNER_OFFICE: EndingSpec = {
  title: 'The Corner Office',
  lines: [
    'You took the corner office.',
    'The window was painted on. A blue sky, a yellow sun, a little smiley face.',
    'It never got dark in there. It never got light, either.',
    'You were very good at your job. You were there for a very long time.',
    'Some days, if you squinted, the sun almost looked real.',
  ],
};
