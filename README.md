# Shift Happens

A very long first week at work. You're a brand-new microbe hired at the oldest company on
Earth, Life, and all you want is one day off to see the sun. A pencil-drawn point-and-click
made for GitHub Game Off 2026 (theme: **SHIFT**).

## Running it

Needs Node 20.19 or newer.

```sh
npm install
npm run dev      # local dev server
npm run build    # production build in dist/
npm run check    # typecheck, lint and format check
```

## How the code is laid out

| Folder                      | What's in it                                                              |
| --------------------------- | ------------------------------------------------------------------------- |
| `src/painted/`              | The game: scenes, walking, dialogue, minigames, endings, the title screen |
| `src/painted/scripts/`      | One script per scene: who's there, what you can click, what happens       |
| `src/painted/minigames/`    | The arcade close-ups (one verb each)                                      |
| `src/art/scenes/`           | The background paintings, drawn in code, plus their walkable paths        |
| `src/render/blob/`          | The characters: pencil drawings on soft 3D blobs                          |
| `src/audio/`                | All sound and music, synthesized with Web Audio (no audio files)          |
| `src/ui/`                   | Settings, cursors and the stylesheet                                      |
| `src/core/`, `src/systems/` | The game loop, scene switching, mouse and keyboard                        |

Everything you see is drawn by code at load time; there are no image assets.

## Dev shortcuts

These only work under `npm run dev`. The published build ignores them.

| URL                           | Opens                                                    |
| ----------------------------- | -------------------------------------------------------- |
| `/?scene=beach`               | Straight into a scene, by name or number (1 is the vent) |
| `/?scene=beach&at=five`       | ...skipping ahead to a checkpoint inside it (list below) |
| `/?scene=blood&game=outbreak` | ...and opening a minigame (`main.ts` lists them)         |
| `/?map`                       | Every scene's paths and key spots                        |
| `/?cast`                      | The character design sheet                               |
| `/?banner`                    | The title screen without buttons, for store art          |

Checkpoints (`&at=`):

- `onboarding`: `errands`
- `office`: `clocked`, `interns`, `five`, `night`, `dawn`
- `tidepool`: `clocked`, `shuttle`
- `leaf`: `inside`, `five`
- `blood`: `clocked`, `five`, `night`, `dawn`
- `beach`: `clocked`, `five`
