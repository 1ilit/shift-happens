import type { BufferAttribute, BufferGeometry, Material, Texture } from 'three';
import {
  CanvasTexture,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MultiplyBlending,
  PlaneGeometry,
  type ShaderMaterial,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { damp, lerp } from '../../core/math';
import type { Mood } from '../../story/cutscene';
import { decalTexture, type Drawing } from './blob-decals';
import {
  antennaDrawing,
  blushDrawing,
  glintDrawing,
  PLAYER_LOOK,
  type CellLook,
} from './cell-look';
import { pencilMaterial, sketchOutline } from './pencil-shaders';

/** The same dark graphite outline every background object has. */
const OUTLINE = 0x241d2c;

export interface CellState {
  moving: boolean;
  /** -1 left, 1 right. */
  facing: number;
  /** Where to look, as a direction from the cell (-1..1 each way, y up), if anywhere. */
  look?: readonly [number, number] | null;
}

/** How each mood shapes the eyes: [open, size]. */
const EYE: Record<Mood, [number, number]> = {
  neutral: [1, 1],
  happy: [0.3, 1.05],
  surprised: [1.1, 1.18],
  annoyed: [0.45, 0.95],
  smug: [0.5, 1],
  sad: [0.75, 0.95],
  determined: [0.62, 0.95],
  // Eyes shut (asleep on the job).
  sleepy: [0.06, 1],
};

/**
 * A cell character: a squishy 3D body crayoned like the background, with a flat pencil
 * face (eyes, blush, extras) drawn by the background's own renderer. It hops when it
 * walks, blinks, follows what it looks at, and boings when it stops. What it looks like
 * comes from a `CellLook`: the player and HR are both one of these.
 */
export class CellCharacter {
  readonly root = new Group();
  private readonly bodyGroup = new Group();
  private readonly body: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly dirs: Float32Array;
  private readonly eyes = new Group();
  private readonly glints: Mesh[] = [];
  private readonly antenna = new Group();
  private readonly disposables: (BufferGeometry | Material | Texture)[] = [];
  private readonly faceZ: number;
  private eyeShape: [number, number] = [...EYE.neutral];
  private eyeTarget: [number, number] = EYE.neutral;
  private jiggle = 0;
  private wasMoving = false;
  private crawl = 0;
  private walkPhase = 0;
  private idle = 0;
  private glance = 0;
  private look: [number, number] = [0, 0];
  private antennaSwing = 0;
  private antennaVel = 0;
  private blinkTimer = 0;
  /** First blink at a random moment, so a crowd doesn't all blink at once. */
  private nextBlink = 1 + Math.random() * 3;

  constructor(
    private readonly lookSpec: CellLook = PLAYER_LOOK,
    seed = 1,
  ) {
    const sphere = new IcosahedronGeometry(1, 5);
    sphere.deleteAttribute('normal');
    sphere.deleteAttribute('uv');
    const geometry = mergeVertices(sphere);
    sphere.dispose();
    this.dirs = Float32Array.from(geometry.getAttribute('position').array as Float32Array);
    this.faceZ = lookSpec.width * 0.67;

    const bodyMat = pencilMaterial(lookSpec.light, lookSpec.shade, seed);
    this.body = new Mesh(geometry, bodyMat);
    const outlineMat = sketchOutline(OUTLINE, 0.018);
    const outline = new Mesh(geometry, outlineMat);
    // The body reshapes every frame; skip re-measuring its bounds just for culling.
    this.body.frustumCulled = false;
    outline.frustumCulled = false;
    this.bodyGroup.add(outline, this.body);
    this.disposables.push(geometry, bodyMat, outlineMat);

    this.addEyes();
    this.addBlush();
    this.addExtras();
    this.addAntenna();
    this.addShadow();
    this.root.add(this.bodyGroup);
    this.deform(0);
  }

  setMood(mood: Mood): void {
    this.eyeTarget = EYE[mood];
  }

  /** A little boing: used when it's born, stops, or gets poked. */
  boing(amount = 1): void {
    this.jiggle = Math.max(this.jiggle, amount);
    this.antennaVel += amount * 3;
  }

  /** Blinks right now (for a camera flash, say). */
  blink(seconds = 0.25): void {
    this.blinkTimer = seconds;
    this.nextBlink = 2 + Math.random() * 3;
  }

  update(dt: number, time: number, state: CellState): void {
    if (this.wasMoving && !state.moving) {
      this.jiggle = Math.max(this.jiggle, 0.7);
      this.antennaVel -= state.facing * 4;
    }
    this.wasMoving = state.moving;
    this.jiggle = lerp(this.jiggle, 0, damp(2.5, dt));
    this.crawl = lerp(this.crawl, state.moving ? 1 : 0, damp(6, dt));
    if (state.moving) this.walkPhase += dt * 11;
    this.idle = state.moving ? 0 : this.idle + dt;

    // Scoot along with a squishy hop, leaning into the direction of travel.
    const hop = Math.abs(Math.sin(this.walkPhase)) * this.crawl;
    this.bodyGroup.position.y = hop * 0.05;
    this.bodyGroup.rotation.z = lerp(
      this.bodyGroup.rotation.z,
      -state.facing * 0.07 * this.crawl,
      damp(8, dt),
    );

    // The antenna is a damped spring: it trails behind when walking and boings on stops.
    const target = state.facing * 0.35 * this.crawl;
    this.antennaVel += (target - this.antennaSwing) * 60 * dt - this.antennaVel * 5 * dt;
    this.antennaSwing += this.antennaVel * dt;
    this.antenna.rotation.z = this.antennaSwing;

    // Look at what it's told to; otherwise ahead, or glance around when idle.
    let lookTarget: readonly [number, number];
    if (state.look) {
      lookTarget = state.look;
    } else if (this.idle > 2.5) {
      // A slow, easy look around (not darting side to side).
      this.glance += dt;
      lookTarget = [Math.sin(this.glance * 0.5) * 0.8, Math.sin(this.glance * 0.31) * 0.25];
    } else {
      lookTarget = [state.facing * 0.7, 0];
    }
    const t = damp(8, dt);
    this.look = [lerp(this.look[0], lookTarget[0], t), lerp(this.look[1], lookTarget[1], t)];

    this.deform(time, hop);
    this.animateEyes(dt);
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }

  /** A flat pencil drawing on a square plane, drawn over the body in the given order. */
  private decal(drawing: Drawing, size: number, order: number, overBody = true): Mesh {
    const texture = decalTexture(size, drawing);
    const material = new MeshBasicMaterial({
      map: texture,
      alphaTest: 0.5,
      toneMapped: false,
      depthTest: !overBody,
    });
    const geometry = new PlaneGeometry(size, size);
    this.disposables.push(texture, material, geometry);
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = order;
    return mesh;
  }

  /** Gumdrop shape: a round dome over a skirt that ends in round flaps (if it has any). */
  private deform(time: number, hop = 0): void {
    const { width, height, flaps } = this.lookSpec;
    const pos = this.body.geometry.getAttribute('position') as BufferAttribute;
    const arr = pos.array as Float32Array;
    const wobbleAmp = 0.02 + this.jiggle * 0.06;
    const squash = 1 + Math.sin(time * 9) * this.jiggle * 0.1 + (hop - 0.5) * 0.08 * this.crawl;
    for (let i = 0; i < pos.count; i++) {
      const x = this.dirs[i * 3] ?? 0;
      const y = this.dirs[i * 3 + 1] ?? 0;
      const z = this.dirs[i * 3 + 2] ?? 0;
      const around = Math.atan2(z, x);
      const low = (1 - y) / 2; // 0 at the top, 1 at the bottom
      // A round, plump dome, flaring gently into the skirt near the bottom.
      const flare = Math.max(0, Math.min(1, (low - 0.3) / 0.7));
      let spread = 0.92 + 0.36 * flare ** 1.5;
      // The hem: six round flaps around (three across the front), swaying as it walks.
      const scallop = Math.sqrt(Math.abs(Math.sin(around * 3 + Math.sin(this.walkPhase) * 0.2)));
      spread *= 1 + scallop * 0.12 * flaps * low ** 4;
      const wobble =
        Math.sin(time * 2.4 + x * 3 + y * 2) * 0.5 + Math.sin(time * 3.1 - z * 3) * 0.5;
      spread *= 1 + wobble * wobbleAmp;
      // Flat underside; its edge hangs down in round flaps with little notches between.
      const flatY = Math.max(y, -0.36 - scallop * 0.24 * flaps);
      arr[i * 3] = (x * spread * width) / Math.sqrt(squash);
      arr[i * 3 + 1] = (flatY + 0.6) * height * squash;
      arr[i * 3 + 2] = (z * spread * width * 0.85) / Math.sqrt(squash);
    }
    pos.needsUpdate = true;
    this.body.geometry.computeVertexNormals();
  }

  /** The eyes, each with a glint left as bare paper. They move and blink together. */
  private addEyes(): void {
    const { eyes } = this.lookSpec;
    eyes.spots.forEach(([x, y]) => {
      const ball = this.decal(eyes.drawing, eyes.size, 2);
      ball.position.set(x, y, 0);
      const shine = this.decal(glintDrawing(this.lookSpec), eyes.glint.radius * 3.2, 3);
      this.glints.push(shine);
      this.eyes.add(ball, shine);
    });
    this.eyes.position.set(0, this.lookSpec.height * eyes.y, this.faceZ);
    this.bodyGroup.add(this.eyes);
  }

  private addBlush(): void {
    const drawing = blushDrawing(this.lookSpec);
    if (!drawing) return;
    const { height, width } = this.lookSpec;
    for (const side of [-1, 1]) {
      const cheek = this.decal(drawing, 0.3, 1);
      cheek.position.set(side * width * 0.56, height * 0.7, this.faceZ);
      cheek.rotation.z = side * -0.12;
      this.bodyGroup.add(cheek);
    }
  }

  /** Glasses, ties, clipboards: flat pieces on the front of the body. */
  private addExtras(): void {
    const { height } = this.lookSpec;
    for (const extra of this.lookSpec.extras) {
      const mesh = this.decal(extra.drawing, extra.size, 4);
      mesh.position.set(extra.at[0], height * extra.at[1], this.faceZ + 0.02);
      mesh.rotation.z = extra.rotation ?? 0;
      this.bodyGroup.add(mesh);
    }
  }

  /**
   * A stalk with a ring on top, springing around as it moves. It stands a little behind
   * the body's centre, so the head always covers the stalk's base (the camera's tilt
   * would otherwise let the base poke through the top of the dome).
   */
  private addAntenna(): void {
    const drawing = antennaDrawing(this.lookSpec);
    if (!drawing) return;
    const stick = this.decal(drawing, 0.4, 0, false);
    stick.position.set(0, 0.16, -0.12);
    this.antenna.add(stick);
    this.antenna.position.set(0, this.lookSpec.height * 1.4, 0);
    this.bodyGroup.add(this.antenna);
  }

  private addShadow(): void {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // White multiplies to nothing; the dark middle darkens the ground under it.
      const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, 'rgb(118, 112, 126)');
      g.addColorStop(1, 'rgb(255, 255, 255)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    const texture = new CanvasTexture(canvas);
    // Multiplied onto the ground rather than see-through, so it's drawn in depth order
    // with everything else (objects in front of the character cover its shadow too).
    const mat = new MeshBasicMaterial({
      map: texture,
      blending: MultiplyBlending,
      // three.js only multiplies with premultiplied alpha.
      premultipliedAlpha: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
    const geo = new PlaneGeometry(this.lookSpec.width * 3.6, 1.1);
    const shadow = new Mesh(geo, mat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.005;
    shadow.renderOrder = -1;
    this.root.add(shadow);
    this.disposables.push(texture, mat, geo);
  }

  private animateEyes(dt: number): void {
    const { eyes, height } = this.lookSpec;
    const t = damp(10, dt);
    this.eyeShape = [
      lerp(this.eyeShape[0], this.eyeTarget[0], t),
      lerp(this.eyeShape[1], this.eyeTarget[1], t),
    ];
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blinkTimer = 0.12;
      this.nextBlink = 2 + Math.random() * 3;
    }
    this.blinkTimer = Math.max(0, this.blinkTimer - dt);
    const blink = this.blinkTimer > 0 ? 0.08 : 1;
    const [open, size] = this.eyeShape;
    this.eyes.scale.set(size, size * Math.max(0.08, open * blink), 1);
    // The eyes roll toward what they look at; the glints stay put against the light,
    // which is what makes them read as round, turning eyeballs.
    const [lx, ly] = this.look;
    this.eyes.position.x = lx * eyes.travel[0];
    this.eyes.position.y = height * eyes.y + ly * eyes.travel[1];
    const [gx, gy] = eyes.glint.at;
    this.glints.forEach((shine, i) => {
      const [sx, sy] = eyes.spots[i] ?? [0, 0];
      shine.position.set(sx + gx - lx * gx * 0.5, sy + gy - ly * gy * 0.4, 0);
    });
  }
}
