# Shift Happens

A shape-shifting microbe climbs the corporate ladder of life. Entry for GitHub Game Off 2026 (theme: **SHIFT**).

## Run it

```sh
npm install
npm run dev      # dev server with hot reload
npm run build    # production build into dist/
npm run check    # typecheck + lint + format check
```

Requires Node 20.19+.

## Controls (graybox)

| Action        | Keys                             |
| ------------- | -------------------------------- |
| Move          | A / D or arrows                  |
| Jump, swim up | W / Up / K                       |
| Form ability  | Space / J                        |
| Cycle form    | Shift                            |
| Pick form     | 1 Amoeba, 2 Flagellate, 3 Diatom |
| Restart room  | R                                |

## Code layout

```text
src/
  core/      loop (fixed 60 Hz), typed event bus, scenes, math
  data/      tuning numbers, key bindings, rooms (ASCII)
  world/     tile grid and room parser
  entities/  plain-data game objects (player)
  systems/   input, physics, forms, abilities, movement, player controller
  render/    Three.js renderer, camera, room/player views, effects
  scenes/    biome scene (wires simulation, views and events together)
  ui/        DOM HUD and styles
```

Rules: simulation never imports Three.js; systems talk through the event bus; gameplay numbers live in `src/data/tuning.ts`.

In dev builds, `__shift.player()` in the browser console returns the live player state.
