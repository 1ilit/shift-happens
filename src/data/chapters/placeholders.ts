import type { ChapterDef } from '../../adventure/types';
import type { FormId } from '../forms';

/**
 * Stand-ins for acts that aren't designed yet: one screen with HR explaining what the
 * act will hold, and a way through to the next cutscene. Keeps the whole game playable.
 */
function placeholder(
  id: string,
  title: string,
  forms: readonly FormId[],
  plan: string,
): ChapterDef {
  return {
    id,
    title,
    startForms: forms,
    start: { screen: 'site', at: { x: -4, z: 1 } },
    screens: [
      {
        id: 'site',
        title,
        walk: [
          { x: -6.3, z: 2.6 },
          { x: 6.3, z: 2.6 },
          { x: 5.9, z: -1.5 },
          { x: -5.9, z: -1.5 },
        ],
        decor: [
          { prop: 'kelp', pos: { x: -5, z: -4 } },
          { prop: 'kelp', pos: { x: 5, z: -4.5 } },
          { prop: 'coral', pos: { x: 3, z: -2.5 } },
          { prop: 'pebble', pos: { x: -2, z: 3 } },
        ],
        hotspots: [
          {
            id: 'hr',
            name: 'HR',
            pos: { x: 0, z: -1.2 },
            visual: { kind: 'character', id: 'hr' },
            solid: 0.5,
            interactions: [
              {
                actions: [
                  {
                    do: 'say',
                    speaker: 'hr',
                    text: 'Pardon our dust! This department is still being built.',
                  },
                  { do: 'say', speaker: 'narrator', text: `PLACEHOLDER. Planned: ${plan}` },
                  {
                    do: 'say',
                    speaker: 'hr',
                    text: 'Head right when you’re ready. Paperwork will follow you.',
                  },
                ],
              },
            ],
          },
        ],
        exits: [
          {
            id: 'next',
            rect: { x0: 5.35, x1: 7, z0: -1.6, z1: 2.6 },
            to: '@complete',
            spawn: { x: 0, z: 0 },
          },
        ],
      },
    ],
  };
}

const ALL: readonly FormId[] = ['amoeba', 'flagellate', 'diatom'];

export const ACT2_TIDE_POOL = placeholder(
  'act2-tide-pool',
  'Act 2 · Probation',
  ['amoeba', 'flagellate'],
  'the tide pool. Tides flood and drain screens, you unlock the heavy Diatom, and Gary makes his debut.',
);
export const ACT3_LEAF = placeholder(
  'act3-leaf',
  'Act 3 · Facilities',
  ALL,
  'inside a leaf. Day and night change who is awake, and you unlock Photosynth to light dark rooms.',
);
export const ACT4_UNDERGROUND = placeholder(
  'act4-underground',
  'Act 4 · IT & Networking',
  ALL,
  'the mycelium underground. Pitch-dark tunnels, fungal "network" routes and the Spore form.',
);
export const ACT5_BLOODSTREAM = placeholder(
  'act5-bloodstream',
  'Act 5 · Security',
  ALL,
  'the bloodstream. You are downsized, immune patrols hunt you, and Big Mac guards the exit.',
);
export const ACT6_REEF = placeholder(
  'act6-reef',
  'Act 6 · Partnerships',
  ALL,
  'the coral reef. Team up with reef creatures and become a Colony to beat Gary for good.',
);
export const ACT7_SURFACE = placeholder(
  'act7-surface',
  'Act 7 · The Corner Office',
  ALL,
  'the surface. A last climb onto land using every form, toward the CEO.',
);
