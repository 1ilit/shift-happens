import type { CellLook } from '../render/blob/cell-look';
import type { CursorKind } from '../ui/cursors';
import type { AchievementId } from './achievements';
import type { Actor } from './actor';
import type { Line } from './cast';
import type { Checklist } from './checklist';
import type { Holding } from './holding';
import type { CloseUpSpec } from './close-up';
import type { Drawing } from '../render/blob/blob-decals';
import type { Shift } from './shift';
import type { RequestStamp } from './career';
import type { EndingSpec } from './ending';
import type { NoteOptions } from './note-input';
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
  /** Only there on this shift (it's there on both if unset). */
  shift?: Shift;
}

/** A moving drawing (see `addPuppet`). */
export interface Puppet {
  /** Which frame shows. */
  show(frame: number): void;
  /** Squash and stretch, from its base (1, 1 is normal). */
  scale(x: number, y: number): void;
  /** Leans over, from its base (radians). */
  tilt(angle: number): void;
  /**
   * Sinks it into the ground (or water) at its base: this fraction of it slides down out
   * of sight, cut off cleanly at the base line instead of squashed (0 is all out).
   */
  sink(fraction: number): void;
  /** Moves it (its base, in painting pixels). */
  moveTo(at: Px): void;
  visible: boolean;
}

/** A spot that reacts to a click straight away (see `addPoke`). */
export interface Poke {
  at: Spot;
  radius: readonly [number, number];
  poke(): void;
  active?: () => boolean;
}

/** The workday, as a script sees it: the shift, the hour, and changing over. */
export interface ShiftApi {
  readonly now: Shift;
  /** The hour of the day, 0..24 (with fractions). */
  readonly hour: number;
  /** Whether the blob has clocked in (the corner badge shows the time once he has). */
  readonly clockedIn: boolean;
  clockIn(): void;
  /** Time passes: work got done. */
  advance(hours: number): void;
  /** The crews change over (at the time clock), starting at `hour`. */
  change(shift: Shift, hour: number): Promise<void>;
  /** Calls `listener` on every shift change (while this scene is around). */
  onChange(listener: (shift: Shift) => void): void;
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
  /**
   * Someone asleep: z's drifting up from a point (just above their head) and a snore,
   * while `asleep` says so.
   */
  snooze(at: Spot, asleep: () => boolean): void;
  /**
   * Washes the whole scene toward a colour (autumn orange, say), over a few seconds; null
   * brings it back.
   */
  tint(color: number | null): void;
  /**
   * Ends the act from wherever he is (even a side area): on to the next act's first
   * scene, or the end of the game so far.
   */
  finishAct(): void;
  /** A card to write on (a suggestion, say); resolves with the text, or null. */
  write(options: NoteOptions): Promise<string | null>;
  /** A line with a choice under it; resolves with the picked option's index. */
  choose(line: Line, options: readonly string[]): Promise<number>;
  /** Why he's climbing, how his day-off request is doing, and who he helped. */
  readonly career: {
    readonly request: RequestStamp | null;
    stamp(stage: RequestStamp): void;
    helped(who: string): void;
    /** Everyone he's helped so far. */
    readonly helpedWho: readonly string[];
  };
  /**
   * One of the endings: its screen, and its achievement. Resolves 'back' if the player
   * goes back into the game (early endings only); starting over reloads the game.
   */
  ending(spec: EndingSpec, achievement: 'endgary' | 'enddayoff' | 'endoffice'): Promise<'back'>;
  /**
   * Development only: a point in the scene to skip ahead to (from `?at=` in the URL),
   * so a late part can be tested without playing up to it. Null normally.
   */
  readonly checkpoint: string | null;
  /** Day shift and night shift. */
  readonly shift: ShiftApi;
  /**
   * A drawn object standing in the scene (a time clock, a sign): `size` painting pixels
   * across and tall, its base centred on `at`. Characters pass in front of or behind it.
   */
  addProp(drawing: Drawing, at: Px, size: readonly [number, number]): void;
  /** The scene's water: ripple it at a point (false if there's none), or make a drip let go. */
  readonly water: { splash(at: Px, strength?: number): boolean; drip(index: number): void };
  /**
   * A drawing that moves: several frames to switch between (an anemone open and shut),
   * standing with its base centred on `at`, `size` painting pixels across and tall.
   */
  addPuppet(
    frames: readonly Drawing[],
    at: Px,
    size: readonly [number, number],
    /** Draw order, as the painting y it sorts at (default: its base). */
    sortY?: number,
  ): Puppet;
  /**
   * Something that reacts the moment it's clicked, wherever the blob is (no walking
   * over): poke an anemone, a shell. It doesn't stop the click doing anything else.
   */
  addPoke(poke: Poke): void;
  /** Where on-screen UI goes (for a script's own panels). */
  readonly overlay: HTMLElement;
  /** Runs when the scene is gone for good (to clean up a script's own panels). */
  onDispose(cleanup: () => void): void;
}
