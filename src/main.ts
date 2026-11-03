import { EventBus } from './core/events';
import { GameLoop } from './core/loop';
import { SceneManager } from './core/scene';
import { DEFAULT_BINDINGS } from './data/bindings';
import { TEST_ROOM } from './data/rooms/test-room';
import type { GameContext, GameEvents } from './game-context';
import { Renderer } from './render/renderer';
import { BiomeScene } from './scenes/biome-scene';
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

  // The HUD subscribes before the first scene starts, so it sees `room:started`.
  new Hud(hudRoot, events);

  const scenes = new SceneManager();
  const biome = new BiomeScene(ctx, TEST_ROOM);
  scenes.switchTo(biome);

  // Dev-only console hook; Vite strips this branch from production builds.
  if (import.meta.env.DEV) {
    Object.assign(window, { __shift: { player: () => biome.debugPlayer() } });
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
