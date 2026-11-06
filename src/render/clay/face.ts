import {
  CapsuleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  type Material,
  type BufferGeometry,
} from 'three';
import { damp, lerp } from '../../core/math';
import type { Mood } from '../../story/cutscene';

/** How a mood shapes the clay face. All values blend smoothly. */
interface FaceShape {
  /** Eye height multiplier: < 1 squints, > 1 widens. */
  eyeOpen: number;
  eyeSize: number;
  /** Brow visibility, height and tilt (positive lowers the inner ends: cross). */
  brow: number;
  browLift: number;
  browTilt: number;
  /** Cheek blush strength. */
  blush: number;
}

const MOODS: Record<Mood, FaceShape> = {
  neutral: { eyeOpen: 1, eyeSize: 1, brow: 0, browLift: 0, browTilt: 0, blush: 0.75 },
  happy: { eyeOpen: 0.3, eyeSize: 1.15, brow: 0, browLift: 0.04, browTilt: -0.1, blush: 1 },
  surprised: { eyeOpen: 1.35, eyeSize: 1.3, brow: 1, browLift: 0.08, browTilt: 0, blush: 0.6 },
  annoyed: { eyeOpen: 0.45, eyeSize: 1, brow: 1, browLift: -0.01, browTilt: 0.15, blush: 0.4 },
  smug: { eyeOpen: 0.55, eyeSize: 1, brow: 1, browLift: 0.03, browTilt: -0.2, blush: 0.9 },
  sad: { eyeOpen: 0.85, eyeSize: 1, brow: 1, browLift: 0.03, browTilt: -0.4, blush: 0.5 },
  determined: { eyeOpen: 0.75, eyeSize: 0.95, brow: 1, browLift: -0.02, browTilt: 0.4, blush: 0.7 },
  sleepy: { eyeOpen: 0.08, eyeSize: 1, brow: 0, browLift: 0, browTilt: 0, blush: 0.6 },
};

const INK = 0x231a2e;

export interface FaceOptions {
  /** Add a white glint to each eye. */
  highlights?: boolean;
  /** Size multipliers for the left and right eye. */
  eyeSizes?: [number, number];
}
const BLUSH = 0xff8fa3;

/**
 * A clay face: two dot eyes, blush cheeks and little brows that appear for strong moods.
 * Built at unit scale; position and scale the `root` onto any body.
 */
export class Face {
  readonly root = new Group();
  private readonly eyes: Mesh[] = [];
  private readonly brows: Mesh[] = [];
  private readonly cheeks: Mesh[] = [];
  private readonly cheekMaterial: MeshStandardMaterial;
  private readonly disposables: (BufferGeometry | Material)[] = [];
  private readonly current: FaceShape = { ...MOODS.neutral };
  private target: FaceShape = MOODS.neutral;
  private look = 0;
  private lookTarget = 0;
  private blinkTimer = 0;
  private nextBlink: number;

  /** Per-eye size multipliers (a little mismatch reads as goofy). */
  private readonly eyeBase: [number, number];

  constructor(seed = 1, options: FaceOptions = {}) {
    this.eyeBase = options.eyeSizes ?? [1, 1];
    const ink = new MeshStandardMaterial({ color: INK, roughness: 0.35 });
    this.cheekMaterial = new MeshStandardMaterial({
      color: BLUSH,
      roughness: 0.9,
      transparent: true,
      opacity: 0.75,
    });
    const eyeGeo = new SphereGeometry(0.075, 16, 12);
    const browGeo = new CapsuleGeometry(0.022, 0.1, 4, 8);
    const cheekGeo = new SphereGeometry(0.12, 16, 10);
    this.disposables.push(ink, this.cheekMaterial, eyeGeo, browGeo, cheekGeo);

    const shine = new MeshBasicMaterial({ color: 0xffffff });
    const shineGeo = new SphereGeometry(0.026, 10, 8);
    this.disposables.push(shine, shineGeo);
    for (const side of [-1, 1]) {
      const eye = new Mesh(eyeGeo, ink);
      eye.position.set(side * 0.2, 0.08, 0);
      if (options.highlights) {
        // A glint up-left in each eye makes them read as wet and alive.
        const glint = new Mesh(shineGeo, shine);
        glint.position.set(-0.025, 0.03, 0.06);
        eye.add(glint);
      }
      const brow = new Mesh(browGeo, ink);
      brow.rotation.z = Math.PI / 2;
      brow.position.set(side * 0.2, 0.24, -0.01);
      const cheek = new Mesh(cheekGeo, this.cheekMaterial);
      cheek.scale.set(1, 0.6, 0.25);
      cheek.position.set(side * 0.36, -0.08, -0.04);
      this.eyes.push(eye);
      this.brows.push(brow);
      this.cheeks.push(cheek);
      this.root.add(eye, brow, cheek);
    }
    this.nextBlink = 1 + (seed % 5) * 0.6;
  }

  setMood(mood: Mood): void {
    this.target = MOODS[mood];
  }

  /** Glance sideways, -1 (left) .. 1 (right). */
  lookAt(x: number): void {
    this.lookTarget = Math.max(-1, Math.min(1, x));
  }

  update(dt: number): void {
    const t = damp(12, dt);
    for (const key of Object.keys(this.current) as (keyof FaceShape)[]) {
      this.current[key] = lerp(this.current[key], this.target[key], t);
    }
    this.look = lerp(this.look, this.lookTarget, damp(8, dt));

    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blinkTimer = 0.12;
      this.nextBlink = 2 + Math.random() * 3;
    }
    this.blinkTimer = Math.max(0, this.blinkTimer - dt);
    const blink = this.blinkTimer > 0 ? 0.1 : 1;

    const s = this.current;
    this.eyes.forEach((eye, i) => {
      const side = i === 0 ? -1 : 1;
      const base = this.eyeBase[i] ?? 1;
      eye.scale.set(
        s.eyeSize * base,
        s.eyeSize * base * Math.max(0.12, s.eyeOpen * blink),
        s.eyeSize * base * 0.6,
      );
      eye.position.x = side * 0.2 + this.look * 0.05;
    });
    this.brows.forEach((brow, i) => {
      const side = i === 0 ? -1 : 1;
      brow.visible = s.brow > 0.05;
      brow.scale.setScalar(Math.max(0.01, s.brow));
      brow.position.y = 0.24 + s.browLift;
      brow.rotation.z = Math.PI / 2 + side * s.browTilt;
      brow.position.x = side * 0.2 + this.look * 0.05;
    });
    this.cheekMaterial.opacity = 0.75 * s.blush;
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
