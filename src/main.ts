// The game's hand-drawn typeface (Latin only, to keep the download small).
import '@fontsource/gaegu/latin-400.css';
import '@fontsource/gaegu/latin-700.css';
import { GameLoop } from './core/loop';
import { SceneManager } from './core/scene';
import type { GameContext } from './game-context';
import type { CloseUpSpec } from './painted/close-up';
import type { SceneApi } from './painted/scene-api';
import { Story } from './painted/story';
import { Renderer } from './render/renderer';
import { Input, KEY_BINDINGS } from './systems/input';
import { Pointer } from './systems/pointer';
import { installCursors } from './ui/cursors';

/** Entry point: the title screen, then the opening crawl, then the scenes in order. */
const params = new URLSearchParams(import.meta.env.DEV ? window.location.search : '');

function element<T extends HTMLElement>(selector: string): T {
  const node = document.querySelector<T>(selector);
  if (!node) throw new Error(`Missing ${selector} element`);
  return node;
}

/**
 * The scenes paint their signs onto canvases, and a canvas can't wait for a web font: it just uses
 * the fallback (wider, so the words spill off their boards).
 */
async function loadFonts(): Promise<void> {
  const font = "'Gaegu'";
  await Promise.race([
    Promise.all([document.fonts.load(`400 24px ${font}`), document.fonts.load(`700 24px ${font}`)]),
    new Promise((resolve) => window.setTimeout(resolve, 3000)),
  ]).catch(() => undefined);
}

/** The dev-only pages that aren't the game. Returns true if one was opened. */
function openDevPage(): boolean {
  if (params.has('map')) {
    void import('./art/map').then((m) => m.showSceneMap());
    return true;
  }
  if (params.has('cast')) {
    void import('./art/cast-sheet').then((m) => m.showCastSheet());
    return true;
  }
  if (params.has('paint')) {
    void import('./art/preview').then((m) =>
      m.showPaintingPreview(
        Number(params.get('scene') ?? 1),
        params.has('layout'),
        params.has('brush'),
      ),
    );
    return true;
  }
  return false;
}

function boot(): void {
  installCursors();
  if (openDevPage()) return;

  const canvas = element<HTMLCanvasElement>('#game');
  const input = new Input(KEY_BINDINGS);
  input.attach(window);
  const pointer = new Pointer(canvas);
  const ctx: GameContext = { input, renderer: new Renderer(canvas) };
  const scenes = new SceneManager();
  const story = new Story(ctx, scenes, {
    overlay: element('#overlay'),
    fade: element('#fade'),
    pointer,
  });

  const scene = params.get('scene');
  if (scene) story.jumpTo(scene, params.get('at'));
  else story.start();

  if (import.meta.env.DEV) {
    Object.assign(window, { __story: story });
    const game = params.get('game');
    if (game) void openDevGame(story, game);
  }

  new GameLoop({
    update: (dt) => {
      input.poll();
      pointer.poll();
      scenes.update(dt);
    },
    render: (alpha, frameDt) => scenes.render(alpha, frameDt),
  }).start();
}

/** A minigame opened straight from the address bar, and the checklist item a win ticks. */
interface DevGame {
  spec: CloseUpSpec;
  done?: () => boolean;
  tick?: string;
}

const DEV_GAMES: Record<string, () => Promise<(api: SceneApi) => DevGame>> = {
  sponge: async () => {
    const m = await import('./painted/minigames/breakroom');
    return () => m.spongeCloseUp();
  },
  brewer: async () => {
    const m = await import('./painted/minigames/breakroom');
    return () => m.brewerCloseUp();
  },
  tap: async () => {
    const m = await import('./painted/minigames/leaf');
    return () => m.xylemTapCloseUp();
  },
  co2: async () => {
    const m = await import('./painted/minigames/leaf');
    return (api) => m.co2CloseUp(api);
  },
  starch: async () => {
    const m = await import('./painted/minigames/leaf-night');
    return () => ({ ...m.starchCloseUp(), tick: 'starch' });
  },
  vent: async () => {
    const m = await import('./painted/minigames/leaf-night');
    return () => ({ ...m.guttationCloseUp(), tick: 'vent' });
  },
  repair: async () => {
    const m = await import('./painted/minigames/leaf-night');
    return () => ({ ...m.repairCloseUp(), tick: 'repair' });
  },
  outbreak: async () => {
    const m = await import('./painted/minigames/outbreak');
    return () => ({ ...m.outbreakCloseUp(), tick: 'flush' });
  },
  wrack: async () => {
    const m = await import('./painted/minigames/wrack');
    return () => ({ ...m.wrackCloseUp(), tick: 'request' });
  },
  steps: async () => {
    const m = await import('./painted/minigames/first-steps');
    return () => ({ ...m.firstStepsCloseUp(), tick: 'tik' });
  },
};

/** Waits for the scene to load, then opens the named minigame in it. */
async function openDevGame(story: Story, name: string): Promise<void> {
  const load = DEV_GAMES[name];
  if (!load) return;
  const make = await load();
  while (!story.current) await new Promise((r) => setTimeout(r, 100));
  await new Promise((r) => setTimeout(r, 600));
  let onWin: (() => void) | undefined;
  await story.current.openCloseUp((api) => {
    const game = make(api);
    onWin = () => {
      if (game.tick && game.done?.()) api.checklist.tick(game.tick);
    };
    return game.spec;
  });
  onWin?.();
}

void loadFonts().then(boot);
