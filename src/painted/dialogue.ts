import { portraitFor, SPEAKERS, type Line } from './cast';

/** Typing speed in letters per second, and the extra beat after punctuation. */
const TYPE_RATE = 42;
const PAUSE: Record<string, number> = { ',': 0.08, '.': 0.18, '!': 0.18, '?': 0.18 };

/**
 * The bottom dialogue box: a paper card with the speaker's pencil portrait and name,
 * typing each line out. Click (the box or the scene), Space or Enter finishes the line,
 * then moves on. `say` resolves when the last line has been read.
 */
export class DialogueBox {
  private readonly element: HTMLElement;
  private readonly frame: HTMLElement;
  private readonly name: HTMLElement;
  private readonly text: HTMLElement;
  private readonly typed = document.createElement('span');
  private readonly rest = document.createElement('span');
  private lines: readonly Line[] = [];
  private index = 0;
  private letters = 0;
  /** How many letters are on the page (-1: none yet). */
  private shown = -1;
  private clock = 0;
  private finish: (() => void) | null = null;

  constructor(
    overlay: HTMLElement,
    /** Called as each line starts, so the scene can set faces. */
    private readonly onLine: (line: Line) => void = () => undefined,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'talk';
    this.element.hidden = true;
    this.element.addEventListener('click', () => this.advance());
    this.frame = document.createElement('div');
    this.frame.className = 'talk-portrait';
    const body = document.createElement('div');
    body.className = 'talk-body';
    this.name = document.createElement('div');
    this.name.className = 'talk-name';
    this.text = document.createElement('p');
    this.text.className = 'talk-text';
    // The rest of the line is laid out but invisible, so words never jump as it types.
    this.rest.className = 'talk-rest';
    this.text.append(this.typed, this.rest);
    const next = document.createElement('span');
    next.className = 'talk-next';
    next.setAttribute('aria-hidden', 'true');
    body.append(this.name, this.text, next);
    this.element.append(this.frame, body);
    overlay.append(this.element);
  }

  get open(): boolean {
    return this.finish !== null;
  }

  /** Shows the lines one after another; resolves when the player has read them all. */
  say(lines: readonly Line[]): Promise<void> {
    this.finish?.();
    return new Promise((resolve) => {
      this.lines = lines;
      this.index = 0;
      this.finish = resolve;
      this.element.hidden = false;
      this.showLine();
    });
  }

  /** Finishes typing the current line, or moves on to the next one. */
  advance(): void {
    if (!this.open) return;
    const line = this.lines[this.index];
    if (line && this.letters < line.text.length) {
      this.letters = line.text.length;
      this.render();
      return;
    }
    this.index++;
    if (this.index < this.lines.length) {
      this.showLine();
      return;
    }
    this.element.hidden = true;
    const done = this.finish;
    this.finish = null;
    done?.();
  }

  update(dt: number): void {
    const line = this.lines[this.index];
    if (!this.open || !line) return;
    this.clock += dt;
    while (this.letters < line.text.length) {
      const cost = 1 / TYPE_RATE + (PAUSE[line.text[this.letters - 1] ?? ''] ?? 0);
      if (this.clock < cost) break;
      this.clock -= cost;
      this.letters++;
    }
    // Only touch the page when another letter has appeared (each change costs a layout).
    if (this.letters === this.shown) return;
    this.render();
    this.element.classList.toggle('done', this.letters >= line.text.length);
  }

  dispose(): void {
    this.element.remove();
    this.finish?.();
  }

  private showLine(): void {
    const line = this.lines[this.index];
    if (!line) return;
    const speaker = SPEAKERS[line.who];
    this.letters = 0;
    this.clock = 0;
    this.element.classList.toggle('narration', speaker.name === null);
    this.element.style.setProperty('--speaker', speaker.color);
    this.name.textContent = speaker.name ?? '';
    const picture = portraitFor(line.who);
    this.frame.replaceChildren(...(picture ? [picture] : []));
    this.element.classList.remove('pop');
    void this.element.offsetWidth;
    this.element.classList.add('pop');
    this.onLine(line);
    this.render();
  }

  private render(): void {
    this.shown = this.letters;
    const text = this.lines[this.index]?.text ?? '';
    this.typed.textContent = text.slice(0, this.letters);
    this.rest.textContent = text.slice(this.letters);
  }
}
