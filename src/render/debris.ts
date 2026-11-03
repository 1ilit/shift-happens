import {
  BoxGeometry,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { PALETTE } from './palette';

interface Shard {
  life: number;
  pos: Vector3;
  vel: Vector3;
  spin: Vector3;
  rot: Euler;
}

const MAX_SHARDS = 160;
const LIFETIME = 0.8;
const GRAVITY = 30;

/** Pooled shards for shattering tiles. One draw call regardless of shard count. */
export class Debris {
  readonly mesh: InstancedMesh;
  private readonly shards: Shard[] = [];
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly quat = new Quaternion();
  private readonly scale = new Vector3();

  constructor() {
    const geometry = new BoxGeometry(0.22, 0.22, 0.22);
    const material = new MeshStandardMaterial({ color: PALETTE.brittle, roughness: 0.5 });
    this.mesh = new InstancedMesh(geometry, material, MAX_SHARDS);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < MAX_SHARDS; i++) {
      this.shards.push({
        life: 0,
        pos: new Vector3(),
        vel: new Vector3(),
        spin: new Vector3(),
        rot: new Euler(),
      });
      this.mesh.setMatrixAt(i, this.matrix.makeScale(0, 0, 0));
    }
  }

  /** Bursts shards from the centre of a tile. */
  burst(cx: number, cy: number, count = 10): void {
    for (let i = 0; i < count; i++) {
      const shard = this.shards[this.next];
      this.next = (this.next + 1) % MAX_SHARDS;
      if (!shard) continue;
      shard.life = LIFETIME * (0.6 + Math.random() * 0.4);
      shard.pos.set(cx + (Math.random() - 0.5) * 0.8, cy + (Math.random() - 0.5) * 0.8, 0);
      shard.vel.set((Math.random() - 0.5) * 10, Math.random() * 9 + 2, (Math.random() - 0.2) * 6);
      shard.spin.set(Math.random() * 10, Math.random() * 10, Math.random() * 10);
    }
  }

  update(dt: number): void {
    this.shards.forEach((shard, i) => {
      if (shard.life <= 0) return;
      shard.life -= dt;
      shard.vel.y -= GRAVITY * dt;
      shard.pos.addScaledVector(shard.vel, dt);
      shard.rot.x += shard.spin.x * dt;
      shard.rot.y += shard.spin.y * dt;
      shard.rot.z += shard.spin.z * dt;
      const s = Math.max(0, shard.life / LIFETIME);
      this.quat.setFromEuler(shard.rot);
      this.scale.setScalar(s);
      this.mesh.setMatrixAt(i, this.matrix.compose(shard.pos, this.quat, this.scale));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshStandardMaterial).dispose();
  }
}
