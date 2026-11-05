import type { EventBus } from './core/events';
import type { Renderer } from './render/renderer';
import type { Input } from './systems/input';

/**
 * Events that cross module boundaries (audio and effects will listen here).
 * Payload-less events use `null`.
 */
export interface GameEvents {
  'chapter:started': { id: string };
  'chapter:completed': { id: string };
}

/** Shared services, created once in main.ts and passed down explicitly (no globals). */
export interface GameContext {
  readonly events: EventBus<GameEvents>;
  readonly input: Input;
  readonly renderer: Renderer;
}
