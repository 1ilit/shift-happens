import type { Scene } from '../core/scene';
import type { GameContext } from '../game-context';

/** The opening lines, shown one at a time on black. */
const LINES = [
  '4 billion years ago, Life started a company.',
  'Business was booming.',
  'Turnover was 100%.',
] as const;

/** Seconds each line takes to fade in, and how long they all hold before fading out. */
const LINE_DELAY = 2.4;
const HOLD = 2.2;
const FADE_OUT = 1.2;

/**
 * The game's opening: black screen, lines fade in one after another, then everything
 * fades out. Click, Space, Enter or Esc skips. Calls `onComplete` once.
 */
export class IntroCrawl implements Scene {
  private readonly element: HTMLElement;
  private readonly lines: HTMLElement[];
  private time = 0;
  private done = false;
  private skipped = false;

  constructor(
    private readonly ctx: GameContext,
    private readonly overlay: HTMLElement,
    private readonly onComplete: () => void,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'crawl';
    this.element.addEventListener('click', () => (this.skipped = true));
    this.lines = LINES.map((text) => {
      const p = document.createElement('p');
      p.className = 'crawl-line';
      p.textContent = text;
      return p;
    });
    this.element.append(...this.lines);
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
    if (
      this.skipped ||
      input.wasPressed('confirm') ||
      input.wasPressed('ability') ||
      input.wasPressed('pause')
    ) {
      this.finish();
      return;
    }
    this.time += dt;
    this.lines.forEach((line, i) =>
      line.classList.toggle('visible', this.time > 0.6 + i * LINE_DELAY),
    );
    const end = 0.6 + (LINES.length - 1) * LINE_DELAY + HOLD;
    this.element.classList.toggle('fading', this.time > end);
    if (this.time > end + FADE_OUT) this.finish();
  }

  render(): void {
    // Pure black: nothing to draw behind the text.
    this.ctx.renderer.webgl.setClearColor(0x000000);
    this.ctx.renderer.webgl.clear();
  }

  private finish(): void {
    this.done = true;
    this.onComplete();
  }
}
