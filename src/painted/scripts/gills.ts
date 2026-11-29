import { CURRENT, LAMELLAE, RAKERS } from '../../art/scenes/gills';
import type { SceneApi } from '../scene-api';

/**
 * Inside the gills: the sea is right there, one cell away. Ruby's oxygen gets picked up
 * here (from the lamellae), and there's the rakers (the spam filter) and the current to
 * look at. Back out the way in, to the vein.
 */
let visited = false;

export async function gillsScript(api: SceneApi): Promise<void> {
  const say = (...lines: string[]): Promise<void> =>
    api.say(lines.map((text) => ({ who: 'narrator' as const, text })));

  api.addHotspot({
    id: 'lamellae',
    label: 'The thin plates',
    at: [LAMELLAE[0], LAMELLAE[1] - 160],
    radius: [260, 220],
    standAt: [LAMELLAE[0], 830],
    use: async () => {
      const lines = [
        'Thin plates, stacked up every filament. The sea on one side, the blood on the other.',
        'One cell apart. The oxygen just soaks across.',
      ];
      if (
        api.checklist.isDone('oxygen') ||
        api.holding.has('o2') ||
        !api.checklist.isDone('lineup')
      ) {
        await say(...lines);
        return;
      }
      if (!api.holding.empty) {
        await say('Your pseudopods are full.');
        return;
      }
      api.holding.take('o2', 'A bubble of oxygen');
      await api.say([
        { who: 'narrator', text: lines[1] ?? '' },
        { who: 'narrator', text: 'You hug a bubble of O₂. It fizzes against you.' },
        { who: 'mito', text: '(muffled) Ooh. Is that oxygen? Bring that closer.' },
        { who: 'narrator', text: 'Now: Sales. Back out, and down the branch.' },
      ]);
    },
  });

  let rakes = 0;
  api.addHotspot({
    id: 'rakers',
    label: 'A pale comb',
    at: [RAKERS[0], RAKERS[1] - 60],
    radius: [130, 90],
    standAt: [RAKERS[0], 835],
    use: () => {
      rakes++;
      return say(
        ...(rakes === 1
          ? [
              'The gill rakers. A comb on the arch that catches food before it gets into the gills.',
              'Basically the spam filter. It has caught: a crumb, a crumb, and a leaf. Hm.',
            ]
          : ['Still catching things. Some of them are probably important.']),
      );
    },
  });

  api.addHotspot({
    id: 'current',
    label: 'The water',
    at: CURRENT,
    radius: [260, 160],
    standAt: [CURRENT[0], 840],
    use: () =>
      say(
        'The sea drifts through one way. The blood runs the other way, inside.',
        'Countercurrent. The fish gets nearly all the oxygen out of the water that way.',
        'Most efficient thing in the whole fish. Nobody has ever given it an award.',
      ),
  });

  await api.arrived;
  if (!visited) {
    visited = true;
    await say(
      'Into the gills. The sea is RIGHT there, through a wall one cell thin.',
      'Everything that comes through here leaves with oxygen.',
    );
  }
}
