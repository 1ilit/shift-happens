import { audio } from '../audio/audio';
import { portraitFor, SPEAKERS, type Line, type SpeakerId } from './cast';

/** Typing speed in letters per second, and the extra beat after punctuation. */
const TYPE_RATE = 42;
const PAUSE: Record<string, number> = { ',': 0.08, '.': 0.18, '!': 0.18, '?': 0.18 };
/** How high each speaker's voice blips are (null: the narrator, who just taps). */
const VOICES: Record<SpeakerId, number | null> = {
  you: 1.25,
  hr: 1.45,
  gary: 0.55,
  recruiter: 0.6,
  mito: 1.7,
  pam: 1.35,
  dennis: 0.8,
  printer: 0.7,
  steve: 0.95,
  lyso: 1.05,
  lumi: 1.6,
  barb: 1.15,
  euglena: 1.3,
  chlo: 1.5,
  guards: 0.75,
  nightguards: 0.6,
  shuttle: 0.9,
  mac: 0.5,
  ruby: 1.4,
  plates: 1.9,
  bacterium: 1.2,
  consultant: 1.1,
  sales: 0.9,
  tik: 1.0,
  ceo: 0.65,
  stella: 1.0,
  intern: 1.6,
  gerald: 1.3,
  snap: 1.9,
  shelly: 1.5,
  trilo: 1.4,
  millie: 1.8,
  narrator: null,
};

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
  /** While a choice is on offer: the buttons, and who's waiting for the answer. */
  private readonly choices = document.createElement('div');
  private choosing: ((index: number) => void) | null = null;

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
    this.choices.className = 'talk-choices';
    this.choices.hidden = true;
    body.append(this.name, this.text, next, this.choices);
    window.addEventListener('keydown', (e) => {
      const n = Number(e.key);
      if (!this.choosing || !this.choices.childElementCount || this.choices.hidden) return;
      if (n >= 1 && n <= this.choices.childElementCount) this.pick(n - 1);
    });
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

  /**
   * A line with a choice under it; resolves with the picked option's index (buttons, or
   * the number keys).
   */
  choose(line: Line, options: readonly string[]): Promise<number> {
    this.finish?.();
    return new Promise((resolve) => {
      this.lines = [line];
      this.index = 0;
      this.finish = () => undefined;
      this.choosing = resolve;
      this.choices.replaceChildren(
        ...options.map((text, i) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'talk-choice';
          button.textContent = `${i + 1}. ${text}`;
          button.addEventListener('click', (e) => {
            e.stopPropagation();
            this.pick(i);
          });
          return button;
        }),
      );
      this.choices.hidden = true;
      this.element.classList.add('choosing');
      this.element.hidden = false;
      this.showLine();
    });
  }

  private pick(index: number): void {
    const done = this.choosing;
    if (!done) return;
    audio.play('click');
    this.choosing = null;
    this.choices.hidden = true;
    this.element.classList.remove('choosing');
    this.element.hidden = true;
    this.finish = null;
    done(index);
  }

  /** Finishes typing the current line, or moves on to the next one. */
  advance(): void {
    if (this.open) audio.play('click');
    if (!this.open) return;
    const line = this.lines[this.index];
    if (line && this.letters < line.text.length) {
      this.letters = line.text.length;
      this.render();
      this.element.classList.add('done');
      if (this.choosing) this.choices.hidden = false;
      return;
    }
    // A choice waits for an answer, not a click.
    if (this.choosing) return;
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
      this.voice(line, this.letters);
    }
    // Only touch the page when another letter has appeared (each change costs a layout).
    if (this.letters === this.shown) return;
    this.render();
    const typed = this.letters >= line.text.length;
    this.element.classList.toggle('done', typed);
    if (this.choosing && typed) this.choices.hidden = false;
  }

  /** A little blip of a voice every other letter (a soft pencil tap for the narrator). */
  private voice(line: Line, letters: number): void {
    const letter = line.text[letters - 1] ?? ' ';
    if (!/[a-z0-9]/i.test(letter) || letters % 2) return;
    const pitch = VOICES[line.who];
    if (pitch === null) {
      if (letters % 4 === 0) audio.play('tap');
      return;
    }
    audio.play('blip', { pitch: pitch * (0.94 + Math.random() * 0.12) });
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
