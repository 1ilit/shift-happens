import type { FormId } from '../data/forms';
import type { ItemId } from '../data/items';
import type { ChapterState } from './state';
import type { Action, Interaction } from './types';

export type SayAction = Extract<Action, { do: 'say' }>;

/** Side effects the scene performs for the runner (UI, rendering, flow). */
export interface ScriptEffects {
  gave(item: ItemId): void;
  took(item: ItemId): void;
  unlockedForm(form: FormId): void;
  completeChapter(): void;
}

/**
 * Plays an interaction's actions in order. State changes apply immediately; each
 * `say` pauses until `advance()` so dialogue reads one line at a time.
 */
export class ScriptRunner {
  private queue: Action[] = [];
  private current: SayAction | null = null;

  constructor(
    private readonly state: ChapterState,
    private readonly effects: ScriptEffects,
  ) {}

  get line(): SayAction | null {
    return this.current;
  }

  get busy(): boolean {
    return this.current !== null || this.queue.length > 0;
  }

  /** Picks the first interaction that applies (item use or plain click) and runs it. */
  pick(interactions: readonly Interaction[], usingItem: ItemId | null): Interaction | null {
    return (
      interactions.find(
        (i) => (usingItem ? i.use === usingItem : i.use === undefined) && this.state.check(i.when),
      ) ?? null
    );
  }

  run(actions: readonly Action[]): void {
    this.queue.push(...actions);
    if (!this.current) this.advance();
  }

  /** Moves past the current line and runs actions until the next line or the end. */
  advance(): void {
    this.current = null;
    while (this.queue.length > 0) {
      const action = this.queue.shift();
      if (!action) break;
      if (action.do === 'say') {
        this.current = action;
        return;
      }
      this.apply(action);
    }
  }

  private apply(action: Exclude<Action, SayAction>): void {
    switch (action.do) {
      case 'give':
        this.state.give(action.item);
        this.effects.gave(action.item);
        break;
      case 'take':
        this.state.take(action.item);
        this.effects.took(action.item);
        break;
      case 'set':
        this.state.flags.add(action.flag);
        break;
      case 'unlockForm':
        this.state.unlockForm(action.form);
        this.effects.unlockedForm(action.form);
        break;
      case 'completeChapter':
        this.effects.completeChapter();
        break;
    }
  }
}
