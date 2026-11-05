import type { Scene, SceneManager } from '../core/scene';
import { CAMPAIGN } from '../data/campaign';
import type { GameContext } from '../game-context';
import { CutsceneScene } from '../scenes/cutscene-scene';
import { AdventureScene } from '../scenes/adventure-scene';
import type { Pointer } from '../systems/pointer';
import { TitleScene } from '../scenes/title-scene';
import { clearSave, loadSave, writeSave } from './save';

const FADE_MS = 280;

export interface FlowElements {
  overlay: HTMLElement;
  fade: HTMLElement;
  pointer: Pointer;
}

/**
 * Runs the game from title to credits: builds the scene for each campaign step,
 * saves progress, and fades between scenes. Scenes only report "done" or "quit".
 */
export class GameFlow {
  private current: Scene | null = null;
  private transitioning = false;

  constructor(
    private readonly ctx: GameContext,
    private readonly scenes: SceneManager,
    private readonly ui: FlowElements,
    private readonly devMode: boolean,
  ) {}

  /** The active chapter, for dev tools. */
  get activeChapter(): AdventureScene | null {
    return this.current instanceof AdventureScene ? this.current : null;
  }

  showTitle(): void {
    this.transition(
      () =>
        new TitleScene(
          this.ctx,
          this.ui.overlay,
          CAMPAIGN,
          loadSave(),
          {
            newGame: () => {
              clearSave();
              this.play(0);
            },
            continueGame: (step) => this.play(step),
            playStep: (step) => this.play(step),
          },
          this.devMode,
        ),
    );
  }

  /** Starts a campaign step by index; past the end returns to the title. */
  play(index: number): void {
    const step = CAMPAIGN[index];
    if (!step) {
      this.showTitle();
      return;
    }
    const previous = loadSave();
    writeSave({ step: index, furthest: Math.max(index, previous?.furthest ?? 0) });

    const next = () => this.play(index + 1);
    if (step.kind === 'cutscene') {
      this.transition(() => new CutsceneScene(this.ctx, step.cutscene, this.ui.overlay, next));
    } else {
      this.transition(
        () =>
          new AdventureScene(this.ctx, step.chapter, {
            overlay: this.ui.overlay,
            fade: this.ui.fade,
            pointer: this.ui.pointer,
            onComplete: next,
            onQuit: () => this.showTitle(),
          }),
      );
    }
  }

  /** Fades out, swaps scenes, fades in. Ignores requests made mid-transition. */
  private transition(make: () => Scene): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.ui.fade.classList.add('on');
    window.setTimeout(() => {
      const scene = make();
      this.current = scene;
      this.scenes.switchTo(scene);
      this.ui.fade.classList.remove('on');
      this.transitioning = false;
    }, FADE_MS);
  }
}
