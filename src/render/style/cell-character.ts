import {
  CatmullRomCurve3,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type MeshPhysicalMaterial,
} from 'three';
import { damp, lerp } from '../../core/math';
import { createMorphingBlob } from './blob-geometry';
import { EyeRig, type Expression } from './eyes';
import { createMembraneMaterial } from './membrane-material';
import { CHARACTER_COLORS } from './palettes';

export type InnerDetail = 'rna' | 'cristae';

export interface CellOptions {
  color: number;
  inner: InnerDetail;
  /** Body scale (x, y, z) in world units. */
  size: { x: number; y: number; z: number };
  ink: number;
  seed?: number;
}

/**
 * A cute translucent cell: glossy membrane, visible insides that drift and turn,
 * and expressive eyes. Used for the player and for characters like Mito.
 */
export class CellCharacter {
  readonly root = new Group();
  readonly eyes: EyeRig;
  private readonly body: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  private readonly inner = new Group();
  private readonly granules: Mesh[] = [];
  private readonly disposables: (BufferGeometry | Material)[] = [];
  private readonly color: Color;
  private readonly targetColor: Color;
  private morphTarget: [number, number] = [0, 0];
  private readonly baseSize: Vector3;
  private readonly seed: number;
  private squash = 0;

  constructor(options: CellOptions) {
    this.seed = options.seed ?? 1;
    this.color = new Color(options.color);
    this.targetColor = this.color.clone();
    this.baseSize = new Vector3(options.size.x, options.size.y, options.size.z);

    const material = createMembraneMaterial({ color: options.color, rim: 0xffffff });
    const geometry = createMorphingBlob();
    this.body = new Mesh(geometry, material);
    this.body.morphTargetInfluences = [0, 0];
    this.body.renderOrder = 5;
    this.disposables.push(geometry, material);

    this.buildInner(options.inner);
    this.root.add(this.inner, this.body);

    this.eyes = new EyeRig(options.size.x * 0.62, options.ink, this.seed);
    this.root.add(this.eyes.mesh);
    this.applyScale(1, 1);
  }

  setColor(color: number): void {
    this.targetColor.set(color);
  }

  /** Morph weights: [rounded cube, spindle]. [0, 0] is the round blob. */
  setMorph(cube: number, spindle: number): void {
    this.morphTarget = [cube, spindle];
  }

  setExpression(expression: Expression): void {
    this.eyes.setExpression(expression);
  }

  /** A quick squash-and-stretch pop (form changes, landing, surprise). */
  pop(amount = 1): void {
    this.squash = amount;
  }

  update(dt: number, time: number): void {
    const influences = this.body.morphTargetInfluences ?? [];
    this.morphTarget.forEach((target, i) => {
      influences[i] = lerp(influences[i] ?? 0, target, damp(18, dt));
    });

    this.color.lerp(this.targetColor, damp(12, dt));
    this.body.material.color.copy(this.color);

    // Idle "breathing" wobble plus the decaying pop.
    this.squash = lerp(this.squash, 0, damp(9, dt));
    const breathe = Math.sin(time * 2.4 + this.seed) * 0.025;
    const pop = Math.sin(this.squash * Math.PI) * 0.18 * Math.sign(this.squash);
    this.applyScale(1 + breathe - pop, 1 - breathe + pop);

    // Insides drift slowly so the cell feels alive.
    this.inner.rotation.y = Math.sin(time * 0.45 + this.seed) * 0.6;
    this.inner.rotation.z = Math.sin(time * 0.7 + this.seed) * 0.2;
    this.granules.forEach((g, i) => {
      g.position.y += Math.sin(time * 1.3 + i * 1.7) * 0.0008;
    });

    this.eyes.update(dt);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.eyes.dispose();
    for (const d of this.disposables) d.dispose();
  }

  private applyScale(sx: number, sy: number): void {
    const { x, y, z } = this.baseSize;
    this.body.scale.set(x * sx, y * sy, z * Math.sqrt(sx * sy));
    // Insides sit low and toward the back so they never clutter the face.
    this.inner.scale.set(x * 0.6, y * 0.6, z * 0.6);
    this.inner.position.set(-x * 0.08, -y * 0.06, -z * 0.3);
    // Eyes sit on the front of the membrane, a little above centre.
    this.eyes.mesh.position.set(0, y * sy * 0.1, z * 0.5 + 0.02);
  }

  private buildInner(kind: InnerDetail): void {
    const curve = kind === 'rna' ? rnaCurve() : cristaeCurve();
    const tubeColor = kind === 'rna' ? CHARACTER_COLORS.rna : CHARACTER_COLORS.cristae;
    const tube = new TubeGeometry(curve, 220, kind === 'rna' ? 0.035 : 0.05, 8, false);
    const tubeMat = new MeshStandardMaterial({
      color: tubeColor,
      emissive: tubeColor,
      emissiveIntensity: 0.12,
      roughness: 0.6,
    });
    this.inner.add(new Mesh(tube, tubeMat));

    const granuleGeo = new SphereGeometry(0.05, 12, 8);
    const granuleMat = new MeshStandardMaterial({
      color: CHARACTER_COLORS.granule,
      emissive: CHARACTER_COLORS.granule,
      emissiveIntensity: 0.4,
    });
    for (let i = 0; i < 7; i++) {
      const g = new Mesh(granuleGeo, granuleMat);
      const a = i * 2.4 + this.seed;
      g.position.set(Math.cos(a) * 0.32, Math.sin(a * 1.7) * 0.3, Math.sin(a) * 0.25);
      g.scale.setScalar(0.6 + (i % 3) * 0.3);
      this.granules.push(g);
      this.inner.add(g);
    }
    this.disposables.push(tube, tubeMat, granuleGeo, granuleMat);
  }
}

/** A loose double coil, like a strand of RNA curled up inside a protocell. */
function rnaCurve(): CatmullRomCurve3 {
  const points: Vector3[] = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const angle = t * Math.PI * 7;
    const r = 0.28 + Math.sin(t * Math.PI * 5) * 0.09;
    points.push(new Vector3(Math.cos(angle) * r, (t - 0.5) * 0.55, Math.sin(angle) * r * 0.7));
  }
  return new CatmullRomCurve3(points);
}

/** The folded inner membrane (cristae) that gives mitochondria their stripes. */
function cristaeCurve(): CatmullRomCurve3 {
  const points: Vector3[] = [];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80;
    const x = (t - 0.5) * 1.1;
    points.push(new Vector3(x, Math.sin(t * Math.PI * 9) * 0.22, Math.cos(t * Math.PI * 3) * 0.08));
  }
  return new CatmullRomCurve3(points);
}
