import type { EventBus } from '../core/events';
import { FORM_ORDER, FORMS, type FormId } from '../data/tuning';
import type { GameEvents } from '../game-context';

const ABILITY_HINT: Record<FormId, string> = {
  amoeba: 'Space: squeeze (hold)',
  flagellate: 'Space: dash (+ direction)',
  diatom: 'Space: slam (in the air)',
};

const TOAST_MS = 1800;

/** DOM overlay: form bar, ability hint, controls and short messages. */
export class Hud {
  private readonly formChips = new Map<FormId, HTMLElement>();
  private readonly hint: HTMLElement;
  private readonly toast: HTMLElement;
  private toastTimer = 0;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(
    private readonly root: HTMLElement,
    events: EventBus<GameEvents>,
  ) {
    root.replaceChildren();

    const bar = el('div', 'hud-forms');
    for (const [i, form] of FORM_ORDER.entries()) {
      const chip = el('div', 'hud-form');
      chip.dataset.form = form;
      chip.append(el('kbd', '', String(i + 1)), el('span', '', FORMS[form].name));
      this.formChips.set(form, chip);
      bar.append(chip);
    }
    this.hint = el('div', 'hud-hint');
    const controls = el(
      'div',
      'hud-controls',
      'A/D move · W jump/swim · Shift cycle form · 1–3 pick form · R restart',
    );
    this.toast = el('div', 'hud-toast');
    root.append(bar, this.hint, controls, this.toast);

    this.unsubscribe.push(
      events.on('room:started', ({ form }) => {
        this.setForm(form);
        this.toast.classList.remove('visible');
      }),
      events.on('player:shifted', ({ to }) => this.setForm(to)),
      events.on('player:shiftBlocked', ({ to }) =>
        this.flash(`No room to become ${FORMS[to].name}`),
      ),
      events.on('room:completed', () => this.flash('Shift complete! Press R to play again', 0)),
    );
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    window.clearTimeout(this.toastTimer);
    this.root.replaceChildren();
  }

  private setForm(form: FormId): void {
    for (const [id, chip] of this.formChips) chip.classList.toggle('active', id === form);
    this.hint.textContent = ABILITY_HINT[form];
  }

  /** Shows a message; `ms = 0` keeps it until the next message or restart. */
  private flash(message: string, ms = TOAST_MS): void {
    this.toast.textContent = message;
    this.toast.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    if (ms > 0)
      this.toastTimer = window.setTimeout(() => this.toast.classList.remove('visible'), ms);
  }
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
