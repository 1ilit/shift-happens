import { CHIMNEYS } from '../../art/scenes/vent';
import { FINE_LOOK } from '../../render/blob/cell-look';
import type { SceneApi } from '../scene-api';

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
}
