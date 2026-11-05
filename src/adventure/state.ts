import type { FormId } from '../data/forms';
import { FORM_ORDER, PLAYER } from '../data/forms';
import type { ItemId } from '../data/items';
import type { Condition } from './types';

/** Everything the player has done in a chapter: flags, items, forms and health. */
export class ChapterState {
  readonly flags = new Set<string>();
  readonly inventory: ItemId[] = [];
  readonly forms: FormId[];
  form: FormId;
  hearts: number = PLAYER.maxHearts;
  /** Item picked in the inventory bar, about to be used on something. */
  selected: ItemId | null = null;

  constructor(startForms: readonly FormId[]) {
    this.forms = [...startForms];
    this.form = startForms[0] ?? 'amoeba';
  }

  check(condition: Condition | undefined): boolean {
    if (!condition) return true;
    const c = condition;
    if (c.flag !== undefined && !this.flags.has(c.flag)) return false;
    if (c.notFlag !== undefined && this.flags.has(c.notFlag)) return false;
    if (c.hasItem !== undefined && !this.inventory.includes(c.hasItem)) return false;
    if (c.form !== undefined && this.form !== c.form) return false;
    if (c.hasForm !== undefined && !this.forms.includes(c.hasForm)) return false;
    return true;
  }

  give(item: ItemId): void {
    if (!this.inventory.includes(item)) this.inventory.push(item);
  }

  take(item: ItemId): void {
    const i = this.inventory.indexOf(item);
    if (i >= 0) this.inventory.splice(i, 1);
    if (this.selected === item) this.selected = null;
  }

  unlockForm(form: FormId): void {
    if (this.forms.includes(form)) return;
    this.forms.push(form);
    this.forms.sort((a, b) => FORM_ORDER.indexOf(a) - FORM_ORDER.indexOf(b));
  }

  /** The next unlocked form, for the Shift key. */
  nextForm(): FormId {
    const i = this.forms.indexOf(this.form);
    return this.forms[(i + 1) % this.forms.length] ?? this.form;
  }
}
