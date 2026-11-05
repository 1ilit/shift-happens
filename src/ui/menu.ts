import type { Input } from '../systems/input';

export interface MenuItem {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  /** Small text after the label, e.g. where Continue resumes. */
  detail?: string;
}

export interface MenuOptions {
  title?: string;
  subtitle?: string;
  footer?: string;
  className?: string;
}

/**
 * A vertical menu driven by the game's Input (W/S or arrows, Enter or Space) and the mouse.
 * Keyboard input is read in the fixed update so menus feel the same as gameplay.
 */
export class Menu {
  readonly element: HTMLElement;
  private readonly buttons: HTMLButtonElement[] = [];
  private index = 0;

  constructor(
    private readonly items: readonly MenuItem[],
    options: MenuOptions = {},
  ) {
    this.element = document.createElement('div');
    this.element.className = `menu ${options.className ?? ''}`.trim();
    if (options.title) this.element.append(text('h1', 'menu-title', options.title));
    if (options.subtitle) this.element.append(text('p', 'menu-subtitle', options.subtitle));

    const list = document.createElement('div');
    list.className = 'menu-items';
    list.setAttribute('role', 'menu');
    items.forEach((item, i) => {
      const button = document.createElement('button');
      button.className = 'menu-item';
      button.type = 'button';
      button.setAttribute('role', 'menuitem');
      button.disabled = item.disabled ?? false;
      button.append(text('span', 'menu-label', item.label));
      if (item.detail) button.append(text('span', 'menu-detail', item.detail));
      button.addEventListener('click', () => this.select(i));
      button.addEventListener('mouseenter', () => this.focus(i));
      this.buttons.push(button);
      list.append(button);
    });
    this.element.append(list);
    if (options.footer) this.element.append(text('p', 'menu-footer', options.footer));

    this.focus(this.items.findIndex((item) => !item.disabled));
  }

  handleInput(input: Input): void {
    if (input.wasPressed('down')) this.move(1);
    if (input.wasPressed('up')) this.move(-1);
    if (input.wasPressed('confirm') || input.wasPressed('ability')) this.select(this.index);
  }

  dispose(): void {
    this.element.remove();
  }

  private move(delta: number): void {
    const count = this.items.length;
    for (let step = 1; step <= count; step++) {
      const i = (this.index + delta * step + count * step) % count;
      if (!this.items[i]?.disabled) {
        this.focus(i);
        return;
      }
    }
  }

  private focus(i: number): void {
    if (i < 0) return;
    this.index = i;
    this.buttons.forEach((b, j) => b.classList.toggle('focused', j === i));
  }

  private select(i: number): void {
    const item = this.items[i];
    if (item && !item.disabled) item.onSelect();
  }
}

function text(tag: string, className: string, content: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = content;
  return node;
}
