import { audio } from '../audio/audio';
/**
 * What the blob is carrying (one thing at a time), shown as a little paper tag under the
 * checklist. It carries over between scenes, so a lost thing found in one room can be
 * returned in another.
 */
export class Holding {
  private readonly element: HTMLElement;
  private item: { id: string; label: string } | null = null;

  constructor(overlay: HTMLElement) {
    this.element = document.createElement('div');
    this.element.className = 'holding';
    this.element.hidden = true;
    overlay.append(this.element);
  }

  /** Picks something up (replacing whatever was held). */
  take(id: string, label: string): void {
    audio.play('pickup');
    this.item = { id, label };
    this.element.textContent = `Holding: ${label}`;
    this.element.hidden = false;
  }

  /** True when nothing is being carried. */
  get empty(): boolean {
    return this.item === null;
  }

  has(id: string): boolean {
    return this.item?.id === id;
  }

  /** Puts down what's held. */
  drop(): void {
    this.item = null;
    this.element.hidden = true;
  }
}
