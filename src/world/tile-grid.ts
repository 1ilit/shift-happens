export const Tile = {
  Empty: 0,
  Solid: 1,
  Brittle: 2,
  Fluid: 3,
} as const;

export type TileType = (typeof Tile)[keyof typeof Tile];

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
