import { CRACK, GARY_ROCK, POOLS, SEEP } from '../../art/scenes/onboarding';
import { HR_LOOK } from '../../render/blob/cell-look';
import type { Actor } from '../actor';
import type { SceneApi } from '../scene-api';
import type { Px } from '../walk';

/**
 * Scene 2, "Onboarding": HR pops in, hires the blob on the spot and hands over a
 * checklist. Three errands (ID photo, medical, meet your mentor), then HR waits by the
 * exit to stamp him approved.
 *
 * Not built yet: the grazer guarding the still pool, the microscope ledge (the crack
 * stands in for it) and Gary himself (his rock stands in for him).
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
    label: 'HR',
    at: () => [hr.pos[0], hr.pos[1] - 70],
    radius: [70, 90],
    standAt: () => [hr.pos[0] - 150, hr.pos[1] + 10],
    active: () => hr.visible,
    use: () => hrReminder(api),
  });

  // HR pops in as soon as the blob has walked in.
  await api.arrived;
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
      { who: 'hr', text: 'Before you can start, I need three teeny things from you.' },
      { who: 'hr', text: 'An ID photo, a quick medical, and you meet your mentor.' },
      { who: 'hr', text: "Here's your checklist. Don't lose it. You don't have pockets." },
    ]);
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
      standAt: [still.x, still.y - still.ry - 150],
      use: async () => {
        if (api.checklist.isDone('photo')) {
          await api.say([{ who: 'narrator', text: 'Your reflection. Still mid-blink, somehow.' }]);
          return;
        }
        await api.say([
          { who: 'narrator', text: 'The water here is perfectly still.' },
          { who: 'narrator', text: 'A small blue blob looks back at you.' },
          { who: 'you', text: '!', mood: 'happy' },
        ]);
        api.player.character.blink(0.6);
        api.flash();
        await api.wait(0.7);
        api.checklist.tick('photo');
        await api.say([
          { who: 'narrator', text: 'Your ID photo develops in the water. You are mid-blink.' },
          { who: 'hr', text: '(from very far away) Perfect! Very you!' },
        ]);
      },
    });
  }

  // Stand-in until the microscope ledge is built.
  api.addHotspot({
    id: 'crack',
    label: 'Crack in the wall',
    at: [CRACK[0], CRACK[1] - 120],
    radius: [90, 170],
    standAt: CRACK,
    use: async () => {
      if (api.checklist.isDone('medical')) {
        await api.say([
          { who: 'narrator', text: 'A cold draft. Your insides shiver at the memory.' },
        ]);
        return;
      }
      await api.say([
        { who: 'narrator', text: 'A cold draft blows down from the crack.' },
        { who: 'narrator', text: 'Up on a ledge, something big and brass glints.' },
        {
          who: 'narrator',
          text: '(The microscope is coming in the next build. HR waves you through.)',
        },
        { who: 'hr', text: '(from very far away) Nucleus: present. Personality: pending. Next!' },
      ]);
      api.checklist.tick('medical');
    },
  });

  // Stand-in until Gary is built.
  api.addHotspot({
    id: 'gary',
    label: 'Flat rock',
    at: [GARY_ROCK[0], GARY_ROCK[1] - 20],
    radius: [140, 70],
    standAt: [GARY_ROCK[0], GARY_ROCK[1] - 190],
    use: async () => {
      if (api.checklist.isDone('mentor')) {
        await api.say([{ who: 'narrator', text: 'Your mentor naps on. You feel very mentored.' }]);
        return;
      }
      await api.say([
        { who: 'narrator', text: 'A crusty, dried-up little something is curled up on the rock.' },
        { who: 'narrator', text: 'It is snoring. Very, very slowly.' },
        { who: 'narrator', text: '(Gary wakes up in the next build. For now: mentor, met.)' },
      ]);
      api.checklist.tick('mentor');
    },
  });

  api.addHotspot({
    id: 'seep',
    label: 'Dripping rock',
    at: [SEEP[0], SEEP[1] - 110],
    radius: [80, 130],
    standAt: [SEEP[0] - 40, SEEP[1] - 200],
    use: () => api.say([{ who: 'narrator', text: 'Drip. ... ... Drip.' }]),
  });
}
