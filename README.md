# Shift Happens

https://1ilit.itch.io/shift-happens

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

## License

[MIT](LICENSE)
