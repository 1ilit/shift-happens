import { CRACK, GARY_ROCK, POOLS, SEEP, seepStream } from '../../art/scenes/onboarding';
import { ellipse, type Drawing } from '../../render/blob/blob-decals';
import { GARY_DRY_LOOK, GARY_LOOK, HR_LOOK } from '../../render/blob/cell-look';
import type { Actor } from '../actor';
import { idPhotoKind, setIdPhoto } from '../cast';
import { dripCatchCloseUp } from '../minigames/drip-catch';
import { idPhotoCloseUp } from '../minigames/id-photo';
import type { SceneApi } from '../scene-api';
import type { Px } from '../walk';
import { hop } from './moves';

/**
 * Scene 2, "Onboarding": HR pops in, hires the blob on the spot and hands over a
 * checklist. Three errands (ID photo, medical, meet your mentor), then HR waits by the
 * exit to stamp him approved. (No shifts yet: those start with his first real shift.)
 *
 * - ID photo: the still pool.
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
          text: 'But work hard, climb the career ladder, and who knows! Probably not you. But who knows!',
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
  addSeepStream(api);
}

/** Where the seep's stream runs into its pool. */
const SEEP_FOOT: Px = seepStream().line.at(-1) ?? [SEEP[0], SEEP[1] + 30];

/**
 * The seep's water, running: a stream down the front of the rock with ripples of light
 * travelling down it, splashing white at each lip, rippling the pool where it lands.
 */
function addSeepStream(api: SceneApi): void {
  const { line, lips } = seepStream();
  const pad = 16;
  const xs = line.map(([x]) => x);
  const ys = line.map(([, y]) => y);
  const [x0, x1] = [Math.min(...xs) - pad, Math.max(...xs) + pad];
  const [y0, y1] = [Math.min(...ys) - pad, Math.max(...ys) + pad];
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  // Painting pixels to the puppet's units (100 px each, centred, y up).
  const unit = ([x, y]: readonly [number, number]): [number, number] => [
    (x - cx) / 100,
    (cy - y) / 100,
  ];
  const pts = line.map(unit);
  const lengths = [0];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1] ?? [0, 0];
    const [bx, by] = pts[i] ?? [0, 0];
    lengths.push((lengths[i - 1] ?? 0) + Math.hypot(bx - ax, by - ay));
  }
  const total = lengths.at(-1) ?? 1;
  /** A point along the stream (0..total), and which way it's going there. */
  const along = (d: number): { at: [number, number]; angle: number } => {
    let i = 1;
    while (i < pts.length - 1 && (lengths[i] ?? 0) < d) i++;
    const [ax, ay] = pts[i - 1] ?? [0, 0];
    const [bx, by] = pts[i] ?? [0, 0];
    const t =
      (d - (lengths[i - 1] ?? 0)) / Math.max(1e-6, (lengths[i] ?? 0) - (lengths[i - 1] ?? 0));
    return {
      at: [ax + (bx - ax) * t, ay + (by - ay) * t],
      angle: Math.atan2(by - ay, bx - ax),
    };
  };
  /** The stream as a ribbon `half` units either side of its line. */
  const ribbon = (half: number): Path2D => {
    const left: [number, number][] = [];
    const right: [number, number][] = [];
    pts.forEach(([x, y], i) => {
      const [ax, ay] = pts[Math.max(0, i - 1)] ?? [x, y];
      const [bx, by] = pts[Math.min(pts.length - 1, i + 1)] ?? [x, y];
      const d = Math.hypot(bx - ax, by - ay) || 1;
      // Thinnest where it wells up, a little fuller lower down.
      const w = half * (0.6 + 0.4 * Math.min(1, i / 12));
      left.push([x - ((by - ay) / d) * w, y + ((bx - ax) / d) * w]);
      right.push([x + ((by - ay) / d) * w, y - ((bx - ax) / d) * w]);
    });
    const p = new Path2D();
    [...left, ...right.reverse()].forEach(([x, y], k) => (k ? p.lineTo(x, y) : p.moveTo(x, y)));
    p.closePath();
    return p;
  };
  const FRAMES = 6;
  const SPACING = 0.26;
  const frames: Drawing[] = Array.from({ length: FRAMES }, (_, f) => (pen) => {
    pen.solid(ribbon(0.05), 'rgba(40, 70, 90, 0.35)', false);
    pen.solid(ribbon(0.032), 'rgba(176, 228, 236, 0.92)', false);
    // Glints of light, travelling down.
    for (let d = (f / FRAMES) * SPACING; d < total; d += SPACING) {
      const { at, angle } = along(d);
      pen.solid(ellipse(at[0], at[1], 0.045, 0.011, angle), 'rgba(255, 255, 255, 0.9)', false);
    }
    // White splashes where it tips over each lip, and foam where it lands.
    lips.map(unit).forEach(([x, y], k) => {
      const puff = 1 + 0.35 * Math.sin(f * 2.1 + k * 1.7);
      pen.solid(ellipse(x - 0.06, y + 0.02, 0.04 * puff, 0.024 * puff), '#f2fbfc', false);
      pen.solid(ellipse(x + 0.07, y + 0.01, 0.03 * puff, 0.02 * puff), '#f2fbfc', false);
    });
    const [fx, fy] = pts.at(-1) ?? [0, 0];
    for (const [dx, r] of [
      [-0.07, 0.028],
      [0.0, 0.036],
      [0.07, 0.026],
    ] as const) {
      const puff = 1 + 0.3 * Math.sin(f * 2.4 + dx * 40);
      pen.solid(ellipse(fx + dx, fy - 0.01, r * puff, r * 0.55 * puff), '#f2fbfc', false);
    }
  });
  // Standing on the rock's front (drawn just in front of it).
  const stream = api.addPuppet(frames, [cx, y1], [x1 - x0, y1 - y0], SEEP[1] + 1);
  let clock = 0;
  let ripple = 0;
  api.onStep((dt) => {
    clock += dt;
    stream.show(Math.floor(clock * 9) % FRAMES);
    ripple -= dt;
    if (ripple <= 0) {
      ripple = 0.6 + Math.random() * 0.4;
      api.water.splash(SEEP_FOOT, 0.35);
    }
  });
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
    standAt: [GARY_ROCK[0], GARY_ROCK[1] - 150],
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
        api.water.splash(SEEP_FOOT, 1);
        await api.say([
          {
            who: 'narrator',
            text: 'A trickle of water, running down every tier. Trickle trickle.',
          },
        ]);
        return;
      }
      await api.say([
        { who: 'narrator', text: 'Trickle trickle. It drips off every ledge on the way down.' },
        { who: 'narrator', text: 'Gary needs every drop.' },
      ]);
      const catcher = dripCatchCloseUp();
      await api.closeUp(catcher.spec);
      if (!catcher.revived()) {
        await api.say([{ who: 'narrator', text: 'Gary is still crunchy. He snores, patiently.' }]);
        return;
      }
      state = 'under-drip';
      await hop(api, dry, underDrip, 0);
      api.water.splash(SEEP_FOOT, 1);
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
    standAt: [GARY_ROCK[0], GARY_ROCK[1] - 150],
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
