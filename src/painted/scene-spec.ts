import type { TrackId } from '../audio/music';
import type { Layout, Size } from '../art/scenes/kit';
import type { Lane } from '../art/scenes/paths';
import type { SceneApi } from './scene-api';
import type { DripSpec, WaterSpec } from './water';
import type { Px } from './walk';

/**
 * Everything that makes one painted scene what it is: the drawing, where you can walk,
 * how you arrive and leave, and its light and atmosphere. `PaintedScene` plays any of them.
 */
export interface PaintedSceneSpec {
  size: Size;
  /** Draws the scene's layout (run once, then pencilled). */
  drawLayout(): Layout;
  lanes: readonly Lane[];
  /**
   * How the blob arrives: born on the spot (scene 1), or walking in from off-screen
   * to a point (every scene after).
   */
  arrival: { born: Px } | { from: Px; to: Px };
  /** Walking past this x (painting pixels) leaves the scene: to the right, unless `exitSide` says left. */
  exitX: number;
  exitSide?: 'left' | 'right';
  /**
   * In scenes taller than the view: how far down the view the blob sits (0 top, 1 bottom).
   * Higher keeps more of the top in view while he's on the upper paths.
   */
  cameraAnchor?: number;
  /** Depth cue: the blob is smaller at `backY` and full size at `frontY`. */
  depth: { backY: number; frontY: number };
  /** Hemisphere light colours on the blob, sky above and ground below. */
  ambient: { sky: number; ground: number };
  /**
   * Soft pulsing glows (lit spots), each with an optional light on the blob. They draw
   * over everything, so keep them where the blob can't walk.
   */
  glows: readonly Glow[];
  /**
   * The night shift's look: what the drawing is multiplied by, and the characters' sky
   * and ground light. Defaults to a deep blue night.
   */
  night?: { tint: number; sky: number; ground: number };
  /** The background music while here. */
  music?: TrackId;
  /** Drifting specks in the water. */
  snow: { count: number; color: number };
  /** Pools and drops that mirror and ripple (see water.ts). */
  waters?: readonly WaterSpec[];
  /** Rocks (or leaves) that drip, every so often or when poked. */
  drips?: readonly DripSpec[];
  /** What happens in the scene: characters, things to click, dialogue. */
  script?: (api: SceneApi) => Promise<void> | void;
}

export interface Glow {
  /** Centre, in painting pixels. */
  at: Px;
  /** Width and height of the glow. */
  size: [number, number];
  color: number;
  /** Bubbles rising out of it (a vent mouth, a fizzing pool). */
  bubbles?: { count: number; rise: number; color: number };
  /** A point light that warms the blob when he walks near. */
  light?: { color: number; intensity: number; distance: number };
}
