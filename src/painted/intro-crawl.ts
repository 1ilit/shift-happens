import { audio } from '../audio/audio';
import type { Scene } from '../core/scene';
import type { GameContext } from '../game-context';

/** The opening lines, each typed out on its own screen. */
const LINES = [
  '4 billion years ago, Life started a company.',
  'Business was booming.',
  'Turnover was 100%.',
  'This is its first week.',
] as const;

/** Pause before the first letter, in seconds. */
const START_DELAY = 0.8;
/** Typing speed in letters per second, and the extra beat after punctuation. */
const TYPE_RATE = 17;
const PUNCTUATION_PAUSE: Record<string, number> = { ',': 0.25, '.': 0.45 };
/** How long a finished line stays up, and how long it takes to fade away. */
const HOLD = 1.7;
const LEAVE = 0.6;
/** The final fade to the game after the last line. */
const FADE_OUT = 1.2;

type Phase = 'typing' | 'holding' | 'leaving' | 'fading';

/**
 * The game's opening: on black, each sentence types itself out on its own screen,
 * holds, and fades before the next. Click, Space or Enter hurries things along (finish
 * the line, then move on); Esc skips the whole intro. Calls `onComplete` once.
 */
export class IntroCrawl implements Scene {
  private readonly element: HTMLElement;
  private readonly line: HTMLElement;
  private readonly typed = document.createElement('span');
  private readonly caret = document.createElement('span');
  private readonly untyped = document.createElement('span');
  private index = 0;
  private phase: Phase = 'typing';
  /** Seconds spent in the current phase (typing starts negative to wait for the delay). */
  private clock = -START_DELAY;
  private letters = 0;
  private done = false;
  private clicked = false;

  constructor(
    private readonly ctx: GameContext,
    private readonly overlay: HTMLElement,
    private readonly onComplete: () => void,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'crawl';
    this.element.addEventListener('click', () => (this.clicked = true));
    this.line = document.createElement('p');
    this.line.className = 'crawl-line';
    this.caret.className = 'crawl-caret';
    // The rest of the sentence is laid out but invisible, so the text never shifts
    // around as it types.
    this.untyped.style.visibility = 'hidden';
    this.line.append(this.typed, this.caret, this.untyped);
    this.element.append(this.line);
    this.showLetters(0);
  }

  enter(): void {
    this.overlay.append(this.element);
  }

  exit(): void {
    this.element.remove();
  }

  update(dt: number): void {
    if (this.done) return;
    const { input } = this.ctx;
    if (input.wasPressed('pause')) {
      this.finish();
      return;
    }
    const hurry = this.clicked || input.wasPressed('confirm') || input.wasPressed('ability');
    this.clicked = false;
    this.clock += dt;

    switch (this.phase) {
      case 'typing':
        if (hurry) this.letters = this.text.length;
        else this.typeLetters();
        this.showLetters(this.letters);
        if (this.letters >= this.text.length) this.enterPhase('holding');
        break;
      case 'holding':
        if (hurry || this.clock > HOLD) {
          this.enterPhase(this.index < LINES.length - 1 ? 'leaving' : 'fading');
        }
        break;
      case 'leaving':
        if (this.clock > LEAVE) this.nextLine();
        break;
      case 'fading':
        if (hurry || this.clock > FADE_OUT) this.finish();
        break;
    }
  }

  render(): void {
    // Pure black: nothing to draw behind the text.
    this.ctx.renderer.webgl.setClearColor(0x000000);
    this.ctx.renderer.webgl.clear();
  }

  private get text(): string {
    return LINES[this.index] ?? '';
  }

  /** Spend the time on the clock typing letters, pausing a beat after punctuation. */
  private typeLetters(): void {
    while (this.letters < this.text.length) {
      const prev = this.text[this.letters - 1] ?? '';
      const cost = 1 / TYPE_RATE + (PUNCTUATION_PAUSE[prev] ?? 0);
      if (this.clock < cost) break;
      this.clock -= cost;
      this.letters++;
      if (this.letters % 2 === 0 && /\S/.test(this.text[this.letters - 1] ?? ' ')) {
        audio.play('type', { pitch: 0.9 + Math.random() * 0.2 });
      }
    }
  }

  private showLetters(count: number): void {
    this.typed.textContent = this.text.slice(0, count);
    this.untyped.textContent = this.text.slice(count);
  }

  private enterPhase(phase: Phase): void {
    this.phase = phase;
    this.clock = 0;
    this.line.classList.toggle('leaving', phase === 'leaving');
    this.element.classList.toggle('fading', phase === 'fading');
  }

  private nextLine(): void {
    this.index++;
    this.letters = 0;
    this.showLetters(0);
    this.enterPhase('typing');
    this.clock = -0.3;
  }

  private finish(): void {
    this.done = true;
    this.onComplete();
  }
}
