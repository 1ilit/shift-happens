import type { Vec2 } from '../core/math';
import type { FormId } from '../data/tuning';
import type { Body } from '../systems/physics';

/** Plume eruption phase: idle (safe), warning (shimmer), hot (hurts). */
export type PlumePhase = 'idle' | 'warn' | 'hot';

/** Everything placed in a level besides tiles. Plain data; behaviour lives in systems. */
export type LevelEntity =
  | { kind: 'checkpoint'; id: number; feet: Vec2; active: boolean }
  | { kind: 'food'; id: number; pos: Vec2; eaten: boolean }
  | { kind: 'unlock'; id: number; pos: Vec2; form: FormId; taken: boolean }
  | {
      kind: 'plume';
      id: number;
      /** Centre-bottom of the column (top of the vent tile). */
      base: Vec2;
      height: number;
      /** Seconds added to the shared clock so neighbouring vents fire in sequence. */
      offset: number;
      phase: PlumePhase;
    }
  | { kind: 'spiker'; id: number; body: Body; dir: 1 | -1; spawn: Vec2 }
  | { kind: 'memo'; id: number; pos: Vec2; key: string; shown: boolean }
  | { kind: 'goal'; id: number; pos: Vec2; reached: boolean };

export type EntityKind = LevelEntity['kind'];
export type EntityOf<K extends EntityKind> = Extract<LevelEntity, { kind: K }>;
