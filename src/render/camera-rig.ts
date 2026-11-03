import type { PerspectiveCamera } from 'three';
import { damp, type Vec2 } from '../core/math';

const DISTANCE = 26;
const FOLLOW_RATE = 10;
const LOOK_AHEAD = 2.5;
const SHAKE_DECAY = 6;

/** Side-on follow camera with look-ahead and trauma-based screen shake. */
export class CameraRig {
  private readonly focus: Vec2 = { x: 0, y: 0 };
  private trauma = 0;
  private time = 0;
  /** 0 disables shake (accessibility setting). */
  shakeScale = 1;
  private bounds: { minX: number; maxX: number; minY: number; maxY: number } | null = null;

  constructor(private readonly camera: PerspectiveCamera) {}

  /** Keeps the view inside the level so the void beyond its edges never shows. */
  setBounds(minX: number, maxX: number, minY: number, maxY: number): void {
    this.bounds = { minX, maxX, minY, maxY };
  }

  snapTo(target: Vec2): void {
    this.focus.x = target.x;
    this.focus.y = target.y + 1;
    this.clampFocus();
  }

  /** Adds screen shake; `amount` 0..1 stacks and decays over time. */
  shake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(target: Vec2, facing: number, frameDt: number): void {
    const t = damp(FOLLOW_RATE, frameDt);
    this.focus.x += (target.x + facing * LOOK_AHEAD - this.focus.x) * t;
    this.focus.y += (target.y + 1 - this.focus.y) * t;
    this.clampFocus();

    this.time += frameDt;
    this.trauma = Math.max(0, this.trauma - SHAKE_DECAY * frameDt * this.trauma - frameDt * 0.5);
    const s = this.trauma * this.trauma * this.shakeScale * 0.6;
    const sx = Math.sin(this.time * 71) * s;
    const sy = Math.cos(this.time * 53) * s;

    this.camera.position.set(this.focus.x + sx, this.focus.y + 2 + sy, DISTANCE);
    this.camera.lookAt(this.focus.x + sx, this.focus.y + sy, 0);
  }

  private clampFocus(): void {
    if (!this.bounds) return;
    const halfH = DISTANCE * Math.tan((this.camera.fov * Math.PI) / 360);
    const halfW = halfH * this.camera.aspect;
    const { minX, maxX, minY, maxY } = this.bounds;
    const clampAxis = (v: number, lo: number, hi: number) =>
      lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));
    this.focus.x = clampAxis(this.focus.x, minX + halfW, maxX - halfW);
    this.focus.y = clampAxis(this.focus.y, minY + halfH, maxY - halfH);
  }
}
