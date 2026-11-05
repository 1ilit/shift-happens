import {
  BoxGeometry,
  CircleGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  type BufferGeometry,
  type Material,
  type MeshStandardMaterial,
} from 'three';
import { damp, lerp } from '../../core/math';
import { FORMS, type FormId } from '../../data/forms';
import type { Mood } from '../../story/cutscene';
import { createMorphingBlob } from './blob-geometry';
import { createClayMaterial } from './clay-material';
import { Face } from './face';

/** Morph weights per form: [rounded cube, spindle]. */
const FORM_MORPH: Record<FormId, [number, number]> = {
  amoeba: [0, 0],
  flagellate: [0, 1],
  diatom: [1, 0],
};

/** Body size per form (width, height). */
const FORM_SIZE: Record<FormId, [number, number]> = {
  amoeba: [1.15, 1.1],
  flagellate: [1.35, 0.8],
  diatom: [1.05, 1.05],
};

const TAIL_SEGMENTS = 6;

/**
 * The player in clay: one blob that morphs between forms, a face, a staff badge and a
 * tail that only shows as a Flagellate. Walks with a bob, squashes when it pops forms.
 */
export class PlayerFigure {
  readonly root = new Group();
  private readonly body: Mesh<BufferGeometry, MeshStandardMaterial>;
  private readonly bodyGroup = new Group();
  private readonly face = new Face(1);
  private readonly tail: Mesh[] = [];
  private readonly disposables: (BufferGeometry | Material)[] = [];
  private readonly color = new Color();
  private readonly targetColor = new Color();
  private form: FormId = 'amoeba';
  private size: [number, number] = [...FORM_SIZE.amoeba];
  private pop = 0;
  private walkPhase = 0;
  private hide = 0;

  constructor(form: FormId) {
    const geometry = createMorphingBlob();
    const material = createClayMaterial(FORMS[form].color);
    this.body = new Mesh(geometry, material);
    this.body.morphTargetInfluences = [...FORM_MORPH[form]];
    this.disposables.push(geometry, material);
    this.bodyGroup.add(this.body);

    const badgeMat = createClayMaterial(0xfdf6e8);
    const badgeGeo = new BoxGeometry(0.18, 0.24, 0.04);
    const badge = new Mesh(badgeGeo, badgeMat);
    badge.position.set(0.24, -0.25, 0.48);
    badge.rotation.set(-0.3, 0.3, -0.1);
    this.bodyGroup.add(badge);
    this.disposables.push(badgeMat, badgeGeo);

    const tailMat = createClayMaterial(0x5f93bd);
    for (let i = 0; i < TAIL_SEGMENTS; i++) {
      const geo = new SphereGeometry(0.08 - i * 0.008, 12, 8);
      const seg = new Mesh(geo, tailMat);
      this.disposables.push(geo);
      this.tail.push(seg);
      this.bodyGroup.add(seg);
    }
    this.disposables.push(tailMat);

    this.face.root.position.set(0, 0.08, 0.5);
    this.bodyGroup.add(this.face.root);

    const shadowMat = new MeshBasicMaterial({
      color: 0x120c1c,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const shadowGeo = new CircleGeometry(0.6, 32);
    const shadow = new Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.01;
    shadow.scale.y = 0.55;
    this.disposables.push(shadowMat, shadowGeo);
    this.root.add(this.bodyGroup, shadow);

    this.setForm(form, false);
  }

  setForm(form: FormId, animate = true): void {
    this.form = form;
    this.targetColor.set(FORMS[form].color);
    if (!animate) this.color.copy(this.targetColor);
    if (animate) this.pop = 1;
  }

  setMood(mood: Mood): void {
    this.face.setMood(mood);
  }

  update(
    dt: number,
    time: number,
    state: { moving: boolean; facing: number; hidden: boolean; invuln: boolean; talking: boolean },
  ): void {
    const [tw, th] = FORM_SIZE[this.form];
    const t = damp(18, dt);
    this.size = [lerp(this.size[0], tw, t), lerp(this.size[1], th, t)];
    const influences = this.body.morphTargetInfluences ?? [];
    FORM_MORPH[this.form].forEach((target, i) => {
      influences[i] = lerp(influences[i] ?? 0, target, t);
    });
    this.color.lerp(this.targetColor, damp(12, dt));
    this.body.material.color.copy(this.color);

    if (state.moving) this.walkPhase += dt * 12;
    this.pop = lerp(this.pop, 0, damp(8, dt));
    this.hide = lerp(this.hide, state.hidden ? 1 : 0, damp(10, dt));
    const bob = state.moving ? Math.abs(Math.sin(this.walkPhase)) * 0.12 : 0;
    const chatter = state.talking ? Math.abs(Math.sin(time * 13)) * 0.06 : 0;
    const breathe = Math.sin(time * 2.2) * 0.02;
    const popScale = 1 + Math.sin(this.pop * Math.PI) * 0.2;
    const flatten = 1 - this.hide * 0.55;

    const [w, h] = this.size;
    const sy = h * (1 + breathe + chatter) * popScale * flatten;
    const sx = w * (1 - breathe * 0.5) * popScale * (1 + this.hide * 0.4);
    this.body.scale.set(sx, sy, Math.min(w, h) * popScale);
    this.bodyGroup.position.y = sy / 2 + bob;
    this.face.root.position.set(0, sy * 0.08, Math.min(w, h) * popScale * 0.48);

    // Turn toward the walking direction, but keep the face mostly to camera.
    this.bodyGroup.rotation.y = lerp(this.bodyGroup.rotation.y, state.facing * 0.35, damp(10, dt));
    this.face.lookAt(state.facing * 0.6);

    const showTail = this.form === 'flagellate';
    this.tail.forEach((seg, i) => {
      seg.visible = showTail;
      const wave = Math.sin(time * (state.moving ? 18 : 6) - i * 0.9) * 0.08 * (i + 1) * 0.5;
      seg.position.set(-(sx / 2 + 0.05 + i * 0.12), -sy * 0.05 + wave, -0.05);
    });

    // Blink while invulnerable after a hit.
    this.bodyGroup.visible = !state.invuln || Math.floor(time * 12) % 2 === 0;
    this.face.update(dt);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.face.dispose();
    for (const d of this.disposables) d.dispose();
  }
}
