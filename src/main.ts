import { EventBus } from './core/events';
import { GameLoop } from './core/loop';
import { SceneManager } from './core/scene';
import { DEFAULT_BINDINGS } from './data/bindings';
import { ACT1_VENT } from './data/levels/act1-vent';
import { TEST_ROOM } from './data/levels/test-room';
import type { GameContext, GameEvents } from './game-context';
import { Renderer } from './render/renderer';
import { LevelScene } from './scenes/level-scene';
import { LookdevScene } from './scenes/lookdev-scene';
import { Input } from './systems/input';
import { Hud } from './ui/hud';

function boot(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#game');
  const hudRoot = document.querySelector<HTMLElement>('#hud');
  if (!canvas || !hudRoot) throw new Error('Missing #game canvas or #hud element');

  const events = new EventBus<GameEvents>();
  const input = new Input(DEFAULT_BINDINGS);
  input.attach(window);
  const ctx: GameContext = { events, input, renderer: new Renderer(canvas) };

  const scenes = new SceneManager();
  const params = new URLSearchParams(window.location.search);
  if (params.has('lookdev')) {
    // Art-direction test scene: http://localhost:5180/?lookdev
    scenes.switchTo(new LookdevScene(ctx, hudRoot));
    if (import.meta.env.DEV) Object.assign(window, { __three: ctx.renderer });
  } else {
    // The HUD subscribes before the first scene starts, so it sees `room:started`.
    new Hud(hudRoot, events);
    // `?test` opens the mechanics sandbox; otherwise start at Act 1.
    const definition = params.has('test') ? TEST_ROOM : ACT1_VENT;
    const level = new LevelScene(ctx, definition);
    scenes.switchTo(level);

    // Dev-only console hook; Vite strips this branch from production builds.
    if (import.meta.env.DEV) {
      Object.assign(window, { __shift: { player: () => level.debugPlayer() } });
    }
  }

  new GameLoop({
    update: (dt) => {
      input.poll();
      scenes.update(dt);
    },
    render: (alpha, frameDt) => scenes.render(alpha, frameDt),
  }).start();
}

boot();
