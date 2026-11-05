import { EventBus } from './core/events';
import { GameLoop } from './core/loop';
import { SceneManager } from './core/scene';
import { DEFAULT_BINDINGS } from './data/bindings';
import { CAMPAIGN } from './data/campaign';
import { GameFlow } from './game/flow';
import type { GameContext, GameEvents } from './game-context';
import { Renderer } from './render/renderer';
import { Input } from './systems/input';
import { Pointer } from './systems/pointer';
import { IntroCrawl } from './painted/intro-crawl';
import { PaintedScene } from './painted/painted-scene';

function element<T extends HTMLElement>(selector: string): T {
  const node = document.querySelector<T>(selector);
  if (!node) throw new Error(`Missing ${selector} element`);
  return node;
}

/**
 * Entry point. Default: the fresh start (opening crawl, then Scene 1).
 * Development options:
 *   ?paint    background painting preview (?paint&layout for the unpainted shapes)
 *   ?old      the previous version (title, campaign); ?step=N jumps into it
 */
function boot(): void {
  const params = new URLSearchParams(window.location.search);
  if (params.has('paint')) {
    // Background painting preview; doesn't start the game.
    void import('./art/preview').then((m) =>
      m.showPaintingPreview(params.has('layout'), params.has('brush')),
    );
    return;
  }
  const canvas = element<HTMLCanvasElement>('#game');
  const events = new EventBus<GameEvents>();
  const input = new Input(DEFAULT_BINDINGS);
  input.attach(window);
  const pointer = new Pointer(canvas);
  const ctx: GameContext = { events, input, renderer: new Renderer(canvas) };
  const scenes = new SceneManager();
  const overlay = element('#overlay');

  // The fresh start: opening crawl → Scene 1 (the Vent). `?old` opens the previous version.
  if (!params.has('old') && !params.has('step')) {
    const vent = new PaintedScene(ctx, {
      pointer,
      onExit: () => {
        const card = document.createElement('div');
        card.className = 'end-card';
        card.textContent = 'Next: Scene 2, where you meet HR. (Coming soon)';
        overlay.append(card);
      },
    });
    scenes.switchTo(new IntroCrawl(ctx, overlay, () => scenes.switchTo(vent)));
    startLoop(input, pointer, scenes);
    return;
  }

  const flow = new GameFlow(
    ctx,
    scenes,
    { overlay, fade: element('#fade'), pointer },
    import.meta.env.DEV,
  );

  if (params.has('step')) {
    const step = Number(params.get('step'));
    flow.play(Number.isInteger(step) ? Math.min(Math.max(step, 0), CAMPAIGN.length - 1) : 0);
  } else {
    flow.showTitle();
  }

  // Dev-only console hook; Vite strips this branch from production builds.
  if (import.meta.env.DEV) {
    Object.assign(window, {
      __shift: {
        chapter: () => flow.activeChapter?.debug(),
        play: (step: number) => flow.play(step),
      },
    });
  }

  startLoop(input, pointer, scenes);
}

function startLoop(input: Input, pointer: Pointer, scenes: SceneManager): void {
  new GameLoop({
    update: (dt) => {
      input.poll();
      pointer.poll();
      scenes.update(dt);
    },
    render: (alpha, frameDt) => scenes.render(alpha, frameDt),
  }).start();
}

boot();
