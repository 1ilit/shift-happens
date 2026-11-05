import { FORM_ORDER, FORMS, PLAYER, type FormId } from '../data/forms';
import { ITEMS, type ItemId } from '../data/items';

const TOAST_MS = 2200;

/**
 * The adventure overlay: forms and hearts (top left), inventory (bottom), the name of
 * whatever is under the cursor, short toasts and the screen title.
 */
export class AdventureHud {
  readonly element: HTMLElement;
  private readonly forms = new Map<FormId, HTMLElement>();
  private readonly verb: HTMLElement;
  private readonly hearts: HTMLElement;
  private readonly inventory: HTMLElement;
  private readonly label: HTMLElement;
  private readonly toast: HTMLElement;
  private readonly title: HTMLElement;
  private toastTimer = 0;
  private titleTimer = 0;
  private lastInventory = '';

  constructor(private readonly onSelectItem: (item: ItemId) => void) {
    this.element = div('adv-hud');

    const top = div('adv-top');
    const formBar = div('adv-forms');
    for (const [i, form] of FORM_ORDER.entries()) {
      const chip = div('adv-form');
      chip.dataset.form = form;
      chip.style.setProperty('--form', `#${FORMS[form].color.toString(16).padStart(6, '0')}`);
      chip.append(div('adv-form-key', String(i + 1)), div('adv-form-name', FORMS[form].name));
      this.forms.set(form, chip);
      formBar.append(chip);
    }
    this.verb = div('adv-verb');
    this.hearts = div('adv-hearts');
    this.hearts.setAttribute('aria-label', 'Hearts');
    top.append(formBar, this.verb, this.hearts);

    this.inventory = div('adv-inventory');
    this.label = div('adv-label');
    this.toast = div('adv-toast');
    this.title = div('adv-title');
    const help = div(
      'adv-help',
      'Click or WASD to walk · click things to interact · E interact · Shift change form · Esc pause',
    );
    this.element.append(top, this.inventory, this.label, this.toast, this.title, help);
  }

  setForms(unlocked: readonly FormId[], current: FormId): void {
    for (const [id, chip] of this.forms) {
      chip.hidden = !unlocked.includes(id);
      chip.classList.toggle('active', id === current);
    }
    this.verb.textContent = FORMS[current].verb;
  }

  setHearts(hearts: number): void {
    this.hearts.textContent =
      '●'.repeat(hearts) + '○'.repeat(Math.max(0, PLAYER.maxHearts - hearts));
  }

  setInventory(items: readonly ItemId[], selected: ItemId | null): void {
    const key = `${items.join(',')}|${selected ?? ''}`;
    if (key === this.lastInventory) return;
    this.lastInventory = key;
    this.inventory.replaceChildren(
      ...items.map((item) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'adv-item';
        chip.classList.toggle('selected', item === selected);
        chip.style.setProperty('--item', ITEMS[item].color);
        chip.title = ITEMS[item].description;
        chip.textContent = ITEMS[item].name;
        chip.addEventListener('click', (e) => {
          e.stopPropagation();
          this.onSelectItem(item);
        });
        return chip;
      }),
    );
  }

  /** Name of the thing under the cursor, near the cursor; `null` hides it. */
  setLabel(text: string | null, x = 0, y = 0): void {
    this.label.hidden = text === null;
    if (text === null) return;
    this.label.textContent = text;
    this.label.style.left = `${x}px`;
    this.label.style.top = `${y}px`;
  }

  flash(message: string, ms = TOAST_MS): void {
    this.toast.textContent = message;
    this.toast.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('visible'), ms);
  }

  showTitle(text: string): void {
    this.title.textContent = text;
    this.title.classList.add('visible');
    window.clearTimeout(this.titleTimer);
    this.titleTimer = window.setTimeout(() => this.title.classList.remove('visible'), 2200);
  }

  dispose(): void {
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.titleTimer);
    this.element.remove();
  }
}

function div(className: string, text?: string): HTMLElement {
  const node = document.createElement('div');
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
