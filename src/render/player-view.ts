import {
  BufferAttribute,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  type BufferGeometry,
} from 'three';
import { clamp, damp, lerp } from '../core/math';
import type { FormId } from '../data/tuning';
import type { Player } from '../entities/player';
import { PALETTE } from './palette';

/** Morph-target weights per form: [roundedCube, spindle]. Amoeba is the base sphere. */
const FORM_MORPH: Record<FormId, [number, number]> = {
  amoeba: [0, 0],
  flagellate: [0, 1],
  diatom: [1, 0],
};

const MORPH_RATE = 26;
const SIZE_RATE = 30;
const COLOR_RATE = 18;
const PUNCH_RATE = 12;

/**
 * The player's blob: one sphere mesh that morphs into a rounded cube (diatom) or a
 * spindle (flagellate), with squash-and-stretch and two dot eyes.
 */
export class PlayerView {
  readonly root = new Group();
  private readonly body: Mesh<BufferGeometry, MeshStandardMaterial>;
  private readonly eyes: Mesh[];
  private readonly color = new Color(PALETTE.forms.amoeba);
  private readonly size = { w: 1, h: 1 };
  private punch = 0;
  private landSquash = 0;

  constructor(player: Player) {
    const geometry = createMorphingBlob();
    const material = new MeshStandardMaterial({
      color: this.color,
      roughness: 0.25,
      metalness: 0,
      emissive: this.color,
      emissiveIntensity: 0.15,
    });
    this.body = new Mesh(geometry, material);
    this.body.morphTargetInfluences = [...FORM_MORPH[player.form]];
    this.root.add(this.body);

    const eyeGeo = new SphereGeometry(0.07, 12, 8);
    const eyeMat = new MeshStandardMaterial({ color: PALETTE.eye, roughness: 0.3 });
    this.eyes = [new Mesh(eyeGeo, eyeMat), new Mesh(eyeGeo, eyeMat)];
    for (const eye of this.eyes) this.root.add(eye);

    this.size.w = player.body.half.x * 2;
    this.size.h = player.body.half.y * 2;
  }

  /** Squash-and-stretch "pop" when the form changes. */
  onShift(): void {
    this.punch = 1;
  }

  onLand(impact: number): void {
    this.landSquash = clamp(impact / 40, 0, 0.45);
  }

  sync(player: Player, alpha: number, frameDt: number, time: number): void {
    const { body } = player;
    const x = lerp(player.prevPos.x, body.pos.x, alpha);
    const y = lerp(player.prevPos.y, body.pos.y, alpha);
    this.root.position.set(x, y, 0);

    // Ease the visible size toward the hitbox so form changes and squeezes animate.
    const sizeT = damp(SIZE_RATE, frameDt);
    this.size.w = lerp(this.size.w, body.half.x * 2, sizeT);
    this.size.h = lerp(this.size.h, body.half.y * 2, sizeT);

    const morphT = damp(MORPH_RATE, frameDt);
    const influences = this.body.morphTargetInfluences ?? [];
    FORM_MORPH[player.form].forEach((target, i) => {
      influences[i] = lerp(influences[i] ?? 0, target, morphT);
    });

    this.color.lerp(new Color(PALETTE.forms[player.form]), damp(COLOR_RATE, frameDt));
    this.body.material.color.copy(this.color);
    this.body.material.emissive.copy(this.color);

    this.punch = lerp(this.punch, 0, damp(PUNCH_RATE, frameDt));
    this.landSquash = lerp(this.landSquash, 0, damp(PUNCH_RATE, frameDt));

    // Stretch along vertical speed in the air, flatten on landing, wobble when idle.
    const airStretch = player.grounded ? 0 : clamp(Math.abs(body.vel.y) * 0.012, 0, 0.2);
    const wobble = player.form === 'amoeba' ? Math.sin(time * 6) * 0.03 : 0;
    const pop = 1 + this.punch * 0.25;
    const sy = (1 + airStretch - this.landSquash + wobble) * pop;
    const sx = (1 - airStretch * 0.6 + this.landSquash * 0.8 - wobble) * pop;
    const depth = Math.min(this.size.w, this.size.h);
    this.body.scale.set(this.size.w * sx, this.size.h * sy, depth * pop);

    // Flagellates point where they're going.
    const speed = Math.hypot(body.vel.x, body.vel.y);
    const heading =
      player.form === 'flagellate' && speed > 1
        ? player.facing * Math.atan2(body.vel.y, body.vel.x * player.facing)
        : 0;
    this.body.rotation.z = lerp(this.body.rotation.z, heading, damp(14, frameDt));

    this.placeEyes(player.facing, this.size.w * sx, this.size.h * sy, depth * pop);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.body.geometry.dispose();
    this.body.material.dispose();
    const [eye] = this.eyes;
    if (eye) {
      eye.geometry.dispose();
      (eye.material as MeshStandardMaterial).dispose();
    }
  }

  private placeEyes(facing: number, w: number, h: number, depth: number): void {
    const spacing = Math.min(0.32, w * 0.22);
    const lookX = facing * w * 0.12;
    this.eyes.forEach((eye, i) => {
      const side = i === 0 ? -1 : 1;
      eye.position.set(lookX + side * spacing * 0.5, h * 0.14, depth * 0.47);
    });
  }
}

/**
 * A unit sphere (diameter 1) with two morph targets built from the same vertices:
 * a rounded cube and a spindle. Sharing topology is what lets the shapes blend smoothly.
 */
function createMorphingBlob(): BufferGeometry {
  const sphere = new SphereGeometry(0.5, 48, 32);
  const base = sphere.getAttribute('position');
  const count = base.count;
  const cube = new Float32Array(count * 3);
  const spindle = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const dx = base.getX(i) * 2;
    const dy = base.getY(i) * 2;
    const dz = base.getZ(i) * 2;

    // Superellipsoid with exponent 6: a cube with soft edges.
    const n = 6;
    const r = Math.pow(Math.abs(dx) ** n + Math.abs(dy) ** n + Math.abs(dz) ** n, 1 / n);
    cube.set([(dx / r) * 0.5, (dy / r) * 0.5, (dz / r) * 0.5], i * 3);

    // Spindle: long along x, tapering toward the tips.
    const taper = 0.75 * (1 - 0.45 * Math.abs(dx));
    spindle.set([dx * 0.5, dy * 0.5 * taper, dz * 0.5 * taper], i * 3);
  }

  sphere.morphAttributes.position = [new BufferAttribute(cube, 3), new BufferAttribute(spindle, 3)];
  sphere.morphAttributes.normal = [cube, spindle].map((positions) => {
    const temp = sphere.clone();
    temp.morphAttributes = {};
    temp.setAttribute('position', new BufferAttribute(positions, 3));
    temp.computeVertexNormals();
    const normal = temp.getAttribute('normal') as BufferAttribute;
    temp.dispose();
    return normal;
  });
  return sphere;
}
