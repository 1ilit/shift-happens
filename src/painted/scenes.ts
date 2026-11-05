import {
  drawOnboardingLayout,
  ONBOARDING_ENTRY,
  ONBOARDING_LANES,
  ONBOARDING_SIZE,
  POOLS,
} from '../art/scenes/onboarding';
import {
  BIRTH_POINT,
  CHIMNEYS,
  chimneyMouth,
  drawVentLayout,
  VENT_LANES,
  VENT_SIZE,
} from '../art/scenes/vent';
import type { PaintedSceneSpec } from './scene-spec';
import { onboardingScript } from './scripts/onboarding';

/** Scene 1: the dark vent where the blob is born. Safe, dark and lonely. */
export const VENT_SCENE: PaintedSceneSpec = {
  size: VENT_SIZE,
  drawLayout: drawVentLayout,
  lanes: VENT_LANES,
  arrival: { born: BIRTH_POINT },
  exitX: VENT_SIZE.width - 120,
  depth: { backY: 560, frontY: 900 },
  ambient: { sky: 0xb8aee0, ground: 0x3a2c48 },
  glows: CHIMNEYS.map((c) => ({
    at: chimneyMouth(c),
    size: [c.width * 1.3, c.width * 0.7],
    color: 0xffa060,
    bubbles: { count: 6, rise: 300, color: 0xffd9b0 },
    light: { color: 0xff9a5a, intensity: 3.2, distance: 650 },
  })),
  snow: { count: 260, color: 0xdfe4f2 },
};

/** Scene 2: the warm basin where HR hires him. */
export const ONBOARDING_SCENE: PaintedSceneSpec = {
  size: ONBOARDING_SIZE,
  drawLayout: drawOnboardingLayout,
  lanes: ONBOARDING_LANES,
  arrival: ONBOARDING_ENTRY,
  exitX: ONBOARDING_SIZE.width - 120,
  depth: { backY: 520, frontY: 900 },
  ambient: { sky: 0xd8c4c8, ground: 0x4a3a3c },
  glows: [
    ...POOLS.map((p) => ({
      at: [p.x, p.y] as [number, number],
      size: [p.rx * 1.9, p.ry * 2.2] as [number, number],
      color: 0x9a7458,
      ...(p.bubbly ? { bubbles: { count: 8, rise: 140, color: 0xe8fff4 } } : {}),
      light: { color: 0xffc08a, intensity: 2.6, distance: 700 },
    })),
  ],
  snow: { count: 220, color: 0xf0e6dc },
  script: onboardingScript,
};
