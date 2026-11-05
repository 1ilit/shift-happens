import {
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Scene,
} from 'three';
import type { DepthSprite } from '../art/layers';

/**
 * Standing objects cut out of the drawing, layered with the player: each one whose base
 * is nearer the camera than the player's feet draws in front of him, the rest behind.
 */
export class DepthLayers {
  private readonly layers: { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; baseY: number }[] = [];
  private readonly disposables: { dispose(): void }[] = [];

  constructor(world: Scene, sprites: readonly DepthSprite[]) {
    for (const sprite of sprites) {
      const texture = new CanvasTexture(sprite.canvas);
      texture.colorSpace = SRGBColorSpace;
      const geometry = new PlaneGeometry(sprite.canvas.width, sprite.canvas.height);
      const material = new MeshBasicMaterial({
        map: texture,
        toneMapped: false,
        alphaTest: 0.5,
        depthTest: false,
        depthWrite: false,
      });
      const mesh = new Mesh(geometry, material);
      // Near the camera, so objects in front also hide the player's shadow.
      mesh.position.set(
        sprite.x + sprite.canvas.width / 2,
        -(sprite.y + sprite.canvas.height / 2),
        2000,
      );
      world.add(mesh);
      this.layers.push({ mesh, baseY: sprite.baseY });
      this.disposables.push(texture, geometry, material);
    }
  }

  /** Puts each object in front of or behind someone standing with their feet at `feetY`. */
  sort(feetY: number): void {
    for (const layer of this.layers) {
      const inFront = layer.baseY > feetY;
      layer.mesh.renderOrder = inFront ? 100 : -5;
      layer.mesh.material.depthWrite = inFront;
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
