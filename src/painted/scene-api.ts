import type { CellLook } from '../render/blob/cell-look';
import type { Actor } from './actor';
import type { Line } from './cast';
import type { Checklist } from './checklist';
import type { Px } from './walk';

/** A point that may move (to follow an actor). */
export type Spot = Px | (() => Px);

/** Something in the scene you can click: the blob walks over, then it's used. */
export interface Hotspot {
  id: string;
  /** Shown next to the cursor when hovering. */
  label: string;
  /** Centre of the clickable area, in painting pixels. */
  at: Spot;
  /** Half-width and half-height of the clickable ellipse. */
  radius: readonly [number, number];
  /** Where the blob stands to use it (kept on the sand). */
  standAt: Spot;
  /** What happens when it's used. Clicks wait until it's finished. */
  use(): Promise<void> | void;
  /** Hidden and unclickable while this returns false. */
  active?: () => boolean;
}

/**
 * What a scene's script can do: put characters in, talk, add things to click, wait for
 * things to happen, and decide when the blob may leave.
 */
export interface SceneApi {
  readonly player: Actor;
  readonly checklist: Checklist;
  /** Resolves once the blob has finished arriving (being born, or walking in). */
  readonly arrived: Promise<void>;
  addActor(look: CellLook, at: Px, seed?: number): Actor;
  addHotspot(hotspot: Hotspot): void;
  say(lines: readonly Line[]): Promise<void>;
  wait(seconds: number): Promise<void>;
  /** Resolves the first time `test` is true (checked every step). */
  until(test: () => boolean): Promise<void>;
  /** Runs a scripted moment: the player can't click around until it's over. */
  cutscene(run: () => Promise<void>): Promise<void>;
  /** A camera flash. */
  flash(): void;
  /**
   * Stops the blob from leaving while `canLeave` is false: he's turned back, and
   * `onBlocked` runs (as a cutscene).
   */
  guardExit(canLeave: () => boolean, onBlocked: () => Promise<void>): void;
}
