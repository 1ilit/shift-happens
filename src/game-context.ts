import type { Renderer } from './render/renderer';
import type { Input } from './systems/input';

/** Shared services, created once in main.ts and passed down explicitly (no globals). */
export interface GameContext {
  readonly input: Input;
  readonly renderer: Renderer;
}
