# Shift Happens

A point-and-click adventure about a shape-shifting microbe climbing the corporate ladder of
life. Entry for GitHub Game Off 2026 (theme: **SHIFT**).

## Run it

```sh
npm install
npm run dev      # dev server with hot reload
npm run build    # production build into dist/
npm run check    # typecheck + lint + format check
```

Requires Node 20.19+.

| URL                       | Opens                                                                                                            |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `/`                       | The opening crawl, then the game from the start                                                                  |
| `/?scene=4`               | Straight into scene N (1 Vent, 2 Onboarding, 3 First Shift, 4 Tide Pool, 5 Leaf, 6 Bloodstream, 7 Beach)         |
| `/?scene=office`          | Or by name: `vent`, `onboarding`, `ledge`, `office`, `breakroom`, `tidepool`, `leaf`, `canopy`, `blood`, `beach` |
| `/?scene=office&at=night` | …skipping ahead inside the scene to a checkpoint (see below)                                                     |
| `/?map`                   | Map of all scenes, paths and key spots                                                                           |

Checkpoints (`&at=`), for testing late parts of a scene without replaying it:

- `onboarding`: `errands` (all three done; walk to the exit for HR's sign-off)
- `office`: `clocked`, `interns` (Mito found, hired), `five` (5 PM bell), `night`, `dawn`
- `tidepool`: `clocked`, `shuttle` (11:00, the shuttle pulls in)
- `leaf`: `inside` (past the guard cells), `five` (5 PM; the xylem elevator is open)
- `blood`: `clocked`, `five` (5 PM, punch in for overtime), `night`, `dawn` (5 AM, punch out)
- `beach`: `clocked`, `five` (5 PM, the final review is open)

## Controls

| Action                   | Mouse                             | Keyboard          |
| ------------------------ | --------------------------------- | ----------------- |
| Walk                     | Click the floor                   | WASD / arrows     |
| Interact (talk, take, …) | Click a thing                     | E (nearest thing) |
| Use an item              | Click it in the bar, then a thing | —                 |
| Deselect item            | Right click                       | —                 |
| Change form              | —                                 | Shift, or 1–3     |
| Next line of dialogue    | Click                             | Space / Enter / E |
| Pause / skip cutscene    | —                                 | Esc               |

## How it plays

Each act is a handful of connected screens. You talk to coworkers, collect items, solve their
problems, and dodge hostile mobs. Your forms are your verbs: the **Amoeba** squeezes under
boulders (and hides from chasers), the **Flagellate** swims against currents, the **Diatom**
is heavy. Vents erupt on a rhythm; Spikers patrol; chasers follow you on sight.

## Code layout

```text
src/
  adventure/  chapter data types, state, world simulation (movement, mobs, hazards), script runner
  core/       loop (fixed 60 Hz), typed event bus, scenes, math
  data/       forms, items, campaign order, chapters (screens + puzzles), story (cutscene text)
  game/       campaign flow (title → cutscenes → chapters → credits) and save data
  story/      cutscene format and player
  render/     renderer, painterly post-processing, clay/ (characters, props, sets, hazards)
  scenes/     title, cutscene and adventure scenes
  systems/    keyboard and mouse input
  ui/         HUD, dialogue box, menus, cutscene overlay, styles
```

Chapters are data: each screen lists its floor outline, props, hotspots (with `when`
conditions and `do` actions), obstacles, mobs and exits. Act 1 is in
`src/data/chapters/act1-vent.ts`; acts 2–7 are one-screen placeholders for now. All cutscene
text is in `src/data/story/cutscenes.ts`.

In dev builds, `__shift.chapter()` in the browser console returns live state, and
`__shift.chapter().goto('screen-id')` jumps to a screen.
