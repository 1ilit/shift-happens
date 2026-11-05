import type { Scene } from '../core/scene';
import type { GameContext } from '../game-context';
import { CutsceneStage } from '../render/clay/cutscene-stage';
import { PostStack } from '../render/post';
import type { Cutscene, SpeakerId } from '../story/cutscene';
import { CutscenePlayer } from '../story/cutscene-player';
import { CutsceneView } from '../ui/cutscene-view';

/** Everyone who speaks in a script, minus bodiless voices. You are always on stage. */
function castOf(script: Cutscene): SpeakerId[] {
  const ids = new Set<SpeakerId>(['you']);
  for (const step of script.steps) if (step.type === 'say') ids.add(step.speaker);
  ids.delete('narrator');
  return [...ids];
}

/**
 * Plays one cutscene: the clay cast acts it out on a little stage while the overlay
 * shows the text. Esc skips. Calls `onComplete` once at the end.
 */
export class CutsceneScene implements Scene {
  private readonly player: CutscenePlayer;
  private readonly view: CutsceneView;
  private readonly stage: CutsceneStage;
  private clicked = false;
  private finished = false;
  private lastStep = -1;
  private time = 0;

  constructor(
    private readonly ctx: GameContext,
    script: Cutscene,
    private readonly overlay: HTMLElement,
    private readonly onComplete: () => void,
  ) {
    this.player = new CutscenePlayer(script);
    this.view = new CutsceneView(() => (this.clicked = true));
    this.stage = new CutsceneStage(castOf(script));
  }

  enter(): void {
    const { renderer } = this.ctx;
    renderer.scene.background = null;
    renderer.scene.add(this.stage.root);
    renderer.camera.fov = 32;
    renderer.setPost(new PostStack(renderer.webgl, renderer.scene, renderer.camera));
    this.overlay.append(this.view.element);
  }

  exit(): void {
    this.view.dispose();
    this.stage.dispose();
    this.ctx.renderer.setPost(null);
    this.ctx.renderer.camera.fov = 40;
    this.ctx.renderer.camera.updateProjectionMatrix();
  }

  update(dt: number): void {
    if (this.finished) return;
    const { input } = this.ctx;
    if (input.wasPressed('pause')) {
      this.finish();
      return;
    }
    const pressed =
      this.clicked ||
      input.wasPressed('confirm') ||
      input.wasPressed('ability') ||
      input.wasPressed('jump');
    this.clicked = false;
    if (pressed) this.player.advance();
    this.player.update(dt);
    if (this.player.done) {
      this.finish();
      return;
    }
    if (this.player.stepIndex !== this.lastStep) {
      this.lastStep = this.player.stepIndex;
      const step = this.player.step;
      if (step?.type === 'say') this.stage.setActive(step.speaker, step.mood ?? 'neutral');
      else this.stage.setActive(null);
    }
  }

  render(_alpha: number, frameDt: number): void {
    this.time += frameDt;
    const talking = this.player.step?.type === 'say' && this.player.typing;
    this.stage.update(Math.min(frameDt, 0.1), this.time, talking);
    this.stage.frame(this.ctx.renderer.camera);
    if (!this.finished) this.view.render(this.player);
    this.ctx.renderer.render();
  }

  private finish(): void {
    this.finished = true;
    this.onComplete();
  }
}
