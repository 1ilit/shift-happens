import type { CellLook } from '../render/blob/cell-look';
import type { CursorKind } from '../ui/cursors';
import type { AchievementId } from './achievements';
import type { Actor } from './actor';
import type { Line } from './cast';
import type { Checklist } from './checklist';
import type { Holding } from './holding';
import type { CloseUpSpec } from './close-up';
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
  /** The cursor over it: someone to talk to, a way out, or (by default) a thing to use. */
  cursor?: CursorKind;
}

/**
 * What a scene's script can do: put characters in, talk, add things to click, wait for
 * things to happen, and decide when the blob may leave.
 */
export interface SceneApi {
  readonly player: Actor;
  readonly checklist: Checklist;
  /** What the blob is carrying (one thing at a time, kept between scenes). */
  readonly holding: Holding;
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
  /** Runs `hook` every fixed step; returns a function that stops it. */
  onStep(hook: (dt: number) => void): () => void;
  /** Sends the blob to another area (a side room), keeping this scene as it is. */
  travel(to: string): void;
  /** True during a cutscene or while someone is talking. */
  isBusy(): boolean;
  /** Unlocks an achievement (once; it shows a badge). */
  achieve(id: AchievementId): void;
  /** Whether an achievement is already unlocked. */
  achieved(id: AchievementId): boolean;
  /** A glow the script turns up and down (0..1), rising from a point. */
  addGlow(at: Px, size: readonly [number, number], color: number): { set(strength: number): void };
  /** A close look at something, with things on it to click; resolves when closed. */
  closeUp(spec: CloseUpSpec): Promise<void>;
  /** A big title card in the middle of the screen, for a moment. */
  card(title: string, subtitle?: string): Promise<void>;
  /** Where on-screen UI goes (for a script's own panels). */
  readonly overlay: HTMLElement;
  /** Runs when the scene is gone for good (to clean up a script's own panels). */
  onDispose(cleanup: () => void): void;
}
