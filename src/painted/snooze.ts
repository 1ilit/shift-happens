import {
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Scene,
} from 'three';
import { audio } from '../audio/audio';
import type { Px } from './walk';

/** Seconds per snore: breathe in, then out with a little puff of z's. */
const CYCLE = 3.4;
/** How many z's are in the air at once, and how long each one floats. */
const COUNT = 3;
const FLOAT = 2.6;
/** Painting pixels: how far a z rises and drifts, and its size. */
const RISE = 110;
const DRIFT = 45;
const SIZE = 70;
/** How far away the snoring can be heard (painting pixels). */
const EARSHOT = 1100;

/**
 * Someone asleep: crayon z's drifting up from just above their head, one after another, growing and
 * fading as they go, and a snore (louder the closer the blob is).
 */
export class Snooze {
  private readonly geometry = new PlaneGeometry(1, 1);
  private readonly texture: CanvasTexture;
  private readonly zs: { mesh: Mesh; material: MeshBasicMaterial }[] = [];
  private clock = 0;
  private lastCycle = -1;

  constructor(
    world: Scene,
    private readonly at: () => Px,
    private readonly asleep: () => boolean,
  ) {
    const canvas = zCanvas();
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    for (let i = 0; i < COUNT; i++) {
      const material = new MeshBasicMaterial({
        map: this.texture,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
      const mesh = new Mesh(this.geometry, material);
      mesh.renderOrder = 1e6;
      world.add(mesh);
      this.zs.push({ mesh, material });
    }
  }

  /** Moves the z's along; `listener` is where the blob is (for how loud the snore is). */
  update(dt: number, listener: Px): void {
    const awake = !this.asleep();
    for (const { mesh } of this.zs) mesh.visible = !awake;
    if (awake) return;
    this.clock += dt;
    const [x, y] = this.at();
    this.zs.forEach(({ mesh, material }, i) => {
      // Each z starts a third of a float behind the one before.
      const t = (((this.clock / FLOAT + i / COUNT) % 1) + 1) % 1;
      const size = SIZE * (0.55 + t * 0.7);
      mesh.position.set(x + t * DRIFT + Math.sin(t * Math.PI * 2 + i) * 8, -(y - t * RISE), 3000);
      mesh.scale.set(size, size, 1);
      mesh.rotation.z = -0.2 + Math.sin(t * 4 + i) * 0.15;
      material.opacity = Math.min(1, t * 5) * (1 - t);
    });
    // A snore every cycle, if he's near enough to hear it.
    const cycle = Math.floor(this.clock / CYCLE);
    if (cycle === this.lastCycle) return;
    this.lastCycle = cycle;
    const near = 1 - Math.hypot(listener[0] - x, (listener[1] - y) * 1.5) / EARSHOT;
    if (near > 0) audio.play('snore', { volume: near, pitch: 0.95 + (cycle % 3) * 0.04 });
  }

  dispose(): void {
    for (const { mesh, material } of this.zs) {
      mesh.removeFromParent();
      material.dispose();
    }
    this.geometry.dispose();
    this.texture.dispose();
  }
}

/** A hand-written "z": cream, with a dark outline, so it reads against dark rock. */
function zCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.font = "700 84px 'Gaegu', 'Comic Sans MS', cursive";
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#2a2230';
  ctx.strokeText('z', 48, 46);
  ctx.fillStyle = '#f6efe0';
  ctx.fillText('z', 48, 46);
  return canvas;
}
