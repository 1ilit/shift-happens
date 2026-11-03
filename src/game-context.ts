import type { EventBus } from './core/events';
import type { FormId } from './data/tuning';
import type { Renderer } from './render/renderer';
import type { AbilityEvent } from './systems/abilities';
import type { Input } from './systems/input';
import type { TileCoord } from './systems/physics';

/** Every event that crosses module boundaries. Payload-less events use `null`. */
export interface GameEvents {
  'level:started': { title: string; form: FormId; unlocked: readonly FormId[] };
  'level:completed': null;
  'player:stats': { energy: number; maxEnergy: number; dna: number };
  'player:shifted': { from: FormId; to: FormId };
  'player:shiftBlocked': { to: FormId };
  'player:shiftLocked': { to: FormId };
  'player:ability': { ability: AbilityEvent };
  'player:jumped': null;
  'player:landed': { impact: number };
  'player:hurt': { energy: number };
  'player:respawned': null;
  'checkpoint:reached': null;
  'form:unlocked': { form: FormId; unlocked: readonly FormId[]; message: string | null };
  'memo:show': { text: string };
  'tile:broken': TileCoord;
}

/** Shared services, created once in main.ts and passed down explicitly (no globals). */
export interface GameContext {
  readonly events: EventBus<GameEvents>;
  readonly input: Input;
  readonly renderer: Renderer;
}
