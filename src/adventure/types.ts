import type { FormId } from '../data/forms';
import type { ItemId } from '../data/items';
import type { Mood, SpeakerId } from '../story/cutscene';

/**
 * Chapters are plain data: screens of a diorama world, each with things to click,
 * obstacles, hostile mobs and exits. Behaviour is driven by conditions and actions,
 * so puzzles are written in data files, not code.
 */

/** A point on the floor (x across the screen, z toward the camera). */
export interface Point {
  x: number;
  z: number;
}

export interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** All listed requirements must hold. */
export interface Condition {
  flag?: string;
  notFlag?: string;
  hasItem?: ItemId;
  /** The player's current form. */
  form?: FormId;
  /** The player has unlocked this form. */
  hasForm?: FormId;
}

export type Action =
  | { do: 'say'; speaker: SpeakerId; text: string; mood?: Mood }
  | { do: 'give'; item: ItemId }
  | { do: 'take'; item: ItemId }
  | { do: 'set'; flag: string }
  | { do: 'unlockForm'; form: FormId }
  | { do: 'completeChapter' };

/**
 * One way of interacting with a hotspot. With `use`, it runs when that item is used
 * on the hotspot; without, it runs on a plain click. The first match wins.
 */
export interface Interaction {
  when?: Condition;
  use?: ItemId;
  actions: readonly Action[];
}

/** Characters that can appear in the world as clay figures. */
export type CharacterId = Exclude<SpeakerId, 'narrator' | 'you'>;

/** Props drawn by the clay set builder. */
export type PropKind =
  | 'kelp'
  | 'chimney'
  | 'pebble'
  | 'coral'
  | 'anemone'
  | 'bottleCap'
  | 'stickyNote'
  | 'glowbug'
  | 'camera'
  | 'sign'
  | 'rockWall';

export type HotspotVisual =
  | { kind: 'character'; id: CharacterId; facing?: number }
  | { kind: 'prop'; prop: PropKind; scale?: number; rotation?: number };

export interface HotspotDef {
  id: string;
  /** Shown on hover. */
  name: string;
  pos: Point;
  visual: HotspotVisual;
  /** Only present in the world while this holds (e.g. until picked up). */
  showWhen?: Condition;
  /** Radius that blocks walking, if the hotspot is solid. */
  solid?: number;
  interactions: readonly Interaction[];
}

export interface DecorDef {
  prop: PropKind;
  pos: Point;
  scale?: number;
  rotation?: number;
}

export type ObstacleDef =
  /** A narrow gap: solid unless you're the squishy Amoeba. Amoebas inside are hidden. */
  | { kind: 'crack'; id: string; rect: Rect }
  /** Water flowing hard enough to shove you back, unless you're the Flagellate. */
  | { kind: 'current'; id: string; rect: Rect; push: Point }
  /** A floor vent that erupts on a rhythm and hurts anything standing on it. */
  | { kind: 'vent'; id: string; pos: Point; radius: number; offset: number };

export type MobDef =
  /** Walks a fixed route back and forth. */
  | { kind: 'spiker'; id: string; path: readonly Point[]; speed: number }
  /** Chases you on sight and gives up when you hide. */
  | { kind: 'chaser'; id: string; home: Point; sight: number; speed: number }
  /** Boss: chases you; only an erupting vent hurts it. */
  | { kind: 'recruiter'; id: string; home: Point; speed: number; hp: number; defeatFlag: string };

export interface ExitDef {
  id: string;
  rect: Rect;
  /** Screen id, or `@complete` to finish the chapter. */
  to: string;
  /** Where you arrive on the next screen. */
  spawn: Point;
  /** Exit only works while this holds. */
  when?: Condition;
  /** What Mito says when the exit is locked. */
  blockedText?: string;
}

export interface ScreenDef {
  id: string;
  title: string;
  /** Walkable floor outline. */
  walk: readonly Point[];
  decor?: readonly DecorDef[];
  hotspots: readonly HotspotDef[];
  obstacles?: readonly ObstacleDef[];
  mobs?: readonly MobDef[];
  exits: readonly ExitDef[];
  /**
   * Checked on entering and whenever nothing else is happening; the first one whose
   * condition holds runs. Guard each with a flag it sets, or it will run again.
   */
  triggers?: readonly Interaction[];
}

export interface ChapterDef {
  id: string;
  title: string;
  startForms: readonly FormId[];
  start: { screen: string; at: Point };
  screens: readonly ScreenDef[];
}
