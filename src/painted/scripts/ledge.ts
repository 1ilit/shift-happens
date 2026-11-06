import { MICROSCOPE, STAGE_FOOT } from '../../art/scenes/ledge';
import { HR_LOOK } from '../../render/blob/cell-look';
import { LensView } from '../lens-view';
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
  await api.say([
    { who: 'narrator', text: 'The lens swings down. And there you are. All of you.' },
    { who: 'you', text: '!!!', mood: 'surprised' },
    { who: 'hr', text: 'Membrane: intact. Nice and wobbly.' },
    { who: 'hr', text: 'Nucleus: present. Nucleolus: also present. Overachiever.' },
    { who: 'hr', text: 'Contractile vacuole: pumping. That keeps you from popping. Keep it.' },
    { who: 'hr', text: 'Food vacuoles: three. Contents: lunch, lunch, and... a rock?' },
    { who: 'you', text: '...', mood: 'annoyed' },
    { who: 'hr', text: "We'll put that down as 'fibre'." },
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
