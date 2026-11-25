import { audio } from '../audio/audio';
export interface ChecklistItem {
  id: string;
  label: string;
}

/**
 * A paper note pinned in the corner: HR's onboarding checklist. Items get a pencil tick
 * (with a little stamp) as they're done.
 */
export class Checklist {
  private readonly element: HTMLElement;
  private readonly list: HTMLElement;
  private readonly rows = new Map<string, HTMLElement>();
  private readonly done = new Set<string>();
  private readonly listeners = new Set<(id: string) => void>();

  constructor(overlay: HTMLElement) {
    this.element = document.createElement('aside');
    this.element.className = 'checklist';
    this.element.hidden = true;
    this.list = document.createElement('ul');
    this.element.append(this.list);
    overlay.append(this.element);
  }

  show(title: string, items: readonly ChecklistItem[]): void {
    const heading = document.createElement('h2');
    heading.textContent = title;
    this.list.replaceChildren();
    this.rows.clear();
    for (const item of items) {
      const row = document.createElement('li');
      row.textContent = item.label;
      this.rows.set(item.id, row);
      this.list.append(row);
    }
    this.element.replaceChildren(heading, this.list);
    this.element.hidden = false;
  }

  /** Calls `listener` with each item's id as it's ticked; returns a function that stops it. */
  onTick(listener: (id: string) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  tick(id: string): void {
    // Already done (in an earlier scene, say): still tick it on this list, quietly.
    if (this.done.has(id)) {
      this.rows.get(id)?.classList.add('ticked');
      return;
    }
    this.done.add(id);
    this.rows.get(id)?.classList.add('ticked');
    audio.play('tick');
    for (const listener of this.listeners) listener(id);
  }

  /** Whether an item is on the current list. */
  has(id: string): boolean {
    return this.rows.has(id);
  }

  isDone(id: string): boolean {
    return this.done.has(id);
  }

  get allDone(): boolean {
    return this.rows.size > 0 && [...this.rows.keys()].every((id) => this.done.has(id));
  }

  hide(): void {
    this.element.hidden = true;
  }

  dispose(): void {
    this.element.remove();
  }
}
