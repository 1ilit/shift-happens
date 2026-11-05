import type { Cutscene, CutsceneStep } from './cutscene';

const CHARS_PER_SECOND = 48;

/**
 * Steps through a cutscene with a typewriter effect. Pure logic, no DOM: the view
 * reads `step` and `visibleText` each frame.
 */
export class CutscenePlayer {
  private index = 0;
  private revealed = 0;

  constructor(private readonly script: Cutscene) {}

  get step(): CutsceneStep | undefined {
    return this.script.steps[this.index];
  }

  get stepIndex(): number {
    return this.index;
  }

  get done(): boolean {
    return this.index >= this.script.steps.length;
  }

  /** True while the current line is still being typed out. */
  get typing(): boolean {
    return this.revealed < this.fullText.length;
  }

  get visibleText(): string {
    return this.fullText.slice(0, Math.floor(this.revealed));
  }

  update(dt: number): void {
    if (this.typing)
      this.revealed = Math.min(this.fullText.length, this.revealed + dt * CHARS_PER_SECOND);
  }

  /** First press finishes the line; the next press moves on. */
  advance(): void {
    if (this.done) return;
    if (this.typing) {
      this.revealed = this.fullText.length;
      return;
    }
    this.index++;
    this.revealed = 0;
  }

  private get fullText(): string {
    const step = this.step;
    if (!step) return '';
    return step.type === 'card' ? step.title : step.text;
  }
}
