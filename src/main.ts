// The game's hand-drawn typeface (Latin only, to keep the download small).
import '@fontsource/gaegu/latin-400.css';
import '@fontsource/gaegu/latin-700.css';
import { EventBus } from './core/events';
import { GameLoop } from './core/loop';
import { SceneManager } from './core/scene';
import { DEFAULT_BINDINGS } from './data/bindings';
import { CAMPAIGN } from './data/campaign';
import { GameFlow } from './game/flow';
import type { GameContext, GameEvents } from './game-context';
import type { CloseUpSpec } from './painted/close-up';
import type { SceneApi } from './painted/scene-api';
import { Renderer } from './render/renderer';
import { Input } from './systems/input';
import { Pointer } from './systems/pointer';
import { Story } from './painted/story';
import { installCursors } from './ui/cursors';

function element<T extends HTMLElement>(selector: string): T {
  const node = document.querySelector<T>(selector);
  if (!node) throw new Error(`Missing ${selector} element`);
  return node;
}

/**
 * Entry point. Default: the fresh start (opening crawl, then the scenes in order).
 * Development options:
 *   ?scene=N  straight into scene N (1 Vent, 2 Onboarding, 3 First Shift, 4 Tide Pool,
 *             5 Leaf), or by name: office, breakroom, ledge, tidepool, leaf, canopy
 *   &at=...   ...and skip ahead inside it to a checkpoint:
 *             onboarding: errands (all three done; walk to the exit for the sign-off)
 *             office: clocked, interns, five, night, dawn
 *             tidepool: clocked, shuttle
 *             leaf: inside (past the guard cells), five (5 PM, elevator open)
 *   &game=   opens a minigame (dev only): sponge, brewer (breakroom); tap, co2 (leaf)
 *   ?map      map of all scenes with paths and key spots labelled
 *   ?cast     character design sheet (redesign drafts beside the current looks)
 *   ?paint    background painting preview (&layout for the unpainted shapes, &scene=N)
 *   ?old      the previous version (title, campaign); ?step=N jumps into it
 */
function boot(): void {
  installCursors();
  const params = new URLSearchParams(window.location.search);
  if (params.has('map')) {
    // Map of the scenes so far; doesn't start the game.
    void import('./art/map').then((m) => m.showSceneMap());
    return;
  }
  if (params.has('cast')) {
    // Character design sheet (Onboarding and the Office); doesn't start the game.
    void import('./art/cast-sheet').then((m) => m.showCastSheet());
    return;
  }
  if (params.has('paint')) {
    // Background painting preview; doesn't start the game.
    void import('./art/preview').then((m) =>
      m.showPaintingPreview(
        Number(params.get('scene') ?? 1),
        params.has('layout'),
        params.has('brush'),
      ),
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

  // The fresh start: opening crawl, then the scenes. `?old` opens the previous version.
  if (!params.has('old') && !params.has('step')) {
    const story = new Story(ctx, scenes, { overlay, fade: element('#fade'), pointer });
    const scene = params.get('scene');
    if (scene) story.jumpTo(scene, params.get('at'));
    else story.start();
    // Dev-only console hook; Vite strips this branch from production builds.
    if (import.meta.env.DEV) Object.assign(window, { __story: story });
    // Dev shortcut: &game=sponge|brewer (break room) or tap|co2 (leaf) opens that minigame.
    const game = params.get('game');
    if (import.meta.env.DEV && game) {
      void Promise.all([
        import('./painted/minigames/breakroom'),
        import('./painted/minigames/leaf'),
      ]).then(async ([b, l]) => {
        const games: Record<string, (api: SceneApi) => CloseUpSpec> = {
          sponge: () => b.spongeCloseUp().spec,
          brewer: () => b.brewerCloseUp().spec,
          tap: () => l.xylemTapCloseUp().spec,
          co2: (api) => l.co2CloseUp(api).spec,
        };
        const make = games[game];
        if (!make) return;
        while (!story.current) await new Promise((r) => setTimeout(r, 100));
        await new Promise((r) => setTimeout(r, 600));
        void story.current.openCloseUp(make);
      });
    }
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
