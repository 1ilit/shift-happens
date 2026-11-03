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

| URL         | Opens                                                                     |
| ----------- | ------------------------------------------------------------------------- |
| `/`         | Act 1: Onboarding (the Vent)                                              |
| `/?test`    | Mechanics sandbox with every form unlocked                                |
| `/?lookdev` | Old art look test (rejected; kept for reference until new character refs) |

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
  data/      tuning numbers, key bindings, levels (ASCII maps + memo text)
  world/     tile grid, level parser, level entity types
  entities/  plain-data game objects (player)
  systems/   input, physics, forms, abilities, movement, player controller
  render/    Three.js renderer, camera, room/player views, effects
  scenes/    level scene (wires simulation, views and events together), look-dev scene
  ui/        DOM HUD and styles
```

Rules: simulation never imports Three.js; systems talk through the event bus; gameplay numbers live in `src/data/tuning.ts`.

Levels are ASCII maps in `src/data/levels/`. Legend: `#` solid, `B` brittle, `~` brine, `.` empty,
`P` spawn, `C` checkpoint, `f` food, `U` form unlock, `e` Spiker, `V` vent (erupts upward),
`G` goal, `0`–`9` onboarding memo (text in the level file).

In dev builds, `__shift.player()` in the browser console returns the live player state.
