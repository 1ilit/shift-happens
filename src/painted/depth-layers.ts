import {
  CanvasTexture,
  type Color,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Scene,
} from 'three';
import type { DepthSprite } from '../art/layers';

/**
 * Standing objects cut out of the drawing, so characters can walk behind them. Everything
 * is drawn back to front by where it meets the ground: each object's draw order is its
 * base line, and characters use their feet (see `Actor`), so whoever is further forward
 * is drawn over whatever is further back.
 */
export class DepthLayers {
  private readonly disposables: { dispose(): void }[] = [];
  private readonly materials: MeshBasicMaterial[] = [];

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
      mesh.position.set(
        sprite.x + sprite.canvas.width / 2,
        -(sprite.y + sprite.canvas.height / 2),
        2000,
      );
      // Foreground pieces (base at infinity) go over everything.
      mesh.renderOrder = Math.min(sprite.baseY, 1e6);
      world.add(mesh);
      this.disposables.push(texture, geometry, material);
      this.materials.push(material);
    }
  }

  /** Multiplies every piece by a colour (white = as drawn): for the night shift. */
  tint(color: Color): void {
    for (const m of this.materials) m.color.copy(color);
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
