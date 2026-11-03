import type { Vec2 } from '../core/math';

export const Tile = {
  Empty: 0,
  Solid: 1,
  Brittle: 2,
  Fluid: 3,
} as const;

export type TileType = (typeof Tile)[keyof typeof Tile];

const CHAR_TO_TILE: Readonly<Record<string, TileType>> = {
  '.': Tile.Empty,
  '#': Tile.Solid,
  B: Tile.Brittle,
  '~': Tile.Fluid,
  P: Tile.Empty,
  G: Tile.Empty,
};

/**
 * A room's tiles. Tile (tx, ty) covers [tx, tx+1] x [ty, ty+1] in world units,
 * with ty = 0 at the bottom so world y points up (matching Three.js).
 */
export class TileGrid {
  private readonly tiles: Uint8Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.tiles = new Uint8Array(width * height);
  }

  inBounds(tx: number, ty: number): boolean {
    return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height;
  }

  /** Out-of-bounds reads as solid so nothing escapes the room. */
  get(tx: number, ty: number): TileType {
    if (!this.inBounds(tx, ty)) return Tile.Solid;
    return this.tiles[ty * this.width + tx] as TileType;
  }

  set(tx: number, ty: number, tile: TileType): void {
    if (!this.inBounds(tx, ty)) return;
    this.tiles[ty * this.width + tx] = tile;
  }

  isBlocking(tx: number, ty: number): boolean {
    const tile = this.get(tx, ty);
    return tile === Tile.Solid || tile === Tile.Brittle;
  }

  forEach(fn: (tx: number, ty: number, tile: TileType) => void): void {
    for (let ty = 0; ty < this.height; ty++) {
      for (let tx = 0; tx < this.width; tx++) fn(tx, ty, this.get(tx, ty));
    }
  }
}

export interface RoomData {
  grid: TileGrid;
  /** Bottom-centre of the spawn tile. */
  spawn: Vec2;
  /** Centre of the goal tile. */
  goal: Vec2;
}

/** Parses an ASCII room (see legend in data/rooms). Throws on malformed input. */
export function parseRoom(source: string): RoomData {
  const rows = source
    .split('\n')
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0);
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  if (height === 0 || width === 0) throw new Error('Room is empty');

  const grid = new TileGrid(width, height);
  let spawn: Vec2 | null = null;
  let goal: Vec2 | null = null;

  for (const [r, row] of rows.entries()) {
    if (row.length !== width) {
      throw new Error(`Room row ${r} has width ${row.length}, expected ${width}`);
    }
    const ty = height - 1 - r;
    for (const [tx, ch] of [...row].entries()) {
      const tile = CHAR_TO_TILE[ch];
      if (tile === undefined) throw new Error(`Unknown room character "${ch}" at ${tx},${r}`);
      grid.set(tx, ty, tile);
      if (ch === 'P') spawn = { x: tx + 0.5, y: ty };
      if (ch === 'G') goal = { x: tx + 0.5, y: ty + 0.5 };
    }
  }

  if (!spawn) throw new Error('Room has no spawn (P)');
  if (!goal) throw new Error('Room has no goal (G)');
  return { grid, spawn, goal };
}
