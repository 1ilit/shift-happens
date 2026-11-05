import {
  BoxGeometry,
  CapsuleGeometry,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  TorusGeometry,
  type BufferGeometry,
  type Material,
  type MeshStandardMaterialParameters,
  type Object3D,
} from 'three';
import { damp, lerp } from '../../core/math';
import type { Mood, SpeakerId } from '../../story/cutscene';
import { createClayMaterial } from './clay-material';
import { Face } from './face';

/** A clay character on the cutscene stage. */
export interface CastMember {
  readonly id: SpeakerId;
  readonly root: Group;
  /** Footprint width, used to space the cast across the stage. */
  readonly width: number;
  readonly height: number;
  setMood(mood: Mood): void;
  /** Glance toward a world x position. */
  lookToward(x: number): void;
  update(dt: number, time: number, talking: boolean): void;
  dispose(): void;
}

/**
 * Shared plumbing for clay figures: a body group that squashes and bounces, a face,
 * a soft contact shadow, and disposal of everything created through `add`.
 */
export class ClayFigure implements CastMember {
  readonly root = new Group();
  /** Everything that squashes when the character talks or breathes. */
  readonly body = new Group();
  readonly face: Face;
  private readonly disposables: (BufferGeometry | Material)[] = [];
  private bounce = 0;

  constructor(
    readonly id: SpeakerId,
    readonly width: number,
    readonly height: number,
    seed: number,
  ) {
    this.face = new Face(seed);
    this.root.add(this.body);
    const shadowGeo = new CircleGeometry(width * 0.5, 32);
    const shadowMat = new MeshBasicMaterial({
      color: 0x120c1c,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const shadow = new Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.01;
    shadow.scale.y = 0.55;
    this.root.add(shadow);
    this.disposables.push(shadowGeo, shadowMat);
  }

  /** Creates a clay mesh, tracks it for disposal and parents it to `parent` (the body by default). */
  add(
    geometry: BufferGeometry,
    color: number,
    extra: MeshStandardMaterialParameters = {},
    parent: Object3D = this.body,
  ): Mesh {
    const material = createClayMaterial(color, extra);
    const mesh = new Mesh(geometry, material);
    this.disposables.push(geometry, material);
    parent.add(mesh);
    return mesh;
  }

  /** Places the face on the body at a point on its surface. */
  placeFace(x: number, y: number, z: number, scale: number, turnY = 0): void {
    this.face.root.position.set(x, y, z);
    this.face.root.scale.setScalar(scale);
    this.face.root.rotation.y = turnY;
    this.body.add(this.face.root);
  }

  setMood(mood: Mood): void {
    this.face.setMood(mood);
  }

  lookToward(x: number): void {
    const dx = x - this.root.position.x;
    this.face.lookAt(Math.abs(dx) < 0.1 ? 0 : Math.sign(dx));
  }

  update(dt: number, time: number, talking: boolean): void {
    this.bounce = lerp(this.bounce, talking ? 1 : 0, damp(10, dt));
    const breathe = Math.sin(time * 2.2 + this.width * 3) * 0.02;
    const chatter = Math.abs(Math.sin(time * 13)) * 0.07 * this.bounce;
    this.body.scale.set(1 - breathe * 0.5 - chatter * 0.4, 1 + breathe + chatter, 1);
    this.body.position.y = chatter * 0.6;
    this.face.update(dt);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.face.dispose();
    for (const d of this.disposables) d.dispose();
  }
}

const COLORS = {
  flash: 0xf7a6c4,
  flashDark: 0xd97ea2,
  strap: 0x6b4430,
  zip: 0x8fc3e8,
  zipDark: 0x5f93bd,
  bags: 0x7a6fa8,
  spiker: 0xd9545e,
  spikerDark: 0xa83a45,
  you: 0x8fd9b6,
  youDark: 0x5fb08f,
  mito: 0xf4a07a,
  mitoDark: 0xd9785a,
  frames: 0x5a3b2e,
  gary: 0xb8a6e0,
  garyDark: 0x9580c4,
  mug: 0xf5efe6,
  coffee: 0x6b4430,
  hr: 0xf2cf6b,
  hrDark: 0xc9a443,
  tie: 0xd9545e,
  recruiter: 0x8fbfe8,
  headset: 0x3b3550,
  bigmac: 0xf3d9e0,
  shades: 0x1e1a26,
  ceo: 0xe5dcff,
  chair: 0x4a3b5c,
  badge: 0xfdf6e8,
} as const;

function createYou(): ClayFigure {
  const f = new ClayFigure('you', 1.3, 1.25, 1);
  const body = f.add(new SphereGeometry(0.6, 40, 28), COLORS.you);
  body.position.y = 0.62;
  for (const side of [-1, 1]) {
    const foot = f.add(new SphereGeometry(0.18, 20, 12), COLORS.youDark);
    foot.scale.set(1.2, 0.55, 1.3);
    foot.position.set(side * 0.25, 0.08, 0.15);
  }
  // A tiny staff ID badge: it's your first day.
  const badge = f.add(new BoxGeometry(0.2, 0.26, 0.04), COLORS.badge);
  badge.position.set(0.22, 0.38, 0.52);
  badge.rotation.set(-0.35, 0.3, -0.12);
  const stripe = f.add(new BoxGeometry(0.2, 0.06, 0.045), COLORS.tie);
  stripe.position.set(badge.position.x, badge.position.y + 0.08, badge.position.z + 0.01);
  stripe.rotation.copy(badge.rotation);
  f.placeFace(0, 0.72, 0.55, 1);
  return f;
}

function createMito(): ClayFigure {
  const f = new ClayFigure('mito', 1.4, 1.0, 4);
  const body = f.add(new SphereGeometry(0.55, 40, 28), COLORS.mito);
  body.scale.set(1.25, 0.82, 0.82);
  body.position.y = 0.52;
  // The folded inner membrane shows as clay stripes on her side.
  for (let i = -1; i <= 1; i++) {
    // Soft curved ridges, like thumb-pressed folds.
    const fold = f.add(new TorusGeometry(0.16, 0.028, 8, 20, Math.PI), COLORS.mitoDark);
    fold.position.set(0.4 + i * 0.13, 0.42, 0.36 - Math.abs(i) * 0.05);
    fold.rotation.set(-0.3, 0.5, Math.PI / 2);
  }
  // Reading glasses, because she reads the fine print.
  for (const side of [-1, 1]) {
    const rim = f.add(new TorusGeometry(0.1, 0.018, 8, 24), COLORS.frames);
    rim.position.set(-0.15 + side * 0.17, 0.6, 0.56);
  }
  const bridge = f.add(new CylinderGeometry(0.012, 0.012, 0.12, 6), COLORS.frames);
  bridge.rotation.z = Math.PI / 2;
  bridge.position.set(-0.15, 0.62, 0.56);
  f.placeFace(-0.15, 0.52, 0.5, 0.85);
  return f;
}

function createGary(): ClayFigure {
  const f = new ClayFigure('gary', 1.6, 1.15, 7);
  const body = f.add(new CapsuleGeometry(0.42, 0.7, 8, 24), COLORS.gary);
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.56;
  // Body segments.
  for (const x of [-0.2, 0.15, 0.48]) {
    const ring = f.add(new TorusGeometry(0.4, 0.03, 8, 32), COLORS.garyDark);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(x, 0.56, 0);
  }
  // Eight stubby legs (four show from the front).
  for (const x of [-0.42, -0.12, 0.18, 0.46]) {
    const leg = f.add(new SphereGeometry(0.12, 16, 10), COLORS.garyDark);
    leg.scale.set(1, 1.2, 1);
    leg.position.set(x, 0.14, 0.24);
  }
  const snout = f.add(new CylinderGeometry(0.09, 0.12, 0.16, 16), COLORS.garyDark);
  snout.rotation.z = Math.PI / 2;
  snout.position.set(-0.86, 0.5, 0.1);
  // A coffee mug: 500 million years of breaks.
  const mug = f.add(new CylinderGeometry(0.1, 0.09, 0.2, 16), COLORS.mug);
  mug.position.set(-0.55, 0.32, 0.42);
  const coffee = f.add(new CircleGeometry(0.085, 16), COLORS.coffee);
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.set(-0.55, 0.42, 0.42);
  const handle = f.add(new TorusGeometry(0.05, 0.015, 6, 16), COLORS.mug);
  handle.position.set(-0.44, 0.32, 0.42);
  f.placeFace(-0.62, 0.62, 0.28, 0.8, -0.7);
  return f;
}

function createHr(): ClayFigure {
  const f = new ClayFigure('hr', 1.2, 1.6, 3);
  const head = f.add(new IcosahedronGeometry(0.42, 0), COLORS.hr, { flatShading: true });
  head.position.y = 1.15;
  const collar = f.add(new CylinderGeometry(0.16, 0.16, 0.06, 16), COLORS.hrDark);
  collar.position.y = 0.72;
  const neck = f.add(new CylinderGeometry(0.07, 0.07, 0.45, 12), COLORS.hrDark);
  neck.position.y = 0.48;
  const plate = f.add(new CylinderGeometry(0.2, 0.2, 0.06, 6), COLORS.hrDark);
  plate.position.y = 0.25;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const leg = f.add(new CylinderGeometry(0.025, 0.025, 0.38, 6), COLORS.hrDark);
    leg.position.set(Math.cos(a) * 0.3, 0.12, Math.sin(a) * 0.3);
    leg.rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8);
  }
  // A tie, because HR is always in a meeting.
  const knot = f.add(new BoxGeometry(0.07, 0.06, 0.05), COLORS.tie);
  knot.position.set(0, 0.65, 0.08);
  const tie = f.add(new ConeGeometry(0.06, 0.24, 4), COLORS.tie);
  tie.rotation.z = Math.PI;
  tie.position.set(0, 0.5, 0.08);
  f.placeFace(0, 1.15, 0.36, 0.75);
  return f;
}

function createRecruiter(): ClayFigure {
  const f = new ClayFigure('recruiter', 2.1, 1.9, 5);
  const body = f.add(new SphereGeometry(0.95, 40, 28), COLORS.recruiter);
  body.scale.set(1.1, 0.95, 0.9);
  body.position.y = 0.92;
  for (const [x, y, r] of [
    [-0.95, 0.5, 0.35],
    [0.9, 0.6, 0.3],
    [0.5, 1.6, 0.28],
  ] as const) {
    const lump = f.add(new SphereGeometry(r, 24, 16), COLORS.recruiter);
    lump.position.set(x, y, 0.1);
  }
  const band = f.add(new TorusGeometry(0.75, 0.04, 8, 32, Math.PI), COLORS.headset);
  band.position.set(0, 1.25, 0);
  for (const side of [-1, 1]) {
    const cup = f.add(new SphereGeometry(0.14, 16, 10), COLORS.headset);
    cup.position.set(side * 0.78, 1.2, 0.1);
  }
  const mic = f.add(new SphereGeometry(0.06, 12, 8), COLORS.headset);
  mic.position.set(0.45, 0.75, 0.75);
  f.placeFace(0, 1.05, 0.84, 1.3);
  return f;
}

function createBigMac(): ClayFigure {
  const f = new ClayFigure('bigmac', 2, 1.95, 6);
  const body = f.add(new SphereGeometry(0.95, 40, 28), COLORS.bigmac);
  body.scale.set(1.05, 1, 0.85);
  body.position.y = 0.95;
  // Arms crossed: bouncer pose.
  for (const side of [-1, 1]) {
    const arm = f.add(new CapsuleGeometry(0.16, 0.7, 6, 16), COLORS.bigmac);
    arm.rotation.z = Math.PI / 2 + side * 0.25;
    arm.position.set(0, 0.68 + side * 0.06, 0.72);
  }
  // Sunglasses pushed up: he's seen everything.
  for (const side of [-1, 1]) {
    const lens = f.add(new BoxGeometry(0.3, 0.16, 0.05), COLORS.shades);
    lens.position.set(side * 0.2, 1.62, 0.6);
    lens.rotation.x = -0.5;
  }
  f.placeFace(0, 1.2, 0.8, 1.2);
  return f;
}

function createCeo(): ClayFigure {
  const f = new ClayFigure('ceo', 1.6, 2, 2);
  // A very large chair for a very small boss.
  const seat = f.add(new BoxGeometry(1.1, 0.18, 0.9), COLORS.chair);
  seat.position.y = 0.75;
  const back = f.add(new BoxGeometry(1.1, 1.3, 0.16), COLORS.chair);
  back.position.set(0, 1.45, -0.38);
  const pole = f.add(new CylinderGeometry(0.06, 0.06, 0.55, 10), COLORS.headset);
  pole.position.y = 0.38;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const wheel = f.add(new SphereGeometry(0.08, 10, 8), COLORS.headset);
    wheel.position.set(Math.cos(a) * 0.4, 0.08, Math.sin(a) * 0.4);
  }
  const rod = f.add(new CapsuleGeometry(0.13, 0.18, 6, 16), COLORS.ceo);
  rod.position.set(0, 1.07, 0.1);
  const tie = f.add(new ConeGeometry(0.03, 0.1, 4), COLORS.tie);
  tie.rotation.z = Math.PI;
  tie.position.set(0, 0.98, 0.22);
  f.placeFace(0, 1.13, 0.22, 0.3);
  return f;
}

function createFlash(): ClayFigure {
  const f = new ClayFigure('flash', 1.3, 1.3, 8);
  const body = f.add(new SphereGeometry(0.55, 40, 28), COLORS.flash);
  body.scale.set(1, 1.1, 0.95);
  body.position.y = 0.66;
  // A ruffle of cilia around the middle.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const cilium = f.add(new CapsuleGeometry(0.03, 0.12, 4, 6), COLORS.flashDark);
    cilium.position.set(Math.cos(a) * 0.55, 0.45, Math.sin(a) * 0.52);
    cilium.rotation.set(Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2);
  }
  // Camera strap across the body: always ready for a shot.
  const strap = f.add(new TorusGeometry(0.56, 0.03, 6, 32, Math.PI * 0.9), COLORS.strap);
  strap.rotation.set(0.2, 0, 2.2);
  strap.position.y = 0.66;
  f.placeFace(0, 0.8, 0.52, 0.9);
  return f;
}

function createZip(): ClayFigure {
  const f = new ClayFigure('zip', 1.4, 1.0, 9);
  const body = f.add(new SphereGeometry(0.42, 32, 20), COLORS.zip);
  body.scale.set(1.35, 0.85, 0.85);
  body.position.y = 0.42;
  // A tail that has given up.
  for (let i = 0; i < 5; i++) {
    const seg = f.add(new SphereGeometry(0.07 - i * 0.008, 12, 8), COLORS.zipDark);
    seg.position.set(0.6 + i * 0.14, 0.18 - i * 0.03, -0.05);
  }
  // Eye bags: years of overtime.
  for (const side of [-1, 1]) {
    const bag = f.add(new SphereGeometry(0.06, 12, 8), COLORS.bags);
    bag.scale.set(1.3, 0.45, 0.4);
    bag.position.set(-0.18 + side * 0.15, 0.42, 0.36);
  }
  f.placeFace(-0.18, 0.5, 0.34, 0.7);
  f.setMood('sad');
  return f;
}

/** Spiker: a grumpy ball of clay spikes. Hostile mob. */
export function createSpiker(): ClayFigure {
  const f = new ClayFigure('narrator', 1, 1, 11);
  const body = f.add(new SphereGeometry(0.42, 28, 18), COLORS.spiker);
  body.position.y = 0.48;
  for (let i = 0; i < 18; i++) {
    const y = 1 - (i / 17) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.4;
    const dir = { x: Math.cos(a) * r, y, z: Math.sin(a) * r };
    const spike = f.add(new ConeGeometry(0.08, 0.28, 8), COLORS.spikerDark);
    spike.position.set(dir.x * 0.45, 0.48 + dir.y * 0.45, dir.z * 0.45);
    spike.lookAt(dir.x * 2, 0.48 + dir.y * 2, dir.z * 2);
    spike.rotateX(Math.PI / 2);
  }
  f.placeFace(0, 0.55, 0.42, 0.75);
  f.setMood('determined');
  return f;
}

const BUILDERS: Partial<Record<SpeakerId, () => ClayFigure>> = {
  flash: createFlash,
  zip: createZip,
  you: createYou,
  mito: createMito,
  gary: createGary,
  hr: createHr,
  recruiter: createRecruiter,
  bigmac: createBigMac,
  ceo: createCeo,
};

/** Builds a clay character, or null for voices with no body (the narrator). */
export function createCastMember(id: SpeakerId): CastMember | null {
  return BUILDERS[id]?.() ?? null;
}
