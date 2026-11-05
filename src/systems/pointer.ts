/**
 * Mouse position and clicks on the game canvas. Clicks are latched between fixed
 * updates like key presses, so a quick click is never missed.
 */
export class Pointer {
  /** Normalized device coordinates (-1..1, y up). */
  x = 0;
  y = 0;
  /** True once the pointer has moved over the canvas. */
  active = false;
  private pendingClick = false;
  private pendingCancel = false;
  private clicked = false;
  private cancelled = false;

  constructor(private readonly element: HTMLElement) {
    element.addEventListener('pointermove', this.onMove);
    element.addEventListener('pointerdown', this.onDown);
    element.addEventListener('contextmenu', this.onContext);
  }

  /** Call once per fixed update. */
  poll(): void {
    this.clicked = this.pendingClick;
    this.cancelled = this.pendingCancel;
    this.pendingClick = false;
    this.pendingCancel = false;
  }

  /** Left click since the last poll. */
  wasClicked(): boolean {
    return this.clicked;
  }

  /** Right click since the last poll (deselect / cancel). */
  wasCancelled(): boolean {
    return this.cancelled;
  }

  dispose(): void {
    this.element.removeEventListener('pointermove', this.onMove);
    this.element.removeEventListener('pointerdown', this.onDown);
    this.element.removeEventListener('contextmenu', this.onContext);
  }

  private readonly onMove = (e: PointerEvent): void => {
    const rect = this.element.getBoundingClientRect();
    this.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    this.active = true;
  };

  private readonly onDown = (e: PointerEvent): void => {
    this.onMove(e);
    if (e.button === 0) this.pendingClick = true;
    if (e.button === 2) this.pendingCancel = true;
  };

  private readonly onContext = (e: Event): void => {
    e.preventDefault();
  };
}
