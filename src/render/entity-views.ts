import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  SphereGeometry,
  type BufferGeometry,
  type Material,
  type MeshStandardMaterialParameters,
  type Object3D,
} from 'three';
import { PLUMES } from '../data/tuning';
import type { LevelEntity } from '../world/level-entities';
import { PALETTE } from './palette';

const COLORS = {
  checkpointOff: 0x5c6f78,
  checkpointOn: 0x7fe0a8,
  food: 0xff9ec7,
  unlock: 0x6cc6ff,
  spiker: 0xe0566b,
  memo: 0xffe08a,
  plumeWarn: 0xffb27a,
  vent: 0xd9744a,
  plumeHot: 0xff6a3d,
} as const;

/**
 * Graybox visuals for level entities: simple, readable shapes with one colour per kind.
 * Final art replaces this module without touching gameplay.
 */
export class EntityViews {
  readonly root = new Group();
  private readonly views = new Map<number, Object3D>();
  private readonly disposables: (BufferGeometry | Material)[] = [];
  private readonly materials: Record<keyof typeof COLORS | 'goal', MeshStandardMaterial>;

  constructor(entities: readonly LevelEntity[]) {
    const mat = (color: number, extra: MeshStandardMaterialParameters = {}) => {
      const m = new MeshStandardMaterial({ color, roughness: 0.5, ...extra });
      this.disposables.push(m);
      return m;
    };
    this.materials = {
      checkpointOff: mat(COLORS.checkpointOff),
      checkpointOn: mat(COLORS.checkpointOn, {
        emissive: COLORS.checkpointOn,
        emissiveIntensity: 0.5,
      }),
      food: mat(COLORS.food, { emissive: COLORS.food, emissiveIntensity: 0.3 }),
      unlock: mat(COLORS.unlock, { emissive: COLORS.unlock, emissiveIntensity: 0.6 }),
      spiker: mat(COLORS.spiker, { flatShading: true }),
      memo: mat(COLORS.memo, { emissive: COLORS.memo, emissiveIntensity: 0.25 }),
      plumeWarn: mat(COLORS.plumeWarn, { transparent: true, opacity: 0.25, depthWrite: false }),
      vent: mat(COLORS.vent, { emissive: COLORS.vent, emissiveIntensity: 0.4 }),
      plumeHot: mat(COLORS.plumeHot, {
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        emissive: COLORS.plumeHot,
        emissiveIntensity: 0.8,
      }),
      goal: mat(PALETTE.goal, {
        emissive: PALETTE.goal,
        emissiveIntensity: 0.8,
        flatShading: true,
      }),
    };
    for (const entity of entities) {
      const view = this.create(entity);
      this.views.set(entity.id, view);
      this.root.add(view);
    }
  }

  /** Syncs every view with its entity. `time` drives idle animation only. */
  update(entities: readonly LevelEntity[], time: number): void {
    for (const entity of entities) {
      const view = this.views.get(entity.id);
      if (!view) continue;
      switch (entity.kind) {
        case 'checkpoint': {
          const pad = view.children[0] as Mesh;
          pad.material = entity.active ? this.materials.checkpointOn : this.materials.checkpointOff;
          break;
        }
        case 'food':
          view.visible = !entity.eaten;
          view.position.y = entity.pos.y + Math.sin(time * 2 + entity.id) * 0.12;
          break;
        case 'unlock':
          view.visible = !entity.taken;
          view.rotation.set(time * 0.8, time * 1.3, 0);
          view.position.y = entity.pos.y + Math.sin(time * 2) * 0.15;
          break;
        case 'memo':
          view.position.y = entity.pos.y + Math.sin(time * 1.5 + entity.id) * 0.08;
          (view as Mesh).material = this.materials.memo;
          view.scale.setScalar(entity.shown ? 0.7 : 1);
          break;
        case 'goal':
          view.rotation.set(time * 0.7, time * 1.1, 0);
          break;
        case 'spiker':
          view.position.set(entity.body.pos.x, entity.body.pos.y, 0);
          view.rotation.z -= entity.dir * 0.08;
          break;
        case 'plume': {
          const column = view.children[0] as Mesh;
          column.visible = entity.phase !== 'idle';
          column.material =
            entity.phase === 'hot' ? this.materials.plumeHot : this.materials.plumeWarn;
          const wobble = entity.phase === 'hot' ? 1 + Math.sin(time * 30) * 0.08 : 0.6;
          column.scale.x = wobble;
          column.scale.z = wobble;
          break;
        }
      }
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }

  private geo<T extends BufferGeometry>(geometry: T): T {
    this.disposables.push(geometry);
    return geometry;
  }

  private create(entity: LevelEntity): Object3D {
    switch (entity.kind) {
      case 'checkpoint': {
        const group = new Group();
        const pad = new Mesh(
          this.geo(new CylinderGeometry(0.7, 0.8, 0.2, 24)),
          this.materials.checkpointOff,
        );
        pad.position.y = 0.1;
        group.add(pad);
        group.position.set(entity.feet.x, entity.feet.y, 0);
        return group;
      }
      case 'food': {
        const mesh = new Mesh(this.geo(new SphereGeometry(0.28, 16, 12)), this.materials.food);
        mesh.position.set(entity.pos.x, entity.pos.y, 0);
        return mesh;
      }
      case 'unlock': {
        const mesh = new Mesh(this.geo(new OctahedronGeometry(0.45)), this.materials.unlock);
        mesh.scale.set(1.4, 0.8, 0.8);
        mesh.position.set(entity.pos.x, entity.pos.y, 0);
        return mesh;
      }
      case 'memo': {
        const mesh = new Mesh(this.geo(new PlaneGeometry(0.7, 0.7)), this.materials.memo);
        mesh.position.set(entity.pos.x, entity.pos.y, 0.6);
        mesh.rotation.z = 0.12;
        return mesh;
      }
      case 'goal': {
        const mesh = new Mesh(this.geo(new IcosahedronGeometry(0.45, 1)), this.materials.goal);
        mesh.position.set(entity.pos.x, entity.pos.y, 0);
        return mesh;
      }
      case 'spiker': {
        const mesh = new Mesh(this.geo(new OctahedronGeometry(0.6, 0)), this.materials.spiker);
        mesh.position.set(entity.body.pos.x, entity.body.pos.y, 0);
        return mesh;
      }
      case 'plume': {
        const group = new Group();
        const column = new Mesh(
          this.geo(new BoxGeometry(PLUMES.width, Math.max(0.01, entity.height), PLUMES.width)),
          this.materials.plumeWarn,
        );
        column.position.y = entity.height / 2;
        column.visible = false;
        // The vent mouth is always visible so players can read where eruptions come from.
        const mouth = new Mesh(
          this.geo(new CylinderGeometry(0.45, 0.6, 0.25, 16)),
          this.materials.vent,
        );
        mouth.position.y = 0.05;
        group.add(column, mouth);
        group.position.set(entity.base.x, entity.base.y, 0);
        return group;
      }
    }
  }
}
