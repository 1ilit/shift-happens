import { SPEAKERS } from '../data/story/speakers';
import type { SpeakerId } from '../story/cutscene';

const CHARS_PER_SECOND = 50;

/** The in-world dialogue box: one line at a time, typed out. Click or Space to continue. */
export class DialogueBox {
  readonly element: HTMLElement;
  private readonly name: HTMLElement;
  private readonly role: HTMLElement;
  private readonly dot: HTMLElement;
  private readonly line: HTMLElement;
  private text = '';
  private revealed = 0;

  constructor(onClick: () => void) {
    this.element = document.createElement('div');
    this.element.className = 'cutscene-dialogue world-dialogue';
    this.element.hidden = true;
    this.element.addEventListener('click', onClick);
    const body = document.createElement('div');
    const header = document.createElement('div');
    header.className = 'cutscene-dialogue-header';
    this.dot = div('cutscene-tag-dot');
    this.name = div('cutscene-name');
    this.role = div('cutscene-role');
    header.append(this.dot, this.name, this.role);
    this.line = div('cutscene-line');
    body.append(header, this.line);
    this.element.append(body);
  }

  get typing(): boolean {
    return this.revealed < this.text.length;
  }

  show(speaker: SpeakerId, text: string): void {
    const info = SPEAKERS[speaker];
    this.element.style.setProperty('--speaker', info.color);
    this.name.textContent = info.name;
    this.role.textContent = info.role;
    this.text = text;
    this.revealed = 0;
    this.element.hidden = false;
    this.element.classList.remove('pop');
    void this.element.offsetWidth;
    this.element.classList.add('pop');
  }

  /** Finishes the typing; returns true if it was still typing. */
  skipTyping(): boolean {
    const was = this.typing;
    this.revealed = this.text.length;
    return was;
  }

  hide(): void {
    this.element.hidden = true;
  }

  update(dt: number): void {
    if (this.typing)
      this.revealed = Math.min(this.text.length, this.revealed + dt * CHARS_PER_SECOND);
    this.line.textContent = this.text.slice(0, Math.floor(this.revealed));
  }

  dispose(): void {
    this.element.remove();
  }
}

function div(className: string): HTMLElement {
  const node = document.createElement('div');
  node.className = className;
  return node;
}
