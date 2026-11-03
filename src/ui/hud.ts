import type { EventBus } from '../core/events';
import { FORM_ORDER, FORMS, type FormId } from '../data/tuning';
import type { GameEvents } from '../game-context';

const ABILITY_HINT: Record<FormId, string> = {
  amoeba: 'Space: squeeze (hold)',
  flagellate: 'Space: dash (+ direction)',
  diatom: 'Space: slam (in the air)',
};

const TOAST_MS = 1800;
const MEMO_MS = 7000;

/** DOM overlay: forms, energy, DNA, ability hint, onboarding memos and short messages. */
export class Hud {
  private readonly formChips = new Map<FormId, HTMLElement>();
  private readonly energyFill: HTMLElement;
  private readonly dna: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly memo: HTMLElement;
  private readonly toast: HTMLElement;
  private readonly title: HTMLElement;
  private toastTimer = 0;
  private memoTimer = 0;
  private titleTimer = 0;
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

    const stats = el('div', 'hud-stats');
    const energy = el('div', 'hud-energy');
    energy.setAttribute('role', 'meter');
    energy.setAttribute('aria-label', 'Energy');
    this.energyFill = el('div', 'hud-energy-fill');
    energy.append(this.energyFill);
    this.dna = el('div', 'hud-dna', 'DNA 0');
    stats.append(energy, this.dna);

    this.hint = el('div', 'hud-hint');
    const controls = el(
      'div',
      'hud-controls',
      'A/D move · W jump/swim · Space ability · Shift change form · R restart level',
    );
    this.memo = el('div', 'hud-memo');
    this.toast = el('div', 'hud-toast');
    this.title = el('div', 'hud-title');
    root.append(bar, stats, this.hint, this.memo, controls, this.toast, this.title);

    this.unsubscribe.push(
      events.on('level:started', ({ title, form, unlocked }) => {
        this.setUnlocked(unlocked);
        this.setForm(form);
        this.toast.classList.remove('visible');
        this.memo.classList.remove('visible');
        this.showTitle(title);
      }),
      events.on('player:shifted', ({ to }) => this.setForm(to)),
      events.on('player:stats', ({ energy: e, maxEnergy, dna }) => {
        this.energyFill.style.width = `${(e / maxEnergy) * 100}%`;
        this.energyFill.classList.toggle('low', e / maxEnergy <= 0.25);
        this.dna.textContent = `DNA ${dna}`;
      }),
      events.on('player:shiftBlocked', ({ to }) =>
        this.flash(`No room to become ${FORMS[to].name}`),
      ),
      events.on('player:shiftLocked', ({ to }) =>
        this.flash(`${FORMS[to].name} isn't in your job description yet`),
      ),
      events.on('player:respawned', () => this.flash('Membrane review: back to the checkpoint')),
      events.on('checkpoint:reached', () => this.flash('Checkpoint')),
      events.on('form:unlocked', ({ unlocked, message, form }) => {
        this.setUnlocked(unlocked);
        this.showMemo(message ?? `New form: ${FORMS[form].name}`);
      }),
      events.on('memo:show', ({ text }) => this.showMemo(text)),
      events.on('level:completed', () => this.flash('Act complete! Press R to play again', 0)),
    );
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.memoTimer);
    window.clearTimeout(this.titleTimer);
    this.root.replaceChildren();
  }

  private setUnlocked(unlocked: readonly FormId[]): void {
    for (const [id, chip] of this.formChips) chip.hidden = !unlocked.includes(id);
  }

  private setForm(form: FormId): void {
    for (const [id, chip] of this.formChips) chip.classList.toggle('active', id === form);
    this.hint.textContent = ABILITY_HINT[form];
  }

  /** An onboarding memo: a sticky note that stays a few seconds. */
  private showMemo(text: string): void {
    this.memo.textContent = text;
    this.memo.classList.add('visible');
    window.clearTimeout(this.memoTimer);
    this.memoTimer = window.setTimeout(() => this.memo.classList.remove('visible'), MEMO_MS);
  }

  private showTitle(text: string): void {
    this.title.textContent = text;
    this.title.classList.add('visible');
    window.clearTimeout(this.titleTimer);
    this.titleTimer = window.setTimeout(() => this.title.classList.remove('visible'), 2600);
  }

  /** Shows a message; `ms = 0` keeps it until the next message or restart. */
  private flash(message: string, ms = TOAST_MS): void {
    this.toast.textContent = message;
    this.toast.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    if (ms > 0) {
      this.toastTimer = window.setTimeout(() => this.toast.classList.remove('visible'), ms);
    }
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
