/** Which crew is on: the same rooms, two different workplaces. */
export type Shift = 'day' | 'night';

/**
 * The workday clock, shared by every scene: which shift it is, and whether the blob has
 * clocked in yet (until he has, he can't change shifts). A punch-card badge in the corner
 * shows the shift; clicking it, like pressing SHIFT, asks the scene in play to change over.
 */
export class ShiftClock {
  private shift: Shift = 'day';
  private open = false;
  private requested = false;
  private readonly badge: HTMLButtonElement;
  private readonly label: HTMLElement;
  private readonly listeners = new Set<(shift: Shift) => void>();

  constructor(overlay: HTMLElement) {
    this.badge = document.createElement('button');
    this.badge.type = 'button';
    this.badge.className = 'shift-badge';
    this.badge.hidden = true;
    const icon = document.createElement('span');
    icon.className = 'shift-icon';
    icon.setAttribute('aria-hidden', 'true');
    this.label = document.createElement('span');
    this.label.className = 'shift-label';
    const key = document.createElement('kbd');
    key.textContent = 'SHIFT';
    this.badge.append(icon, this.label, key);
    this.badge.addEventListener('click', (e) => {
      e.stopPropagation();
      this.requested = true;
    });
    overlay.append(this.badge);
    this.render();
  }

  get now(): Shift {
    return this.shift;
  }

  get unlocked(): boolean {
    return this.open;
  }

  /** Clocked in: shift changes are allowed from now on. */
  unlock(): void {
    this.open = true;
    this.badge.hidden = false;
  }

  /** True once if the badge was clicked since the last check. */
  takeRequest(): boolean {
    const asked = this.requested;
    this.requested = false;
    return asked;
  }

  set(shift: Shift): void {
    if (shift === this.shift) return;
    this.shift = shift;
    this.render();
    for (const listener of this.listeners) listener(shift);
  }

  toggle(): void {
    this.set(this.shift === 'day' ? 'night' : 'day');
  }

  /** Calls `listener` on every change; returns a function that stops it. */
  onChange(listener: (shift: Shift) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private render(): void {
    this.badge.dataset.shift = this.shift;
    this.label.textContent = this.shift === 'day' ? 'Day shift' : 'Night shift';
    this.badge.setAttribute(
      'aria-label',
      `${this.label.textContent}. Press Shift to change shifts.`,
    );
  }
}
