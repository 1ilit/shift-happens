import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  type Material,
  type BufferGeometry,
} from 'three';
import { Tile, type TileGrid, type TileType } from '../world/tile-grid';
import { PALETTE } from './palette';

const TILE_DEPTH = 3;
const HIDDEN = new Matrix4().makeScale(0, 0, 0);

const key = (tx: number, ty: number) => `${tx},${ty}`;

/** Draws a level's tiles with one instanced mesh per tile type. */
export class RoomView {
  readonly root = new Group();
  private readonly brittleIndex = new Map<string, number>();
  private readonly brittle: InstancedMesh;
  private readonly disposables: (BufferGeometry | Material)[] = [];

  constructor(grid: TileGrid) {
    const box = new BoxGeometry(1, 1, TILE_DEPTH);
    const fluidBox = new BoxGeometry(1, 1, TILE_DEPTH * 0.9);
    const solidMat = new MeshStandardMaterial({ color: PALETTE.solid, roughness: 0.9 });
    const brittleMat = new MeshStandardMaterial({ color: PALETTE.brittle, roughness: 0.5 });
    const fluidMat = new MeshStandardMaterial({
      color: PALETTE.fluid,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      roughness: 0.1,
    });
    this.disposables.push(box, fluidBox, solidMat, brittleMat, fluidMat);

    const cells: Record<TileType, [number, number][]> = {
      [Tile.Empty]: [],
      [Tile.Solid]: [],
      [Tile.Brittle]: [],
      [Tile.Fluid]: [],
    };
    grid.forEach((tx, ty, tile) => cells[tile].push([tx, ty]));

    this.root.add(this.instanced(box, solidMat, cells[Tile.Solid]));
    this.brittle = this.instanced(box, brittleMat, cells[Tile.Brittle]);
    cells[Tile.Brittle].forEach(([tx, ty], i) => this.brittleIndex.set(key(tx, ty), i));
    this.root.add(this.brittle);
    const fluid = this.instanced(fluidBox, fluidMat, cells[Tile.Fluid]);
    fluid.renderOrder = 1;
    this.root.add(fluid);
  }

  breakTile(tx: number, ty: number): void {
    const index = this.brittleIndex.get(key(tx, ty));
    if (index === undefined) return;
    this.brittle.setMatrixAt(index, HIDDEN);
    this.brittle.instanceMatrix.needsUpdate = true;
    this.brittleIndex.delete(key(tx, ty));
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }

  private instanced(
    geometry: BufferGeometry,
    material: Material,
    cells: [number, number][],
  ): InstancedMesh {
    const mesh = new InstancedMesh(geometry, material, Math.max(1, cells.length));
    mesh.count = cells.length;
    const m = new Matrix4();
    cells.forEach(([tx, ty], i) => mesh.setMatrixAt(i, m.makeTranslation(tx + 0.5, ty + 0.5, 0)));
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  }
}
