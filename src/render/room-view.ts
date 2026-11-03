import {
  BoxGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Material,
  type BufferGeometry,
} from 'three';
import type { Vec2 } from '../core/math';
import { Tile, type TileGrid, type TileType } from '../world/tile-grid';
import { PALETTE } from './palette';

const TILE_DEPTH = 3;
const HIDDEN = new Matrix4().makeScale(0, 0, 0);

const key = (tx: number, ty: number) => `${tx},${ty}`;

/** Draws a room's tiles with one instanced mesh per tile type, plus the goal marker. */
export class RoomView {
  readonly root = new Group();
  private readonly brittleIndex = new Map<string, number>();
  private readonly brittle: InstancedMesh;
  private readonly goal: Mesh;
  private readonly disposables: (BufferGeometry | Material)[] = [];

  constructor(grid: TileGrid, goal: Vec2) {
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

    const goalGeo = new IcosahedronGeometry(0.45, 1);
    const goalMat = new MeshStandardMaterial({
      color: PALETTE.goal,
      emissive: PALETTE.goal,
      emissiveIntensity: 0.8,
      flatShading: true,
    });
    this.disposables.push(goalGeo, goalMat);
    this.goal = new Mesh(goalGeo, goalMat);
    this.goal.position.set(goal.x, goal.y, 0);
    this.root.add(this.goal);
  }

  breakTile(tx: number, ty: number): void {
    const index = this.brittleIndex.get(key(tx, ty));
    if (index === undefined) return;
    this.brittle.setMatrixAt(index, HIDDEN);
    this.brittle.instanceMatrix.needsUpdate = true;
    this.brittleIndex.delete(key(tx, ty));
  }

  update(time: number): void {
    this.goal.rotation.set(time * 0.7, time * 1.1, 0);
    this.goal.position.z = Math.sin(time * 2) * 0.15;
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
