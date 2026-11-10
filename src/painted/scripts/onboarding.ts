import { audio } from '../../audio/audio';
import { CRACK, GARY_ROCK, ONBOARDING_LANES, POOLS, SEEP } from '../../art/scenes/onboarding';
import { GARY_DRY_LOOK, GARY_LOOK, GRAZER_LOOK, HR_LOOK } from '../../render/blob/cell-look';
import type { Actor } from '../actor';
import { idPhotoKind, setIdPhoto } from '../cast';
import { dripCatchCloseUp } from '../minigames/drip-catch';
import { idPhotoCloseUp } from '../minigames/id-photo';
import type { SceneApi } from '../scene-api';
import { clampToWalkable, type Px } from '../walk';
import { hop } from './moves';

/**
 * Scene 2, "Onboarding": HR pops in, hires the blob on the spot and hands over a
 * checklist. Three errands (ID photo, medical, meet your mentor), then HR waits by the
 * exit to stamp him approved. (No shifts yet: those start with his first real shift.)
 *
 * - ID photo: the still pool, guarded by a slow grazer that bonks you out of its way.
 * - Medical: up through the crack to the microscope ledge (its own side area).
 * - Mentor: Gary, dried up on his rock. Carry him to the drip and he puffs back to life.
 */

const HR_INTRO_SPOT: Px = [560, 765];
const HR_EXIT_SPOT: Px = [3560, 742];
/** Walking past here with the checklist done brings HR over for the sign-off. */
const SIGN_OFF_X = 3150;

const CHECKLIST = [
  { id: 'photo', label: 'ID photo' },
  { id: 'medical', label: 'Medical check' },
  { id: 'mentor', label: 'Meet your mentor' },
] as const;

export async function onboardingScript(api: SceneApi): Promise<void> {
  const hr = api.addActor(HR_LOOK, HR_INTRO_SPOT, 7);
  hr.hide();
  hr.facing = -1;
  hr.lookAt = () => [api.player.pos[0], api.player.pos[1] - 60];
  let approved = false;

  addErrands(api);
  api.addHotspot({
    id: 'hr',
    cursor: 'talk',
    label: 'HR',
    at: () => [hr.pos[0], hr.pos[1] - 70],
    radius: [70, 90],
    standAt: () => [hr.pos[0] - 150, hr.pos[1] + 10],
    active: () => hr.visible,
    use: () => hrReminder(api),
  });

  // HR pops in as soon as the blob has walked in.
  // Development: skipping ahead (?at=errands: all three done, off to the sign-off).
  const skipErrands = api.checkpoint === 'errands';

  await api.arrived;
  if (skipErrands) {
    api.career.stamp('goal');
    api.checklist.show('Onboarding checklist', CHECKLIST);
    for (const item of CHECKLIST) api.checklist.tick(item.id);
    setIdPhoto(true);
  }
  if (!skipErrands)
    await api.cutscene(async () => {
      await api.wait(0.5);
      await hr.pop(true);
      api.player.character.setMood('surprised');
      api.player.character.boing(0.8);
      await api.say([
        { who: 'hr', text: 'Oh! You must be the new hire!' },
        { who: 'you', text: '!?', mood: 'surprised' },
        {
          who: 'hr',
          text: "You're late. You were also born about four minutes ago. Both are going in your file.",
        },
        { who: 'hr', text: "Welcome to Life, Inc.! I'm HR. I'm here to help. Legally." },
        { who: 'you', text: '...', mood: 'neutral' },
        { who: 'narrator', text: 'You point a pseudopod straight up. Toward the light.' },
        { who: 'you', text: '?', mood: 'surprised' },
        { who: 'hr', text: "Oh, that? That's the Surface, sweetie. The sun. Executive level." },
        {
          who: 'hr',
          text: 'Only the corner office has a window. Nobody down here has ever seen it.',
        },
        {
          who: 'hr',
          text: 'But work hard, climb the ladder, and who knows! Probably not you. But who knows!',
        },
        { who: 'hr', text: 'Before you can start, I need three teeny things from you.' },
        { who: 'hr', text: 'An ID photo, a quick medical, and you meet your mentor.' },
        { who: 'hr', text: "It's dangerous to onboard alone. Take this." },
        { who: 'hr', text: "It's your checklist. Don't lose it. You don't have pockets." },
      ]);
      api.career.stamp('goal');
      api.checklist.show('Onboarding checklist', CHECKLIST);
      await api.say([{ who: 'hr', text: "I'll be at the exit! Chop chop!" }]);
      await hr.pop(false);
    });

  // Turned back at the exit until the checklist is done and HR has signed it.
  api.guardExit(
    () => approved,
    async () => {
      await bringHr(hr, HR_EXIT_SPOT);
      await api.say([
        { who: 'hr', text: 'Ah-ah-ah! Not so fast, new hire.' },
        { who: 'hr', text: 'Checklist first. Then freedom. Well, then work.' },
      ]);
    },
  );

  // The sign-off: HR stamps the finished checklist by the exit.
  await api.until(() => api.checklist.allDone && api.player.pos[0] > SIGN_OFF_X);
  await api.cutscene(async () => {
    api.player.stop();
    await bringHr(hr, HR_EXIT_SPOT);
    await api.say([
      { who: 'hr', text: 'Photo, medical, mentor... all done! Look at you go.' },
      { who: 'hr', text: 'APPROVED.' },
      { who: 'hr', text: 'Probationary.' },
      { who: 'you', text: '...?', mood: 'sad' },
      { who: 'hr', text: 'Your desk is that way! Welcome to the company!' },
      { who: 'you', text: '!', mood: 'happy' },
    ]);
    approved = true;
    api.achieve('approved');
  });
}

/** Pops HR in at a spot if he isn't already standing there. */
async function bringHr(hr: Actor, at: Px): Promise<void> {
  if (hr.visible && Math.hypot(hr.pos[0] - at[0], hr.pos[1] - at[1]) < 10) return;
  if (hr.visible) await hr.pop(false);
  hr.pos = [...at];
  hr.facing = -1;
  await hr.pop(true);
}

async function hrReminder(api: SceneApi): Promise<void> {
  if (api.checklist.allDone) {
    await api.say([{ who: 'hr', text: "All done! The exit's right there. Shoo. Lovingly." }]);
    return;
  }
  await api.say([
    { who: 'hr', text: "Checklist, new hire! It's not going to check itself." },
    { who: 'hr', text: "I've tried asking it nicely." },
  ]);
}

/** The things to click around the basin, and what each does. */
function addErrands(api: SceneApi): void {
  const [bubbly, still] = [POOLS.find((p) => p.bubbly), POOLS.find((p) => !p.bubbly)];
  let fizzLooks = 0;

  if (bubbly) {
    api.addHotspot({
      id: 'bubbly-pool',
      label: 'Fizzy pool',
      at: [bubbly.x, bubbly.y],
      radius: [bubbly.rx + 30, bubbly.ry + 30],
      standAt: [bubbly.x, bubbly.y + bubbly.ry + 160],
      use: async () => {
        fizzLooks++;
        api.achieve('soup');
        await api.say(
          fizzLooks === 1
            ? [
                { who: 'narrator', text: 'You peer into the pool.' },
                { who: 'narrator', text: 'The bubbles turn your reflection into soup.' },
                { who: 'you', text: '...', mood: 'annoyed' },
                { who: 'narrator', text: 'Not exactly ID photo material.' },
              ]
            : [{ who: 'narrator', text: 'Still fizzy. Still soup.' }],
        );
      },
    });
  }

  if (still) {
    api.addHotspot({
      id: 'still-pool',
      label: 'Still pool',
      at: [still.x, still.y],
      radius: [still.rx + 30, still.ry + 30],
      standAt: [still.x, still.y - still.ry - 60],
      use: async () => {
        if (api.checklist.isDone('photo')) {
          api.water.splash([still.x + (Math.random() - 0.5) * 120, still.y], 0.8);
          const kind = idPhotoKind();
          await api.say([
            {
              who: 'narrator',
              text:
                kind === 'good'
                  ? 'Your reflection. Looking employable.'
                  : kind === 'soup'
                    ? 'Your reflection. Less soupy in person.'
                    : 'Your reflection. Eye open, for once.',
            },
          ]);
          return;
        }
        await api.say([
          { who: 'narrator', text: 'The water here is almost perfectly still.' },
          { who: 'narrator', text: 'A small blue blob looks back at you.' },
          { who: 'you', text: '!', mood: 'happy' },
          { who: 'hr', text: '(from very far away) Photo time! Wait for the water to settle!' },
        ]);
        const photo = idPhotoCloseUp(api);
        await api.closeUp(photo.spec);
        const kind = photo.result();
        if (!kind) {
          await api.say([
            { who: 'hr', text: '(from very far away) No photo? You need a face on file!' },
          ]);
          return;
        }
        api.player.character.blink(0.6);
        api.flash();
        api.checklist.tick('photo');
        api.achieve('photo');
        setIdPhoto(kind);
        await api.say([
          {
            who: 'narrator',
            text:
              kind === 'good'
                ? 'Your ID photo develops in the water. You look... hopeful.'
                : kind === 'blink'
                  ? 'Your ID photo develops in the water. You are mid-blink.'
                  : 'Your ID photo develops in the water. You are soup.',
          },
          { who: 'hr', text: '(from very far away) Perfect! Very you!' },
        ]);
      },
    });
  }

  // The crack leads up to the microscope ledge.
  api.addHotspot({
    id: 'crack',
    cursor: 'go',
    label: 'Crack in the wall',
    at: [CRACK[0], CRACK[1] - 120],
    radius: [90, 170],
    standAt: CRACK,
    use: () => api.travel('ledge'),
  });

  addGary(api);
  if (still) addGrazer(api, [still.x, still.y - still.ry - 60]);
}

/** Gary, dried up on his rock; carried to the drip, he puffs back up and mentors you. */
function addGary(api: SceneApi): void {
  // Sitting in the middle of the rock's flat top: feet in front of its base, lifted up onto it.
  const onRock: Px = [GARY_ROCK[0] - 10, GARY_ROCK[1] + 30];
  const rockTop = 54;
  // Under the drip: in the seep's little puddle.
  const underDrip: Px = [SEEP[0] - 8, SEEP[1] + 58];
  const dry = api.addActor(GARY_DRY_LOOK, onRock, 11);
  dry.lift = rockTop;
  const awake = api.addActor(GARY_LOOK, underDrip, 12);
  awake.hide();
  awake.lookAt = () => [api.player.pos[0], api.player.pos[1] - 60];
  let state: 'on-rock' | 'carried' | 'under-drip' | 'awake' = 'on-rock';
  // Snoring, very slowly, until he's revived (even while being carried).
  api.snooze(
    () => [dry.pos[0] + 30, dry.pos[1] - dry.lift - 40],
    () => state !== 'awake' && dry.visible,
  );

  // While carried, he rides on the blob's head.
  api.onStep(() => {
    if (state !== 'carried') return;
    dry.pos = [api.player.pos[0], api.player.pos[1] + 1];
    dry.lift = 92;
    dry.facing = api.player.facing;
  });

  api.addHotspot({
    id: 'gary-dry',
    label: 'Dried-up little something',
    at: () => [dry.pos[0], dry.pos[1] - dry.lift - 20],
    radius: [80, 50],
    standAt: [GARY_ROCK[0], GARY_ROCK[1] + 170],
    active: () => state === 'on-rock',
    use: async () => {
      await api.say([
        { who: 'narrator', text: 'A crusty, dried-up little something, curled up tight.' },
        { who: 'narrator', text: 'It is snoring. Very, very slowly.' },
        { who: 'hr', text: "(from very far away) Oh! That's Gary! Your mentor! He's... resting." },
        { who: 'narrator', text: 'You pick him up. He weighs about as much as a crumb.' },
      ]);
      await hop(api, dry, [api.player.pos[0], api.player.pos[1] + 1], 92);
      state = 'carried';
    },
  });

  api.addHotspot({
    id: 'seep',
    label: 'Dripping rock',
    at: [SEEP[0], SEEP[1] - 110],
    radius: [90, 140],
    standAt: [SEEP[0] - 40, SEEP[1] + 160],
    active: () => state !== 'under-drip',
    use: async () => {
      if (state !== 'carried') {
        api.water.drip(0);
        await api.say([{ who: 'narrator', text: 'Drip. ... ... Drip.' }]);
        return;
      }
      await api.say([
        { who: 'narrator', text: 'Drip. ... ... Drip.' },
        { who: 'narrator', text: 'The seep drips from all over. Gary needs every drop.' },
      ]);
      const catcher = dripCatchCloseUp();
      await api.closeUp(catcher.spec);
      if (!catcher.revived()) {
        await api.say([{ who: 'narrator', text: 'Gary is still crunchy. He snores, patiently.' }]);
        return;
      }
      state = 'under-drip';
      await hop(api, dry, underDrip, 0);
      api.water.drip(0);
      await api.wait(1.2);
      // He soaks it up and puffs back to life.
      await dry.pop(false);
      await awake.pop(true);
      state = 'awake';
      await api.say([
        { who: 'gary', text: '...huh. Wet. Nice.' },
        { who: 'gary', text: 'Oh. A new one. Hi, new one.' },
        {
          who: 'gary',
          text: "Gary. Tardigrade. Senior... everything. I've been here since the first meteor.",
        },
        { who: 'gary', text: 'And the second. I stopped counting at five.' },
        { who: 'you', text: '!', mood: 'surprised' },
        { who: 'hr', text: '(from very far away) Gary is your mentor! Mentor him, Gary!' },
        { who: 'gary', text: "Mentoring. Right. Here's my advice." },
        { who: 'gary', text: 'When things get bad... just dry up and wait it out.' },
        { who: 'gary', text: 'Works every time. Good talk.' },
      ]);
      api.checklist.tick('mentor');
      api.achieve('mentor');
      api.career.helped('gary');
    },
  });

  // His rock, empty now. Gary's advice, taken very literally, ends the game early.
  api.addHotspot({
    id: 'gary-rock',
    label: "Gary's rock",
    at: [GARY_ROCK[0], GARY_ROCK[1] - 60],
    radius: [110, 70],
    standAt: [GARY_ROCK[0], GARY_ROCK[1] + 170],
    active: () => state === 'awake',
    use: () => waitItOut(api, onRock, rockTop),
  });

  api.addHotspot({
    id: 'gary',
    cursor: 'talk',
    label: 'Gary',
    at: () => [awake.pos[0], awake.pos[1] - 40],
    radius: [80, 60],
    standAt: [SEEP[0] - 40, SEEP[1] + 160],
    active: () => state === 'awake',
    use: () =>
      api.say([
        { who: 'gary', text: 'Still here. Still wet. Still mentoring.' },
        { who: 'gary', text: "I'll catch up with you. Eventually." },
      ]),
  });
}

/**
 * The grazer: a big slow blob drifting back and forth along the near edge of the path,
 * right in front of the still pool, munching. Walking past along the far side is fine,
 * but stepping up to the pool means getting in its way, so you have to time it.
 */
function addGrazer(api: SceneApi, guarding: Px): void {
  const lane: [Px, Px] = [
    clampToWalkable(ONBOARDING_LANES, [guarding[0] - 230, guarding[1]]),
    clampToWalkable(ONBOARDING_LANES, [guarding[0] + 230, guarding[1]]),
  ];
  const grazer = api.addActor(GRAZER_LOOK, lane[0], 13);
  grazer.speed = 0.42;
  grazer.character.setMood('annoyed');
  let bonks = 0;

  // Back and forth, pausing at each end, and holding still while anyone's talking.
  void (async () => {
    for (let end = 1; ; end = 1 - end) {
      await api.until(() => !api.isBusy());
      await grazer.walkTo(lane[end] ?? lane[0], false);
      await api.wait(1.2);
    }
  })();
  // Paused mid-walk when a cutscene starts, then carries on.
  api.onStep(() => {
    if (api.isBusy() && grazer.walking) grazer.stop();
  });

  api.onStep(() => {
    if (api.isBusy()) return;
    const [px, py] = api.player.pos;
    const [gx, gy] = grazer.pos;
    // Bodies touching: the grazer is wide, so this reaches well out to the sides.
    if (Math.hypot(px - gx, (py - gy) * 2.2) > 150) return;
    const away = Math.sign(px - gx) || -1;
    void api.cutscene(async () => {
      api.player.stop();
      api.player.character.setMood('annoyed');
      api.player.character.boing(1);
      audio.play('bonk');
      grazer.character.boing(0.5);
      const pushed = clampToWalkable(ONBOARDING_LANES, [px + away * 230, py]);
      await hop(api, api.player, pushed, 0);
      bonks++;
      if (bonks === 3) api.achieve('bonk');
      if (bonks === 1) {
        await api.say([
          {
            who: 'narrator',
            text: 'The grazer bonks you out of its way. It does not even look up.',
          },
          { who: 'narrator', text: 'It is very busy eating.' },
        ]);
      }
      api.player.character.setMood(api.player.restMood);
    });
  });
}

/**
 * The secret ending: take Gary's advice ("just dry up and wait it out") and do exactly
 * that, on his rock. Billions of years later, he wakes up in the sun, without
 * having climbed a single rung. (He can wake up and go back to work, too.)
 */
async function waitItOut(api: SceneApi, rock: Px, height: number): Promise<void> {
  const { player } = api;
  const first = await api.choose(
    { who: 'narrator', text: "A warm, flat rock. Gary's spot. Gary's advice, still in your ears." },
    ['Dry up and wait it out', 'Not today'],
  );
  if (first !== 0) return;
  const sure = await api.choose(
    { who: 'narrator', text: 'Really? Things might get bad. Or good. You would never know.' },
    ['Wait it out', 'Actually, no'],
  );
  if (sure !== 0) return;
  const from: Px = [...player.pos];
  await hop(api, player, rock, height);
  player.restMood = 'sleepy';
  player.character.setMood('sleepy');
  await api.say([
    { who: 'narrator', text: 'You curl up tight. You dry out. You wait.' },
    { who: 'gary', text: '...Huh. Someone listened. First time.' },
  ]);
  await api.card('3.6 billion years later', 'Give or take');
  const picked = await api.ending(
    {
      title: 'Wait It Out',
      lines: [
        'You wake up on warm sand. The water is gone.',
        'Above you, enormous and gold, is the sun.',
        'You never climbed a single rung. You never even finished onboarding.',
        'Gary, beside you: "Told you. Works every time."',
        'HR, very faintly, from somewhere: "...We will be noting this in your file."',
      ],
      canGoBack: true,
    },
    'endgary',
  );
  if (picked === 'back') {
    player.restMood = 'neutral';
    player.character.setMood('surprised');
    await hop(api, player, from, 0);
    await api.say([
      { who: 'narrator', text: '...You blink. Still the reef. Still Day 1. That was a weird nap.' },
    ]);
  }
}
