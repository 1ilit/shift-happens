import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { clamp, damp, lerp } from '../../core/math';

export type Expression =
  'neutral' | 'happy' | 'surprised' | 'determined' | 'sad' | 'annoyed' | 'sleepy';

export const EXPRESSIONS: readonly Expression[] = [
  'neutral',
  'happy',
  'surprised',
  'determined',
  'sad',
  'annoyed',
  'sleepy',
];

/** Everything an expression is made of. All values blend smoothly between expressions. */
interface EyeShape {
  /** 0 closed .. 1 open. */
  open: number;
  size: number;
  /** How far the upper lid comes down (0..1). */
  lid: number;
  /** Lid angle: positive lowers the inner corners (angry), negative raises them (sad). */
  lidTilt: number;
  /** 0 = round eyes, 1 = closed happy arcs (^ ^). */
  smile: number;
  /** Brow visibility (0..1) and angle (same sign convention as lidTilt). */
  brow: number;
  browTilt: number;
}

const SHAPES: Record<Expression, EyeShape> = {
  neutral: { open: 1, size: 1, lid: 0, lidTilt: 0, smile: 0, brow: 0, browTilt: 0 },
  happy: { open: 1, size: 1, lid: 0, lidTilt: 0, smile: 1, brow: 0, browTilt: 0 },
  surprised: { open: 1, size: 1.25, lid: 0, lidTilt: 0, smile: 0, brow: 1, browTilt: -0.15 },
  determined: { open: 1, size: 0.95, lid: 0.3, lidTilt: 0.35, smile: 0, brow: 1, browTilt: 0.45 },
  sad: { open: 1, size: 1.05, lid: 0.22, lidTilt: -0.4, smile: 0, brow: 1, browTilt: -0.45 },
  annoyed: { open: 1, size: 0.95, lid: 0.5, lidTilt: 0, smile: 0, brow: 0.8, browTilt: 0.1 },
  sleepy: { open: 1, size: 0.95, lid: 0.62, lidTilt: -0.1, smile: 0, brow: 0, browTilt: 0 },
};

const CANVAS_W = 256;
const CANVAS_H = 128;
const EYE_SPACING = 48;
const BLEND_RATE = 14;
const BLINK_TIME = 0.13;

/**
 * Two simple, expressive cartoon eyes drawn to a small canvas each frame and shown on a
 * plane in front of a character. Supports blinking, looking around and blended expressions.
 */
export class EyeRig {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly texture: CanvasTexture;
  private readonly ink: string;
  private readonly current: EyeShape = { ...SHAPES.neutral };
  private target: EyeShape = SHAPES.neutral;
  private look = { x: 0, y: 0 };
  private lookTarget = { x: 0, y: 0 };
  private blinkTimer = 0;
  private nextBlink: number;

  /** `width` is the eye plane width in world units. */
  constructor(width: number, ink: number, seed = 1) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = CANVAS_W;
    this.canvas.height = CANVAS_H;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
    this.ink = `#${ink.toString(16).padStart(6, '0')}`;

    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.mesh = new Mesh(
      new PlaneGeometry(width, width / 2),
      new MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false }),
    );
    this.mesh.renderOrder = 10;
    this.nextBlink = 1.5 + (seed % 7) * 0.4;
  }

  setExpression(expression: Expression): void {
    this.target = SHAPES[expression];
  }

  /** Where to look, each axis in -1..1 (x right, y up). */
  lookAt(x: number, y: number): void {
    this.lookTarget = { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
  }

  blink(): void {
    this.blinkTimer = BLINK_TIME;
  }

  update(dt: number): void {
    const t = damp(BLEND_RATE, dt);
    for (const key of Object.keys(this.current) as (keyof EyeShape)[]) {
      this.current[key] = lerp(this.current[key], this.target[key], t);
    }
    this.look.x = lerp(this.look.x, this.lookTarget.x, damp(10, dt));
    this.look.y = lerp(this.look.y, this.lookTarget.y, damp(10, dt));

    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blink();
      this.nextBlink = 2 + Math.random() * 3.5;
    }
    this.blinkTimer = Math.max(0, this.blinkTimer - dt);
    this.draw();
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }

  private draw(): void {
    const { ctx } = this;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    const blink = this.blinkTimer > 0 ? Math.sin((this.blinkTimer / BLINK_TIME) * Math.PI) : 0;
    const cx = CANVAS_W / 2 + this.look.x * 12;
    const cy = CANVAS_H / 2 - this.look.y * 9 + 6;
    this.drawEye(cx - EYE_SPACING, cy, -1, blink);
    this.drawEye(cx + EYE_SPACING, cy, 1, blink);
    this.texture.needsUpdate = true;
  }

  /** `side` is -1 for the left eye, 1 for the right; inner corners face the centre. */
  private drawEye(x: number, y: number, side: number, blink: number): void {
    const { ctx } = this;
    const s = this.current;
    const rx = 21 * s.size;
    const ry = 30 * s.size * Math.max(0.07, s.open * (1 - blink));

    ctx.save();
    ctx.fillStyle = this.ink;
    ctx.strokeStyle = this.ink;
    ctx.lineCap = 'round';

    // Round eye, cross-faded with the closed "happy" arc.
    const roundAlpha = clamp(1 - s.smile * 1.6, 0, 1);
    if (roundAlpha > 0.01) {
      ctx.globalAlpha = roundAlpha;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Highlights make the eyes feel alive; they hide when the eye is mostly shut.
      if (ry > 8) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x - rx * 0.32, y - ry * 0.38, 7 * s.size, 0, Math.PI * 2);
        ctx.arc(x + rx * 0.3, y + ry * 0.3, 3.2 * s.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Upper lid: erase everything above a tilted line.
      if (s.lid > 0.01) {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.translate(x, y - ry + ry * 2 * s.lid);
        ctx.rotate(-side * s.lidTilt);
        ctx.fillRect(-46, -90, 92, 90);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    const smileAlpha = clamp(s.smile * 1.6 - 0.6, 0, 1);
    if (smileAlpha > 0.01) {
      ctx.globalAlpha = smileAlpha;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(x, y + 10, 17 * s.size, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }

    if (s.brow > 0.01) {
      ctx.globalAlpha = s.brow;
      ctx.lineWidth = 6;
      ctx.translate(x, y - 30 * s.size - 12);
      ctx.rotate(-side * s.browTilt);
      ctx.beginPath();
      ctx.moveTo(-15, 0);
      ctx.lineTo(15, 0);
      ctx.stroke();
    }
    ctx.restore();
  }
}
