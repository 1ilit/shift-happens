/** What the keyboard is used for: the game is played with the mouse. */
export type Action = 'confirm' | 'skip' | 'pause';

/** Keys are `KeyboardEvent.code` values, so they don't depend on the keyboard layout. */
export const KEY_BINDINGS: Readonly<Record<string, Action>> = {
  Enter: 'confirm',
  NumpadEnter: 'confirm',
  Space: 'skip',
  Escape: 'pause',
  KeyP: 'pause',
};

/** Keyboard input mapped to actions. */
export class Input {
  private readonly held = new Set<Action>();
  private readonly heldCodes = new Set<string>();
  private pendingPressed = new Set<Action>();
  private pendingReleased = new Set<Action>();
  private pressed = new Set<Action>();
  private released = new Set<Action>();
  private target: EventTarget | null = null;

  constructor(private readonly bindings: Readonly<Record<string, Action>>) {}

  attach(target: EventTarget = window): void {
    this.detach();
    this.target = target;
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.releaseAll);
  }

  detach(): void {
    if (!this.target) return;
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.releaseAll);
    this.target = null;
  }

  /** Feeds a raw key change. Public so tests and replays can drive input directly. */
  handleKey(code: string, down: boolean): boolean {
    const action = this.bindings[code];
    if (!action) return false;
    if (down) {
      this.heldCodes.add(code);
      if (!this.held.has(action)) {
        this.held.add(action);
        this.pendingPressed.add(action);
      }
    } else {
      this.heldCodes.delete(code);
      // Two keys can share an action (Enter and NumpadEnter); release only when neither is held.
      const stillHeld = [...this.heldCodes].some((c) => this.bindings[c] === action);
      if (!stillHeld && this.held.has(action)) {
        this.held.delete(action);
        this.pendingReleased.add(action);
      }
    }
    return true;
  }

  /** Call once at the start of every fixed update to snapshot edges since the last one. */
  poll(): void {
    this.pressed = this.pendingPressed;
    this.released = this.pendingReleased;
    this.pendingPressed = new Set();
    this.pendingReleased = new Set();
  }

  isDown(action: Action): boolean {
    return this.held.has(action);
  }

  wasPressed(action: Action): boolean {
    return this.pressed.has(action);
  }

  wasReleased(action: Action): boolean {
    return this.released.has(action);
  }

  /** -1, 0 or 1 from a pair of opposing actions. */
  axis(negative: Action, positive: Action): number {
    return (this.isDown(positive) ? 1 : 0) - (this.isDown(negative) ? 1 : 0);
  }

  private readonly onKeyDown = (event: Event): void => {
    const e = event as KeyboardEvent;
    if (e.repeat) {
      if (this.bindings[e.code]) e.preventDefault();
      return;
    }
    if (this.handleKey(e.code, true)) e.preventDefault();
  };

  private readonly onKeyUp = (event: Event): void => {
    const e = event as KeyboardEvent;
    if (this.handleKey(e.code, false)) e.preventDefault();
  };

  private readonly releaseAll = (): void => {
    for (const action of this.held) this.pendingReleased.add(action);
    this.held.clear();
    this.heldCodes.clear();
  };
}
