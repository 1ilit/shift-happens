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

