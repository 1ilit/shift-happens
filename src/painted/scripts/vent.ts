import { CHIMNEYS } from '../../art/scenes/vent';
import { FINE_LOOK } from '../../render/blob/cell-look';
import type { SceneApi } from '../scene-api';
import { dayCard } from '../shift';

/**
 * Scene 1, the Vent: the blob is born, alone in the dark. Almost alone: tucked right
 * beside the hottest chimney sits one very small, very calm cell.
 */
export async function ventScript(api: SceneApi): Promise<void> {
  const chimney = CHIMNEYS[2];
  if (chimney) {
    const spot: [number, number] = [chimney.x + 95, chimney.y + 30];
    const calm = api.addActor(FINE_LOOK, spot, 61);
    calm.facing = -1;
    calm.restMood = 'happy';
    calm.character.setMood('happy');
    let visits = 0;
    api.addHotspot({
      id: 'fine',
      cursor: 'talk',
      label: 'Tiny cell',
      at: () => [calm.pos[0], calm.pos[1] - 40],
      radius: [55, 50],
      standAt: [spot[0] + 40, spot[1] + 170],
      use: async () => {
        visits++;
        if (visits > 1) {
          await api.say([{ who: 'narrator', text: 'It is still fine. Everything is fine.' }]);
          return;
        }
        await api.say([
          {
            who: 'narrator',
            text: 'A very small cell, sitting right up against the boiling vent.',
          },
          { who: 'narrator', text: 'Everything around it is extremely hot.' },
          { who: 'narrator', text: 'It sips the boiling water and smiles at you.' },
          { who: 'narrator', text: '"This is fine."' },
        ]);
        api.achieve('fine');
      },
    });
  }

  await api.arrived;
  api.achieve('born');
  await api.card(...dayCard(0, 'Act 1 · Onboarding'));
  await glimpseTheLight(api);
}

/** Where the light shows, far above: a faint warm column, in the dark just ahead of him. */
const LIGHT: [number, number] = [600, 560];

/**
 * The first thing he ever wants: just after he's born, a faint warm light shimmers far
 * above, for a moment. He doesn't know what it is. He wants to see it.
 */
async function glimpseTheLight(api: SceneApi): Promise<void> {
  const { player } = api;
  const glow = api.addGlow(LIGHT, [260, 1100], 0xfff4c4);
  let t = 0;
  let strength = 0;
  let target = 0;
  api.onStep((dt) => {
    t += dt;
    strength += (target - strength) * Math.min(1, dt * 1.5);
    glow.set(strength * (0.8 + Math.sin(t * 1.3) * 0.2));
  });
  api.addHotspot({
    id: 'light',
    label: 'The light',
    at: [LIGHT[0], LIGHT[1] - 250],
    radius: [160, 220],
    standAt: [LIGHT[0], 770],
    active: () => target > 0,
    use: () =>
      api.say([
        { who: 'narrator', text: 'Far, far above. Warm and gold.' },
        { who: 'narrator', text: 'Much too far up to reach. For now.' },
      ]),
  });

  await api.wait(1.2);
  await api.cutscene(async () => {
    target = 0.8;
    const look = player.lookAt;
    player.lookAt = () => [LIGHT[0], LIGHT[1] - 400];
    await api.wait(1.4);
    player.character.setMood('surprised');
    await api.say([
      { who: 'narrator', text: 'Far, far above you, something glimmers.' },
      { who: 'narrator', text: 'Warm. Gold. Nothing down here is gold.' },
      { who: 'you', text: '...!', mood: 'surprised' },
      {
        who: 'narrator',
        text: 'You have no idea what it is. You have been alive for nine seconds.',
      },
      { who: 'narrator', text: 'You want to see it more than anything.' },
    ]);
    api.career.stamp('wish');
    player.lookAt = look;
    target = 0.4;
  });
}
