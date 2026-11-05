import type { Scene, SceneManager } from '../core/scene';
import type { GameContext } from '../game-context';
import type { Pointer } from '../systems/pointer';
import { IntroCrawl } from './intro-crawl';
import { PaintedScene } from './painted-scene';
import type { PaintedSceneSpec } from './scene-spec';
import { ONBOARDING_SCENE, VENT_SCENE } from './scenes';

/** The scenes in story order. */
const STORY: readonly PaintedSceneSpec[] = [VENT_SCENE, ONBOARDING_SCENE];

/** How long the screen takes to fade to black (matches #fade in style.css). */
const FADE_MS = 300;

export interface StoryUi {
  overlay: HTMLElement;
  fade: HTMLElement;
  pointer: Pointer;
}

/**
 * Plays the game from the opening crawl through the scenes in order, fading to black
 * between them. Walking off a scene's right edge leads to the next one.
 */
export class Story {
  private busy = false;

  constructor(
    private readonly ctx: GameContext,
    private readonly scenes: SceneManager,
    private readonly ui: StoryUi,
  ) {}

  /** From the very beginning: the crawl, then scene 1 (drawn while the crawl plays). */
  start(): void {
    const first = this.build(0);
    this.scenes.switchTo(
      new IntroCrawl(this.ctx, this.ui.overlay, () => this.scenes.switchTo(first)),
    );
  }

  /** Straight into a scene by index (for development). */
  jumpTo(index: number): void {
    this.scenes.switchTo(this.build(Math.max(0, Math.min(STORY.length - 1, index))));
  }

  private build(index: number): Scene {
    const spec = STORY[index] ?? VENT_SCENE;
    return new PaintedScene(this.ctx, {
      spec,
      pointer: this.ui.pointer,
      overlay: this.ui.overlay,
      onExit: () => {
        if (index + 1 < STORY.length) this.fadeTo(() => this.build(index + 1));
        else this.showEndCard();
      },
    });
  }

  /** Fades to black, builds and swaps in the next scene while it's dark, then fades in. */
  private fadeTo(make: () => Scene): void {
    if (this.busy) return;
    this.busy = true;
    const { fade } = this.ui;
    fade.classList.add('on');
    window.setTimeout(() => {
      this.scenes.switchTo(make());
      fade.classList.remove('on');
      this.busy = false;
    }, FADE_MS + 40);
  }

  private showEndCard(): void {
    const card = document.createElement('div');
    card.className = 'end-card';
    card.textContent = 'To be continued...';
    this.ui.overlay.append(card);
  }
}
