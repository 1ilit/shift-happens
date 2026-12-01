import type { Px } from './walk';
import {
  GILLS_ENTRY,
  GILLS_LANES,
  GILLS_SIZE,
  LAMELLAE,
  drawGillsLayout,
} from '../art/scenes/gills';
import { gillsScript } from './scripts/gills';
import {
  HEART_ENTRY,
  HEART_LANES,
  HEART_SIZE,
  HEART_SPOTS,
  drawHeartLayout,
} from '../art/scenes/heart';
import { heartScript } from './scripts/heart';
import {
  drawRealtyLayout,
  REALTY_ENTRY,
  REALTY_LANES,
  REALTY_SIZE,
  SKYLIGHT,
} from '../art/scenes/realty';
import { realtyScript } from './scripts/realty';
import {
  drawOnboardingLayout,
  ONBOARDING_ENTRY,
  ONBOARDING_LANES,
  ONBOARDING_SIZE,
  POOLS,
  SEEP,
} from '../art/scenes/onboarding';
import {
  BIRTH_POINT,
  CHIMNEYS,
  chimneyMouth,
  drawVentLayout,
  VENT_LANES,
  VENT_SIZE,
} from '../art/scenes/vent';
import {
  drawLedgeLayout,
  LEDGE_ENTRY,
  LEDGE_LANES,
  LEDGE_SIZE,
  MICROSCOPE_EYEPIECE,
} from '../art/scenes/ledge';
import {
  drawOfficeLayout,
  OFFICE_ENTRY,
  OFFICE_LANES,
  OFFICE_SIZE,
  VENTS,
} from '../art/scenes/office';
import {
  BREAK,
  BREAKROOM_ENTRY,
  BREAKROOM_LANES,
  BREAKROOM_SIZE,
  drawBreakroomLayout,
} from '../art/scenes/breakroom';
import {
  drawTidepoolLayout,
  SUN,
  SUN_ROCK,
  TIDEPOOL_ENTRY,
  TIDEPOOL_LANES,
  TIDEPOOL_SIZE,
} from '../art/scenes/tidepool';
import {
  AIR_POCKET,
  DEWDROP,
  drawLeafLayout,
  drawLobbyLayout,
  GREEN_ENERGY,
  LEAF_ENTRY,
  LEAF_LANES,
  LEAF_SIZE,
  LOBBY_ENTRY,
  LOBBY_LANES,
  LOBBY_SIZE,
} from '../art/scenes/leaf';
import {
  CANOPY_ENTRY,
  CANOPY_LANES,
  CANOPY_SIZE,
  CANOPY_SUN,
  drawCanopyLayout,
} from '../art/scenes/canopy';
import {
  BLOOD_ENTRY,
  BLOOD_LANES,
  BLOOD_SIZE,
  CHECKPOINT,
  drawBloodLayout,
  GILLS,
  HEART,
} from '../art/scenes/blood';
import {
  BEACH_ENTRY,
  BEACH_LANES,
  BEACH_SIZE,
  drawBeachLayout,
  STROMATOLITE,
  TIDE_POOL,
  TIDE_POOL_R,
} from '../art/scenes/beach';
import type { PaintedSceneSpec } from './scene-spec';
import { bloodScript } from './scripts/blood';
import { beachScript } from './scripts/beach';
import { cornerScript } from './scripts/corner';
import { CORNER_ENTRY, CORNER_LANES, CORNER_SIZE, drawCornerLayout } from '../art/scenes/corner';
import { leafScript } from './scripts/leaf';
import { leafLobbyScript } from './scripts/leaf-lobby';
import { canopyScript } from './scripts/canopy';
import { tidepoolScript } from './scripts/tidepool';
import { breakroomScript } from './scripts/breakroom';
import { ledgeScript } from './scripts/ledge';
import { officeScript } from './scripts/office';
import { ventScript } from './scripts/vent';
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
  music: 'vent',
  script: ventScript,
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
  music: 'onboarding',
  waters: [
    ...POOLS.map((p) => ({
      at: [p.x, p.y] as Px,
      rx: p.rx * 0.94,
      ry: p.ry * 0.9,
      color: p.bubbly ? 0xc8e4c8 : 0x9fd8e0,
      fizz: p.bubbly ? 2.2 : 0,
    })),
    { at: [SEEP[0] - 8, SEEP[1] + 14] as Px, rx: 124, ry: 30, reflect: false },
  ],
  script: onboardingScript,
};

/** Side area of Scene 2, up through the crack: the giant brass microscope. */
export const LEDGE_SCENE: PaintedSceneSpec = {
  size: LEDGE_SIZE,
  drawLayout: drawLedgeLayout,
  lanes: LEDGE_LANES,
  arrival: LEDGE_ENTRY,
  // Back out through the crack, off the left edge.
  exitX: 40,
  exitSide: 'left',
  depth: { backY: 700, frontY: 960 },
  ambient: { sky: 0xb8c8e0, ground: 0x2c2438 },
  glows: [
    // Cold light on the eyepiece.
    {
      at: MICROSCOPE_EYEPIECE,
      size: [90, 50],
      color: 0x8fb4d8,
      light: { color: 0xbfd6f0, intensity: 2.4, distance: 900 },
    },
  ],
  snow: { count: 90, color: 0xdfe6f2 },
  music: 'ledge',
  script: ledgeScript,
};

/** Scene 3: the office floor, the Recruiter, and Mito. */
export const OFFICE_SCENE: PaintedSceneSpec = {
  size: OFFICE_SIZE,
  drawLayout: drawOfficeLayout,
  lanes: OFFICE_LANES,
  arrival: OFFICE_ENTRY,
  exitX: OFFICE_SIZE.width - 120,
  depth: { backY: 560, frontY: 920 },
  ambient: { sky: 0xe6d0c8, ground: 0x4c3a3e },
  // Each vent warms whatever walks near it (the eruptions themselves are scripted).
  glows: VENTS.map((at) => ({
    at,
    size: [150, 70] as [number, number],
    color: 0xb06a40,
    light: { color: 0xffa060, intensity: 2.2, distance: 600 },
  })),
  snow: { count: 200, color: 0xf2e6dc },
  music: 'office',
  script: officeScript,
};

/** Side area of Scene 3, through the doorway: the break room. */
export const BREAKROOM_SCENE: PaintedSceneSpec = {
  size: BREAKROOM_SIZE,
  drawLayout: drawBreakroomLayout,
  lanes: BREAKROOM_LANES,
  arrival: BREAKROOM_ENTRY,
  // Back out through the doorway, off the left edge.
  exitX: 40,
  exitSide: 'left',
  depth: { backY: 640, frontY: 960 },
  ambient: { sky: 0xf2dcc0, ground: 0x4a3a3c },
  glows: [
    {
      at: BREAK.lamp,
      size: [160, 120],
      color: 0xb08a40,
      light: { color: 0xffd890, intensity: 2.4, distance: 1100 },
    },
  ],
  snow: { count: 60, color: 0xf2e6dc },
  music: 'breakroom',
  script: breakroomScript,
};

/** Side area of Scene 4, behind the sea lettuce: Shell Realty's cave office. */
export const REALTY_SCENE: PaintedSceneSpec = {
  size: REALTY_SIZE,
  drawLayout: drawRealtyLayout,
  lanes: REALTY_LANES,
  arrival: REALTY_ENTRY,
  // Back out through the lettuce, off the left edge.
  exitX: 40,
  exitSide: 'left',
  depth: { backY: 640, frontY: 960 },
  ambient: { sky: 0xd8f0e0, ground: 0x3a3a60 },
  glows: [
    {
      at: [SKYLIGHT[0], 700],
      size: [300, 600],
      color: 0x6a6a40,
      light: { color: 0xfff0c0, intensity: 1.6, distance: 900 },
    },
  ],
  snow: { count: 50, color: 0xe6f6ee },
  music: 'tidepool',
  script: realtyScript,
};

/** Scene 4 (Act 2): the sunny tide pool, Facilities' lobby. The sun, a blur overhead. */
export const TIDEPOOL_SCENE: PaintedSceneSpec = {
  size: TIDEPOOL_SIZE,
  drawLayout: drawTidepoolLayout,
  lanes: TIDEPOOL_LANES,
  arrival: TIDEPOOL_ENTRY,
  exitX: TIDEPOOL_SIZE.width - 120,
  cameraAnchor: 0.82,
  depth: { backY: 520, frontY: 920 },
  ambient: { sky: 0xe6f0ff, ground: 0x5a5a88 },
  glows: [
    // Sunbeams slanting down through the water (kept up above the path).
    ...[
      [SUN[0] - 520, 470, 260],
      [SUN[0] - 60, 450, 320],
      [SUN[0] + 420, 470, 240],
      [900, 470, 220],
    ].map(([x, y, wd]) => ({
      at: [x ?? 0, y ?? 0] as [number, number],
      size: [wd ?? 200, 900] as [number, number],
      color: 0x8a7a50,
    })),
    {
      at: [SUN_ROCK[0], SUN_ROCK[1] - 40] as [number, number],
      size: [260, 300] as [number, number],
      color: 0x6a5a30,
      light: { color: 0xfff0c0, intensity: 2.2, distance: 700 },
    },
  ],
  snow: { count: 120, color: 0xffffff },
  music: 'tidepool',
  script: tidepoolScript,
};

/** Scene 5 (Act 2): the leaf's underside, out in the water; the stoma's the way in. */
export const LEAF_LOBBY_SCENE: PaintedSceneSpec = {
  size: LOBBY_SIZE,
  drawLayout: drawLobbyLayout,
  lanes: LOBBY_LANES,
  arrival: LOBBY_ENTRY,
  exitX: LOBBY_SIZE.width - 60,
  depth: { backY: 560, frontY: 920 },
  ambient: { sky: 0xf4ffd8, ground: 0x7a9a58 },
  glows: [],
  snow: { count: 60, color: 0xf8ffd8 },
  music: 'leaf',
  waters: [{ at: [DEWDROP[0], DEWDROP[1] - 40], rx: 104, ry: 114, kind: 'drop', color: 0xc8f0e8 }],
  script: leafLobbyScript,
};

/** Scene 6 (Act 2): inside the leaf. Green-gold light everywhere; cubicles of palisade cells. */
export const LEAF_SCENE: PaintedSceneSpec = {
  size: LEAF_SIZE,
  drawLayout: drawLeafLayout,
  lanes: LEAF_LANES,
  arrival: LEAF_ENTRY,
  exitX: LEAF_SIZE.width - 120,
  depth: { backY: 560, frontY: 920 },
  ambient: { sky: 0xf4ffd8, ground: 0x7a9a58 },
  glows: [
    // Light pouring down from the cuticle, between the cubicles (kept above the floor).
    ...[300, 1100, 1900, 2600, 3300].map((x) => ({
      at: [x, 520] as [number, number],
      size: [200, 800] as [number, number],
      color: 0x6a7a30,
    })),
    {
      at: [GREEN_ENERGY[0], GREEN_ENERGY[1] - 40] as [number, number],
      size: [260, 320] as [number, number],
      color: 0x5a7a20,
      light: { color: 0xf4ffc0, intensity: 2, distance: 700 },
    },
    {
      at: [AIR_POCKET[0], AIR_POCKET[1] - 10] as [number, number],
      size: [200, 120] as [number, number],
      color: 0x304a40,
      bubbles: { count: 8, rise: 120, color: 0xffffff },
    },
  ],
  snow: { count: 90, color: 0xf8ffd8 },
  // At night the green goes deep blue-green; only Lumi glows.
  night: { tint: 0x587898, sky: 0x4a6a90, ground: 0x18302a },
  music: 'leaf',
  script: leafScript,
};

/** Side area of Scene 5, up the xylem: the cuticle, the glass ceiling, the sun behind it. */
export const CANOPY_SCENE: PaintedSceneSpec = {
  size: CANOPY_SIZE,
  drawLayout: drawCanopyLayout,
  lanes: CANOPY_LANES,
  arrival: CANOPY_ENTRY,
  exitX: 60,
  exitSide: 'left',
  depth: { backY: 700, frontY: 960 },
  ambient: { sky: 0xfff4d0, ground: 0x8aa868 },
  glows: [
    {
      at: [CANOPY_SUN[0], 640] as [number, number],
      size: [700, 900] as [number, number],
      color: 0x8a7a40,
      light: { color: 0xfff0c0, intensity: 2.6, distance: 1200 },
    },
  ],
  snow: { count: 60, color: 0xffffff },
  music: 'canopy',
  script: canopyScript,
};

/** Scene 7 (Act 3): inside the fish's bloodstream. Warm, red, pulsing; Security. */
export const BLOOD_SCENE: PaintedSceneSpec = {
  size: BLOOD_SIZE,
  drawLayout: drawBloodLayout,
  lanes: BLOOD_LANES,
  arrival: BLOOD_ENTRY,
  exitX: BLOOD_SIZE.width - 120,
  depth: { backY: 560, frontY: 940 },
  ambient: { sky: 0xffd8d0, ground: 0x8a3a4a },
  glows: [
    {
      at: [HEART[0], HEART[1] + 30] as [number, number],
      size: [320, 180] as [number, number],
      color: 0x6a1a2a,
      light: { color: 0xffb0a0, intensity: 1.6, distance: 700 },
    },
    {
      at: [GILLS[0], GILLS[1] - 120] as [number, number],
      size: [220, 260] as [number, number],
      color: 0x1a4a52,
      light: { color: 0xb0f0e8, intensity: 1.0, distance: 400 },
      bubbles: { count: 10, rise: 160, color: 0xeafcff },
    },
    {
      at: [CHECKPOINT[0], CHECKPOINT[1] - 160] as [number, number],
      size: [300, 260] as [number, number],
      color: 0x3a2a50,
      light: { color: 0xe0d0ff, intensity: 1.4, distance: 600 },
    },
  ],
  night: { tint: 0x5a4a7a, sky: 0x8a7ab0, ground: 0x3a2040 },
  snow: { count: 140, color: 0xff9a9a },
  music: 'blood',
  script: bloodScript,
};

/** Side area of Act 3, up from the vein: inside the fish's heart, four chambers in a row. */
export const HEART_SCENE: PaintedSceneSpec = {
  size: HEART_SIZE,
  drawLayout: drawHeartLayout,
  lanes: HEART_LANES,
  arrival: HEART_ENTRY,
  // Back out the way in, to the vein (the bulbus's far end leads on to the gills).
  exitX: 40,
  exitSide: 'left',
  depth: { backY: 640, frontY: 950 },
  ambient: { sky: 0xffc8c0, ground: 0x7a2a3a },
  glows: [
    {
      at: [HEART_SPOTS.bulbus[0] + 160, 560] as [number, number],
      size: [420, 360] as [number, number],
      color: 0x1a4a4a,
      light: { color: 0xb0f0e8, intensity: 1.1, distance: 600 },
    },
  ],
  night: { tint: 0x6a4a7a, sky: 0x8a7ab0, ground: 0x3a2040 },
  snow: { count: 80, color: 0xff9a9a },
  music: 'blood',
  script: heartScript,
};

/** Side area of Act 3, through the gill window: inside the gills, the sea one cell away. */
export const GILLS_SCENE: PaintedSceneSpec = {
  size: GILLS_SIZE,
  drawLayout: drawGillsLayout,
  lanes: GILLS_LANES,
  arrival: GILLS_ENTRY,
  // Back out the way in, to the vein.
  exitX: 40,
  exitSide: 'left',
  depth: { backY: 640, frontY: 950 },
  ambient: { sky: 0xe0fff8, ground: 0x7a3a44 },
  glows: [
    {
      at: [LAMELLAE[0], LAMELLAE[1]] as [number, number],
      size: [700, 500] as [number, number],
      color: 0x1a4a4a,
      light: { color: 0xc8fff0, intensity: 1.3, distance: 900 },
      bubbles: { count: 26, rise: 200, color: 0xf0ffff },
    },
  ],
  night: { tint: 0x4a6a8a, sky: 0x6a8ab0, ground: 0x2a2040 },
  snow: { count: 70, color: 0xf0ffff },
  music: 'blood',
  script: gillsScript,
};

/** Scene 8 (Act 4): the beach, the sky, and the corner office. */
export const BEACH_SCENE: PaintedSceneSpec = {
  size: BEACH_SIZE,
  drawLayout: drawBeachLayout,
  lanes: BEACH_LANES,
  arrival: BEACH_ENTRY,
  exitX: BEACH_SIZE.width - 60,
  depth: { backY: 560, frontY: 940 },
  ambient: { sky: 0xfff6e8, ground: 0xb08a60 },
  waters: [
    { at: TIDE_POOL, rx: TIDE_POOL_R[0], ry: TIDE_POOL_R[1], color: 0xc8f4e4, reflect: false },
  ],
  // No marine snow up here: just a few flecks of sea spray.
  snow: { count: 8, color: 0xffffff },
  glows: [
    {
      at: [STROMATOLITE[0], STROMATOLITE[1] - 260] as [number, number],
      size: [500, 500] as [number, number],
      color: 0x3a3428,
      light: { color: 0xfff0d8, intensity: 1.4, distance: 800 },
    },
  ],
  music: 'beach',
  script: beachScript,
};

/** Side area of Act 4, through the stromatolite's door: inside the corner office. */
export const CORNER_SCENE: PaintedSceneSpec = {
  size: CORNER_SIZE,
  drawLayout: drawCornerLayout,
  lanes: CORNER_LANES,
  arrival: CORNER_ENTRY,
  // Back out through the door, off the left edge.
  exitX: 40,
  exitSide: 'left',
  depth: { backY: 700, frontY: 960 },
  ambient: { sky: 0xfff0d8, ground: 0xb07850 },
  glows: [
    {
      at: [CORNER_SIZE.width / 2, 60] as [number, number],
      size: [500, 200] as [number, number],
      color: 0x3a5a40,
      light: { color: 0xd8ffd8, intensity: 1.6, distance: 1200 },
    },
  ],
  // A few motes drifting in the light from the top.
  snow: { count: 24, color: 0xf6f0d8 },
  music: 'beach',
  script: cornerScript,
};

/** Every scene, by name. */
export const SCENES = {
  vent: VENT_SCENE,
  onboarding: ONBOARDING_SCENE,
  ledge: LEDGE_SCENE,
  office: OFFICE_SCENE,
  breakroom: BREAKROOM_SCENE,
  tidepool: TIDEPOOL_SCENE,
  realty: REALTY_SCENE,
  leaflobby: LEAF_LOBBY_SCENE,
  leaf: LEAF_SCENE,
  canopy: CANOPY_SCENE,
  blood: BLOOD_SCENE,
  heart: HEART_SCENE,
  gills: GILLS_SCENE,
  beach: BEACH_SCENE,
  corner: CORNER_SCENE,
} as const satisfies Record<string, PaintedSceneSpec>;

export type SceneId = keyof typeof SCENES;
