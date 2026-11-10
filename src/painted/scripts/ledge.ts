import { MICROSCOPE, STAGE_FOOT } from '../../art/scenes/ledge';
import { HR_LOOK } from '../../render/blob/cell-look';
import { audio } from '../../audio/audio';
import { LensView, type LensPart } from '../lens-view';
import type { SceneApi } from '../scene-api';
import type { Px } from '../walk';
import { hop } from './moves';

/** Where HR waits on the ledge. */
const HR_SPOT: Px = [760, 885];
/** Standing on the microscope's stage: a spot over the plate, and how high up it is. */
const STAGE_SPOT: Px = [MICROSCOPE.stage[0] + 30, STAGE_FOOT[1]];
const STAGE_HEIGHT = STAGE_FOOT[1] - MICROSCOPE.stage[1] + 10;

/**
 * The Microscope Ledge: HR's "quick medical". The blob hops onto the stage and sees his
 * own insides through the lens, while HR fills in the form. Ticks "Medical check".
 */
export async function ledgeScript(api: SceneApi): Promise<void> {
  const lens = new LensView(api.overlay);
  api.onDispose(() => lens.dispose());
  const hr = api.addActor(HR_LOOK, HR_SPOT, 7);
  hr.hide();
  hr.lookAt = () => [api.player.pos[0], api.player.pos[1] - 60 - api.player.lift];

  api.addHotspot({
    id: 'microscope',
    label: 'Giant microscope',
    at: [MICROSCOPE.x, MICROSCOPE.baseY - 330],
    radius: [270, 380],
    standAt: STAGE_FOOT,
    use: () =>
      api.checklist.isDone('medical')
        ? api.say([
            { who: 'narrator', text: "You've seen enough of your own insides for one day." },
          ])
        : medical(api, lens, () => hr.pop(false)),
  });
  api.addHotspot({
    id: 'hr',
    cursor: 'talk',
    label: 'HR',
    at: () => [hr.pos[0], hr.pos[1] - 70],
    radius: [70, 90],
    standAt: () => [hr.pos[0] + 150, hr.pos[1]],
    active: () => hr.visible,
    use: () =>
      api.say([{ who: 'hr', text: 'Up on the stage, please! The microscope is right there.' }]),
  });

  await api.arrived;
  if (api.checklist.isDone('medical')) return;
  await api.cutscene(async () => {
    await hr.pop(true);
    await api.say([
      { who: 'hr', text: 'There you are! Medical check, right this way.' },
      { who: 'hr', text: 'Hop up on the stage, please. It only tickles a little.' },
    ]);
  });
}

async function medical(
  api: SceneApi,
  lens: LensView,
  dismissHr: () => Promise<void>,
): Promise<void> {
  const { player } = api;
  await hop(api, player, STAGE_SPOT, STAGE_HEIGHT);
  await api.say([{ who: 'hr', text: "Hold still. Say 'nucleus'." }]);
  lens.show();
  const focused = lens.blurred();
  await api.say([
    { who: 'narrator', text: 'The lens swings down. Everything is a smudge.' },
    { who: 'hr', text: "Ugh, it's all blurry. Be a dear and turn the focus knob?" },
  ]);
  await focused;
  audio.play('click', { pitch: 0.8 });
  await api.say([
    { who: 'narrator', text: 'And there you are. All of you.' },
    { who: 'you', text: '!!!', mood: 'surprised' },
    { who: 'hr', text: 'Lovely. Now point to things for me. It is a test. It is also the form.' },
  ]);
  await exam(api, lens);
  await api.say([
    { who: 'hr', text: 'And this spot here is... empty. Hm.' },
    { who: 'hr', text: 'ENERGY DEPARTMENT: VACANT. Position to be filled.' },
    {
      who: 'hr',
      text: 'Probably by someone small and bossy. Personality: pending. You are all clear!',
    },
  ]);
  lens.hide();
  api.achieve('insides');
  api.checklist.tick('medical');
  await hop(api, player, STAGE_FOOT, 0, STAGE_HEIGHT);
  await api.say([{ who: 'hr', text: 'Back down the crack you go! Chop chop!' }]);
  await dismissHr();
}

/** What HR says when you point at the wrong thing. */
const WRONG: Record<LensPart, string> = {
  nucleus: "That's your nucleus. Head office. Not what I asked, but it's nice to see it's in.",
  pump: "That's your contractile vacuole. It pumps water out so you don't pop. Not what I asked.",
  food: "That's lunch. A chicken leg. Where did you even get a chicken? Chickens don't exist yet.",
  rock: "That's... hm. We'll come back to that.",
  empty: "That's the vacant position. Nobody's there. Yet.",
  mito: "That's Mito. She says hi. She says it bossily.",
  membrane: "That's your membrane. Wobbly. Very on brand. Not what I asked.",
  cytoplasm: "That's cytoplasm. It's mostly what you are. Try something more specific.",
  outside: "That's outside you. Rude, frankly.",
};

/** Three things to point at; a wrong guess gets a comment and another go. */
async function exam(api: SceneApi, lens: LensView): Promise<void> {
  const questions: { want: LensPart; ask: string; hint: string; right: string }[] = [
    {
      want: 'nucleus',
      ask: 'Point to your nucleus. The big purple one. Head office.',
      hint: 'Point to: your nucleus',
      right: 'Nucleus: present. Nucleolus: also present. Overachiever.',
    },
    {
      want: 'pump',
      ask: 'Now your contractile vacuole. The one that fills up and pumps.',
      hint: 'Point to: the contractile vacuole (it pumps)',
      right: "Pumping nicely. That's what keeps you from popping. Keep it.",
    },
    {
      want: 'rock',
      ask: "You've got three lunches in there. One of them is a rock. Which one?",
      hint: 'Point to: the lunch that is a rock',
      right: "That's a rock. We'll put it down as 'fibre'.",
    },
  ];
  let misses = 0;
  for (const q of questions) {
    await api.say([{ who: 'hr', text: q.ask }]);
    for (;;) {
      const part = await lens.pick(q.hint);
      if (part === q.want) {
        audio.play('tick');
        await api.say([{ who: 'hr', text: q.right }]);
        break;
      }
      misses++;
      audio.play('bonk', { volume: 0.5 });
      await api.say([{ who: 'hr', text: WRONG[part] }]);
    }
  }
  if (misses === 0) {
    await api.say([
      { who: 'hr', text: 'Full marks! Nobody gets full marks. I have to report this.' },
    ]);
  }
}
