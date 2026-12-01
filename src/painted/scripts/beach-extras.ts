import { audio } from '../../audio/audio';
import { LILIES, MOULT, PLANTS_SPOT, TIDE_POOL, TRACKS } from '../../art/scenes/beach';
import {
  DUNK_BLOWHOLE,
  DUNK_BOX,
  DUNK_SCALE,
  dunkDrawing,
  dunkFoamDrawing,
  FOAM_BOX,
  LILIES_BOX,
  liliesDrawing,
  MOULT_BOX,
  moultDrawing,
  PLANTS_BOX,
  plantsDrawing,
  SPOUT_BOX,
  spoutDrawing,
  TRILO_BOX,
  triloDrawing,
} from '../../art/scenes/beach-critters';
import type { SceneApi } from '../scene-api';
import type { Px } from '../walk';
import { bouncy, narrate } from './puppetry';

/**
 * Things to find on the beach, off the main path. None of it is needed to finish the act;
 * each is a real Devonian thing dressed up as office life.
 *
 * - Trilo, a trilobite in the rock pool (rolls into a ball when poked).
 * - The first land plants up on the dune, and Millie, a millipede: the first remote worker.
 * - Footprints coming out of the sea, older than Tik's walk: somebody launched first.
 * - Sea lilies: animals that look like flowers (a rebrand).
 * - A sea scorpion's empty moult (new quarter, new me).
 * - Dunkleosteus, out at sea: Mergers and Acquisitions.
 */
export function addBeachExtras(api: SceneApi, tikAshore: () => boolean): void {
  addTrilo(api);
  addPlants(api);
  addTracks(api, tikAshore);
  addLilies(api);
  addMoult(api);
  addDunk(api);
}

function addTrilo(api: SceneApi): void {
  const at: Px = [TIDE_POOL[0] + 10, TIDE_POOL[1] + 8];
  const puppet = api.addPuppet([triloDrawing(false), triloDrawing(true)], at, TRILO_BOX);
  const { bump } = bouncy(api, puppet);
  let curled = 0;
  api.onStep((dt) => {
    if (curled <= 0) return;
    curled -= dt;
    if (curled <= 0) {
      puppet.show(0);
      bump();
    }
  });
  const curl = (): void => {
    if (curled <= 0) audio.play('squeak', { pitch: 1.6, volume: 0.5 });
    curled = 3;
    puppet.show(1);
    bump();
    api.water.splash([at[0], at[1] - 10], 0.6);
  };
  api.addPoke({ at: [at[0], at[1] - 30], radius: [60, 36], poke: curl });
  let talks = 0;
  api.addHotspot({
    id: 'trilo',
    cursor: 'talk',
    label: 'Trilo (Trilobite)',
    at: [at[0], at[1] - 30],
    radius: [60, 36],
    standAt: [TIDE_POOL[0] - 170, TIDE_POOL[1] + 4],
    use: async () => {
      talks++;
      if (talks === 1) {
        await api.say([
          { who: 'trilo', text: 'Oh! Hi. Trilo. Trilobite. I have been with the company a while.' },
          { who: 'trilo', text: 'A hundred and fifty million years. Never promoted. Never fired.' },
          {
            who: 'trilo',
            text: 'The trick is: when management walks past, you roll up and look like a rock.',
          },
        ]);
        return;
      }
      await api.say([{ who: 'trilo', text: 'Shh. Rock mode.' }]);
      curl();
    },
  });
}

function addPlants(api: SceneApi): void {
  const puppet = api.addPuppet(
    [plantsDrawing(false), plantsDrawing(true)],
    PLANTS_SPOT,
    PLANTS_BOX,
  );
  const { bump } = bouncy(api, puppet, 0.02);
  let peek = 0;
  let met = false;
  api.onStep((dt) => {
    if (peek <= 0 || met) return;
    peek -= dt;
    if (peek <= 0) puppet.show(0);
  });
  api.addPoke({
    at: [PLANTS_SPOT[0], PLANTS_SPOT[1] - 100],
    radius: [130, 100],
    poke: () => {
      bump();
      audio.play('tap', { pitch: 0.8, volume: 0.5 });
      if (met) return;
      peek = 1.4;
      puppet.show(1);
    },
  });
  api.addHotspot({
    id: 'plants',
    label: 'Green sticks',
    at: [PLANTS_SPOT[0], PLANTS_SPOT[1] - 100],
    radius: [130, 100],
    standAt: [PLANTS_SPOT[0] - 110, PLANTS_SPOT[1] + 50],
    use: async () => {
      if (met) {
        await api.say([
          {
            who: 'millie',
            text: 'Still here! Still remote! Nobody has checked on me in ten million years.',
          },
        ]);
        return;
      }
      await narrate(
        api,
        'The first plants on land. No leaves, no flowers. Green sticks, forking.',
        'They moved up here before anybody. Early adopters.',
      );
      met = true;
      puppet.show(1);
      bump();
      audio.play('boing', { pitch: 1.6, volume: 0.5 });
      await api.say([
        { who: 'millie', text: 'Oh! A visitor! Hi! Millie. Millipede.' },
        { who: 'millie', text: 'One of the first animals to live on land. Fully remote!' },
        {
          who: 'millie',
          text: 'No meetings. No commute. No sea. I eat the plants. The plants do not mind.',
        },
        { who: 'you', text: '...', mood: 'happy' },
      ]);
    },
  });
}

function addTracks(api: SceneApi, tikAshore: () => boolean): void {
  const mid = TRACKS[Math.floor(TRACKS.length / 2)] ?? [3220, 660];
  api.addHotspot({
    id: 'tracks',
    label: 'Footprints',
    at: [mid[0], mid[1]],
    radius: [110, 60],
    standAt: [mid[0] - 20, 830],
    use: async () => {
      await narrate(
        api,
        'Footprints. Little ones, with toes, walking up out of the sea.',
        'Somebody already did it. Somebody launched first.',
      );
      await narrate(
        api,
        tikAshore()
          ? 'Tik says they are his. They are a good ten million years older than Tik.'
          : 'Maybe do not mention this to Tik.',
      );
    },
  });
}

function addLilies(api: SceneApi): void {
  const puppet = api.addPuppet([liliesDrawing], LILIES, LILIES_BOX);
  const { bump } = bouncy(api, puppet, 0.04);
  api.addPoke({
    at: [LILIES[0], LILIES[1] - 130],
    radius: [110, 120],
    poke: () => {
      bump();
      audio.play('plop', { pitch: 1.2, volume: 0.4 });
      api.water.splash([LILIES[0], LILIES[1] - 10], 0.5);
    },
  });
  api.addHotspot({
    id: 'lilies',
    label: 'Sea lilies',
    at: [LILIES[0], LILIES[1] - 130],
    radius: [110, 120],
    standAt: [LILIES[0], 830],
    use: () =>
      narrate(
        api,
        'Sea lilies. They look like flowers on stalks.',
        'They are animals. Starfish, basically, on a stick. A rebrand.',
      ),
  });
}

function addMoult(api: SceneApi): void {
  const puppet = api.addPuppet([moultDrawing], MOULT, MOULT_BOX);
  const { bump } = bouncy(api, puppet);
  api.addPoke({
    at: [MOULT[0], MOULT[1] - 40],
    radius: [110, 50],
    poke: () => {
      bump();
      audio.play('tap', { pitch: 1.5, volume: 0.6 });
    },
  });
  api.addHotspot({
    id: 'moult',
    label: 'An empty shell',
    at: [MOULT[0], MOULT[1] - 40],
    radius: [110, 50],
    standAt: [MOULT[0] - 40, 900],
    use: () =>
      narrate(
        api,
        'An empty suit of armour. Head, legs, tail spike. Nobody in it.',
        'A sea scorpion grew too big for it, climbed out, and walked off. New quarter, new me.',
      ),
  });
}

/**
 * Dunkleosteus cruising along out past the sandbar: surfaces for a while, spouting now
 * and then, sinks, comes up somewhere else. Poke it and it snaps.
 */
function addDunk(api: SceneApi): void {
  const Y = 470;
  const puppet = api.addPuppet([dunkDrawing(false), dunkDrawing(true)], [600, Y], DUNK_BOX, Y);
  const spout = api.addPuppet([spoutDrawing], [600, Y], SPOUT_BOX, Y - 1);
  const foam = api.addPuppet([dunkFoamDrawing], [600, Y + 6], FOAM_BOX, Y + 1);
  foam.scale(DUNK_SCALE, DUNK_SCALE);
  let x = 600;
  let dir = 1;
  let t = 0;
  let snap = 0;
  const up = (): boolean => t % 22 < 15;
  api.onStep((dt) => {
    t += dt;
    x += dir * 40 * dt;
    if (x > 2600 || x < 300) dir = -dir;
    puppet.moveTo([x, Y]);
    // Rising out of the water and sinking back down under it.
    const phase = t % 22;
    const rise = Math.min(1, phase / 1.5, Math.max(0, (15 - phase) / 1.5));
    puppet.visible = rise > 0.02;
    puppet.scale(dir * DUNK_SCALE, DUNK_SCALE);
    puppet.sink(1 - rise);
    foam.visible = puppet.visible;
    foam.moveTo([x, Y + 6]);
    foam.scale(dir * DUNK_SCALE * (0.6 + rise * 0.4), DUNK_SCALE);
    // A spout every few seconds while it's up: shoots up, hangs, falls back.
    const s = (phase - 2) % 4.5;
    const gush = rise >= 1 && s >= 0 && s < 1.4 ? Math.sin((s / 1.4) * Math.PI) : 0;
    if (gush > 0 && s < dt * 1.5) audio.play('slurp', { pitch: 1.6, volume: 0.3 });
    spout.visible = gush > 0.02;
    spout.moveTo([x + dir * DUNK_BLOWHOLE[0] * DUNK_SCALE, Y - DUNK_BLOWHOLE[1] * DUNK_SCALE]);
    spout.scale(1 + (1 - gush) * 0.3, Math.max(0.02, gush));
    if (snap > 0) {
      snap -= dt;
      if (snap <= 0) puppet.show(0);
    }
  });
  api.addPoke({
    at: () => [x, Y - 80],
    radius: [170, 90],
    active: up,
    poke: () => {
      snap = 0.5;
      puppet.show(1);
      audio.play('snap', { pitch: 0.5, volume: 0.8 });
    },
  });
  api.addHotspot({
    id: 'dunk',
    label: 'Something out at sea',
    at: () => [x, Y - 80],
    radius: [170, 90],
    active: up,
    standAt: () => [Math.max(300, Math.min(2600, x)), 830],
    use: () =>
      narrate(
        api,
        'Dunkleosteus. The biggest thing alive. Armour plates for a head, blades of bone for teeth.',
        'It is a fish. Fish do not spout. Nobody has told it.',
      ),
  });
}
