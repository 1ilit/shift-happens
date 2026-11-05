import {
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import type { ObstacleDef } from '../../adventure/types';
import type { VentPhase } from '../../adventure/world-sim';
import { createClayMaterial } from './clay-material';
import { SET_COLORS } from './props';

/** A view of one obstacle, updated each frame. */
export interface HazardView {
  readonly object: Group;
  update(time: number, phase?: VentPhase): void;
  dispose(): void;
}

class HazardBuilder {
  readonly object = new Group();
  readonly disposables: (BufferGeometry | Material)[] = [];

  mesh(geometry: BufferGeometry, material: Material): Mesh {
    this.disposables.push(geometry, material);
    const m = new Mesh(geometry, material);
    this.object.add(m);
    return m;
  }

  dispose(): void {
    this.object.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }
}

export function createHazardView(def: ObstacleDef): HazardView {
  switch (def.kind) {
    case 'vent':
      return ventView(def);
    case 'current':
      return currentView(def);
    case 'crack':
      return crackView(def);
  }
}

/** A clay vent mouth; shimmers before erupting into a hot column. */
function ventView(def: Extract<ObstacleDef, { kind: 'vent' }>): HazardView {
  const b = new HazardBuilder();
  b.object.position.set(def.pos.x, 0, def.pos.z);
  const mouth = b.mesh(
    new TorusGeometry(def.radius * 0.8, 0.14, 10, 24),
    createClayMaterial(SET_COLORS.chimney),
  );
  mouth.rotation.x = -Math.PI / 2;
  mouth.position.y = 0.06;
  const hole = b.mesh(
    new CylinderGeometry(def.radius * 0.7, def.radius * 0.7, 0.02, 24),
    new MeshStandardMaterial({ color: 0x2a1622, emissive: 0xff7a3d, emissiveIntensity: 0.2 }),
  );
  hole.position.y = 0.03;
  const plumeMat = new MeshStandardMaterial({
    color: 0xffb27a,
    emissive: 0xff7a3d,
    emissiveIntensity: 0.8,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  const plume = b.mesh(
    new CylinderGeometry(def.radius * 0.5, def.radius * 0.8, 3, 20, 1, true),
    plumeMat,
  );
  plume.position.y = 1.5;
  const holeMat = hole.material as MeshStandardMaterial;

  return {
    object: b.object,
    update(time, phase = 'idle') {
      plume.visible = phase !== 'idle';
      const hot = phase === 'hot';
      plumeMat.opacity = hot ? 0.65 : 0.18;
      plume.scale.set(hot ? 1 + Math.sin(time * 30) * 0.06 : 0.6, hot ? 1 : 0.35, hot ? 1 : 0.6);
      plume.position.y = hot ? 1.5 : 0.55;
      holeMat.emissiveIntensity =
        phase === 'idle' ? 0.2 : hot ? 1.4 : 0.6 + Math.sin(time * 20) * 0.3;
    },
    dispose: () => b.dispose(),
  };
}

/** Streaks of water rushing in the push direction. */
function currentView(def: Extract<ObstacleDef, { kind: 'current' }>): HazardView {
  const b = new HazardBuilder();
  const { x0, x1, z0, z1 } = def.rect;
  const angle = Math.atan2(def.push.z, def.push.x);
  const streakMat = new MeshStandardMaterial({
    color: 0xcfe8f0,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const streakGeo = new CapsuleGeometry(0.04, 0.6, 4, 8);
  b.disposables.push(streakMat, streakGeo);
  const streaks: { mesh: Mesh; u: number; v: number; y: number }[] = [];
  for (let i = 0; i < 22; i++) {
    const mesh = new Mesh(streakGeo, streakMat);
    mesh.rotation.set(0, -angle, Math.PI / 2);
    b.object.add(mesh);
    streaks.push({ mesh, u: (i * 0.618) % 1, v: (i * 0.371) % 1, y: 0.15 + (i % 4) * 0.25 });
  }
  const speed = Math.hypot(def.push.x, def.push.z) * 0.12;
  const dirX = Math.sign(def.push.x);
  const dirZ = Math.sign(def.push.z);
  return {
    object: b.object,
    update(time) {
      for (const s of streaks) {
        const flow = (s.u + time * speed) % 1;
        const along = dirX !== 0 ? (dirX > 0 ? flow : 1 - flow) : s.u;
        const across = dirZ !== 0 ? (dirZ > 0 ? flow : 1 - flow) : s.v;
        s.mesh.position.set(x0 + along * (x1 - x0), s.y, z0 + across * (z1 - z0));
      }
    },
    dispose: () => b.dispose(),
  };
}

/** A big boulder resting on a low gap: only a flattened Amoeba fits underneath. */
function crackView(def: Extract<ObstacleDef, { kind: 'crack' }>): HazardView {
  const b = new HazardBuilder();
  const { x0, x1, z0, z1 } = def.rect;
  b.object.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const w = x1 - x0;
  const d = z1 - z0;
  const boulder = b.mesh(new SphereGeometry(1, 28, 18), createClayMaterial(SET_COLORS.rock));
  boulder.scale.set(w * 0.62, 0.9, d * 0.75);
  boulder.position.y = 0.62 + 0.9;
  // Little rock legs it rests on, leaving a dark gap underneath.
  for (const side of [-1, 1]) {
    const leg = b.mesh(new SphereGeometry(0.35, 16, 12), createClayMaterial(SET_COLORS.rockLight));
    leg.position.set(side * (w / 2 - 0.1), 0.3, 0);
    leg.scale.set(0.8, 1, d * 0.6);
  }
  const shadow = b.mesh(
    new CylinderGeometry(1, 1, 0.01, 24),
    new MeshStandardMaterial({ color: 0x1a1020 }),
  );
  shadow.scale.set(w * 0.45, 1, d * 0.5);
  shadow.position.y = 0.01;
  return {
    object: b.object,
    update: () => undefined,
    dispose: () => b.dispose(),
  };
}
