import type { Vec2 } from '../core/math';
import { FORM_ORDER, PLUMES, SPIKER, type FormId } from '../data/tuning';
import type { LevelEntity } from './level-entities';
import { Tile, TileGrid, type TileType } from './tile-grid';

/** A level as authored in data/levels: an ASCII map plus its text and starting state. */
export interface LevelDefinition {
  id: string;
  title: string;
  /** Rows of characters; see MAP_LEGEND. */
  map: string;
  /** Forms the player has when the level starts. */
  startForms: readonly FormId[];
  /** Tutorial memo text, keyed by the digit placed in the map. */
  memos?: Readonly<Record<string, string>>;
  /** Shown when a form is unlocked by an `U` pickup. */
  unlockMessages?: Partial<Record<FormId, string>>;
  /** Form granted by `U` pickups in this level. */
  unlockForm?: FormId;
}

/**
 * Map legend. Tiles: `#` solid, `B` brittle, `~` fluid, `.` empty.
 * Entities (on an empty tile unless noted): `P` spawn, `C` checkpoint, `f` food,
 * `U` form unlock, `e` spiker enemy, `G` goal, `0`–`9` tutorial memo,
 * `V` vent (a solid tile that erupts a plume upward).
 */
const TILE_CHARS: Readonly<Record<string, TileType>> = {
  '.': Tile.Empty,
  '#': Tile.Solid,
  B: Tile.Brittle,
  '~': Tile.Fluid,
  V: Tile.Solid,
};
const ENTITY_CHARS = new Set(['P', 'C', 'f', 'U', 'e', 'G', ...'0123456789']);

export interface LevelData {
  definition: LevelDefinition;
  grid: TileGrid;
  /** Bottom-centre of the spawn tile. */
  spawn: Vec2;
  entities: LevelEntity[];
}

/** Parses a level definition into a tile grid and entities. Throws on malformed maps. */
export function parseLevel(definition: LevelDefinition): LevelData {
  const rows = definition.map
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0);
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  if (height === 0 || width === 0) throw new Error(`Level ${definition.id} is empty`);

  const grid = new TileGrid(width, height);
  const entities: LevelEntity[] = [];
  const vents: { tx: number; ty: number }[] = [];
  let spawn: Vec2 | null = null;
  let nextId = 1;

  for (const [r, row] of rows.entries()) {
    if (row.length !== width) {
      throw new Error(`Level ${definition.id} row ${r} has width ${row.length}, expected ${width}`);
    }
    const ty = height - 1 - r;
    for (const [tx, ch] of [...row].entries()) {
      const tile = TILE_CHARS[ch] ?? (ENTITY_CHARS.has(ch) ? Tile.Empty : undefined);
      if (tile === undefined) {
        throw new Error(
          `Level ${definition.id}: unknown character "${ch}" at column ${tx}, row ${r}`,
        );
      }
      grid.set(tx, ty, tile);

      const feet = { x: tx + 0.5, y: ty };
      const centre = { x: tx + 0.5, y: ty + 0.5 };
      const id = nextId++;
      if (ch === 'P') spawn = feet;
      else if (ch === 'C') entities.push({ kind: 'checkpoint', id, feet, active: false });
      else if (ch === 'f') entities.push({ kind: 'food', id, pos: centre, eaten: false });
      else if (ch === 'G') entities.push({ kind: 'goal', id, pos: centre, reached: false });
      else if (ch === 'V') vents.push({ tx, ty });
      else if (ch === 'U') {
        const form = definition.unlockForm ?? FORM_ORDER[1] ?? 'flagellate';
        entities.push({ kind: 'unlock', id, pos: centre, form, taken: false });
      } else if (ch === 'e') {
        const half = SPIKER.size / 2;
        const pos = { x: feet.x, y: feet.y + half };
        entities.push({
          kind: 'spiker',
          id,
          body: { pos, half: { x: half, y: half }, vel: { x: 0, y: 0 } },
          dir: 1,
          spawn: { ...pos },
        });
      } else if (/[0-9]/.test(ch)) {
        entities.push({ kind: 'memo', id, pos: centre, key: ch, shown: false });
      }
    }
  }

  // Plumes need the finished grid to know how tall they can rise.
  for (const [i, { tx, ty }] of vents.entries()) {
    let height = 0;
    while (height < PLUMES.maxHeight && !grid.isBlocking(tx, ty + 1 + height)) height++;
    entities.push({
      kind: 'plume',
      id: nextId++,
      base: { x: tx + 0.5, y: ty + 1 },
      height,
      offset: (i % 3) * (PLUMES.period / 3),
      phase: 'idle',
    });
  }

  if (!spawn) throw new Error(`Level ${definition.id} has no spawn (P)`);
  return { definition, grid, spawn, entities };
}
