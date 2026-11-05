import {
  BoxGeometry,
  CapsuleGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Material,
  type MeshStandardMaterialParameters,
  type Object3D,
} from 'three';
import type { PropKind } from '../../adventure/types';
import { createClayMaterial } from './clay-material';

/** Muted, cozy set colours: cool greens and purples, warm oranges and reds. */
export const SET_COLORS = {
  kelp: 0x2f5550,
  kelpLight: 0x4f7a64,
  chimney: 0xa8583e,
  pebble: 0x6d5470,
  anemone: 0xc76f8a,
  anemoneAlt: 0xe0a35a,
  coral: 0x7d5f8e,
  coralDark: 0x5e4570,
  cap: 0xc2453f,
  capTop: 0xd9574f,
  capRib: 0xa83a35,
  paper: 0xf2e6cf,
  note: 0xffe08a,
  glow: 0xc8f56b,
  camera: 0x3b3550,
  lens: 0x9fd0e6,
  wood: 0x8a5a3c,
  rock: 0x5b4466,
  rockLight: 0x75598a,
} as const;

/** A built prop: its object, optional idle animation, and cleanup. */
export interface Prop {
  readonly object: Group;
  update(time: number): void;
  dispose(): void;
}

class PropBuilder implements Prop {
  readonly object = new Group();
  private readonly disposables: (BufferGeometry | Material)[] = [];
  private readonly animators: ((time: number) => void)[] = [];

  clay(
    geometry: BufferGeometry,
    color: number,
    extra: MeshStandardMaterialParameters = {},
    parent: Object3D = this.object,
  ): Mesh {
    const material = createClayMaterial(color, extra);
    this.disposables.push(geometry, material);
    const mesh = new Mesh(geometry, material);
    parent.add(mesh);
    return mesh;
  }

  plain(geometry: BufferGeometry, material: Material): Mesh {
    this.disposables.push(geometry, material);
    const mesh = new Mesh(geometry, material);
    this.object.add(mesh);
    return mesh;
  }

  animate(fn: (time: number) => void): void {
    this.animators.push(fn);
  }

  update(time: number): void {
    for (const fn of this.animators) fn(time);
  }

  dispose(): void {
    this.object.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }
}

/** Builds a prop by kind. `seed` varies shapes so repeated props don't look stamped. */
export function createProp(kind: PropKind, seed = 0): Prop {
  const p = new PropBuilder();
  const swayPhase = seed * 1.7;
  switch (kind) {
    case 'kelp': {
      const height = 3.5 + (seed % 3) * 1.1;
      const stalk = p.clay(
        new CapsuleGeometry(0.22, height, 6, 12),
        seed % 2 ? SET_COLORS.kelp : SET_COLORS.kelpLight,
      );
      stalk.geometry.translate(0, height / 2, 0);
      for (let i = 0; i < 3; i++) {
        const leaf = p.clay(new SphereGeometry(0.35, 16, 10), SET_COLORS.kelpLight, {}, stalk);
        leaf.scale.set(1, 0.25, 0.5);
        leaf.position.set(i % 2 ? 0.3 : -0.3, height * (0.35 + i * 0.22), 0);
        leaf.rotation.z = i % 2 ? -0.5 : 0.5;
      }
      p.animate((t) => (stalk.rotation.z = Math.sin(t * 0.9 + swayPhase) * 0.07));
      break;
    }
    case 'chimney': {
      const h = 2.6 + (seed % 2) * 0.8;
      const body = p.clay(new CylinderGeometry(0.45, 0.8, h, 16), SET_COLORS.chimney);
      body.position.y = h / 2;
      const lip = p.clay(new CylinderGeometry(0.55, 0.45, 0.25, 16), SET_COLORS.chimney);
      lip.position.y = h + 0.1;
      break;
    }
    case 'pebble': {
      const pebble = p.clay(new SphereGeometry(0.35, 20, 14), SET_COLORS.pebble);
      pebble.scale.y = 0.6;
      pebble.position.y = 0.1;
      break;
    }
    case 'rockWall': {
      // A lumpy boulder pile used as walls and screen edges.
      for (let i = 0; i < 4; i++) {
        const r = 0.9 + ((seed + i) % 3) * 0.3;
        const rock = p.clay(
          new SphereGeometry(r, 24, 16),
          i % 2 ? SET_COLORS.rock : SET_COLORS.rockLight,
        );
        rock.scale.y = 0.85;
        rock.position.set((i % 2) * 0.6 - 0.3, r * 0.6 + i * 0.7, -i * 0.2);
      }
      break;
    }
    case 'coral': {
      const r = 0.9;
      const coral = p.clay(new SphereGeometry(r, 24, 16), SET_COLORS.coral);
      coral.scale.y = 0.7;
      coral.position.y = r * 0.35;
      const groove = p.clay(new TorusGeometry(r * 0.6, 0.05, 8, 24), SET_COLORS.coralDark);
      groove.rotation.x = -Math.PI / 2;
      groove.position.y = r * 0.62;
      break;
    }
    case 'anemone': {
      const color = seed % 2 ? SET_COLORS.anemone : SET_COLORS.anemoneAlt;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const h = 0.35 + (i % 3) * 0.12;
        const finger = p.clay(new CapsuleGeometry(0.06, h, 4, 8), color);
        finger.geometry.translate(0, h / 2, 0);
        finger.position.set(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12);
        const tilt = { x: Math.sin(a) * 0.5, z: -Math.cos(a) * 0.5 };
        p.animate((t) => {
          const s = Math.sin(t * 1.6 + i + swayPhase) * 0.12;
          finger.rotation.set(tilt.x + s, 0, tilt.z + s);
        });
      }
      break;
    }
    case 'bottleCap': {
      // A giant bottle cap, half sunk in the sand: the reception desk.
      const cap = p.clay(new CylinderGeometry(1.1, 1.1, 0.45, 28, 1, true), SET_COLORS.cap);
      cap.position.y = 0.3;
      const top = p.clay(new CircleGeometry(1.1, 28), SET_COLORS.capTop);
      top.rotation.x = -Math.PI / 2;
      top.position.y = 0.52;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const rib = p.clay(new BoxGeometry(0.08, 0.42, 0.1), SET_COLORS.capRib);
        rib.position.set(Math.cos(a) * 1.12, 0.3, Math.sin(a) * 1.12);
        rib.rotation.y = -a;
      }
      break;
    }
    case 'stickyNote': {
      const note = p.clay(new BoxGeometry(0.34, 0.03, 0.34), SET_COLORS.note);
      note.position.y = 0.04;
      note.rotation.y = 0.3;
      const curl = p.clay(new BoxGeometry(0.34, 0.03, 0.08), SET_COLORS.note);
      curl.position.set(0.02, 0.07, 0.17);
      curl.rotation.set(0.5, 0.3, 0);
      break;
    }
    case 'glowbug': {
      const glowMat = new MeshStandardMaterial({
        color: SET_COLORS.glow,
        emissive: SET_COLORS.glow,
        emissiveIntensity: 1.2,
      });
      const bug = p.plain(new CapsuleGeometry(0.12, 0.16, 6, 12), glowMat);
      bug.rotation.z = Math.PI / 2;
      p.animate((t) => {
        bug.position.y = 0.35 + Math.sin(t * 2.5 + seed) * 0.08;
        glowMat.emissiveIntensity = 1 + Math.sin(t * 6) * 0.3;
      });
      break;
    }
    case 'camera': {
      // An old box camera on a tripod, sized for a microbe.
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = p.clay(new CylinderGeometry(0.03, 0.03, 0.9, 6), SET_COLORS.wood);
        leg.position.set(Math.cos(a) * 0.2, 0.42, Math.sin(a) * 0.2);
        leg.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
      }
      const box = p.clay(new BoxGeometry(0.5, 0.36, 0.36), SET_COLORS.camera);
      box.position.y = 1;
      const lens = p.clay(new CylinderGeometry(0.11, 0.13, 0.2, 16), SET_COLORS.lens);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 1, 0.26);
      break;
    }
    case 'sign': {
      const post = p.clay(new CylinderGeometry(0.05, 0.05, 1, 8), SET_COLORS.wood);
      post.position.y = 0.5;
      const board = p.clay(new BoxGeometry(0.9, 0.45, 0.06), SET_COLORS.paper);
      board.position.y = 1.05;
      board.rotation.z = -0.05;
      break;
    }
  }
  return p;
}
