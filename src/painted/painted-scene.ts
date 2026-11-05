import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Scene as ThreeScene,
  SRGBColorSpace,
  type Material,
} from 'three';
import { cutDepthSprites, type DepthSprite } from '../art/layers';
import { pencilDraw } from '../art/pencil';
import { BIRTH_POINT, CHIMNEYS, chimneyMouth, drawVentLayout, VENT_SIZE } from '../art/scenes/vent';
import { seeded } from '../art/rng';
import type { Scene } from '../core/scene';
import { damp, lerp } from '../core/math';
import type { GameContext } from '../game-context';
import { BlobCharacter } from '../render/blob/blob-character';
import type { Pointer } from '../systems/pointer';
import { clampToWalkable, stepToward, type Px } from './walk';

/** Walking speed in painting pixels per second (at the front of the scene). */
const WALK_SPEED = 230;
/** Blob height in pixels at the back and front of the walkable area (depth cue). */
const SCALE_BACK = 120;
const SCALE_FRONT = 150;
const DEPTH_BACK_Y = 560;
const DEPTH_FRONT_Y = 900;
/** How far the 3D blob tips toward the camera, to match the painting's high angle. */
const VIEW_TILT = 0.3;
const BIRTH_TIME = 2.2;
const EXIT_X = VENT_SIZE.width - 120;

export interface PaintedSceneOptions {
  pointer: Pointer;
  /** Called once when the blob walks off the right edge. */
  onExit: () => void;
}

/**
 * Scene 1, the Vent: a painted backdrop with a 3D blob standing on it. Point and click
 * to walk; the camera follows sideways. Coordinates are painting pixels (y down), mapped
 * to world space as (x, -y) under an orthographic camera.
 */
export class PaintedScene implements Scene {
  private readonly world = new ThreeScene();
  private readonly camera = new OrthographicCamera(0, 1, 0, -1, -5000, 5000);
  private readonly backdrop: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly blob: BlobCharacter;
  private readonly blobRig = new Group();
  private readonly overlays: { update(time: number): void }[] = [];
  private readonly depthLayers: { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; baseY: number }[] =
    [];
  private readonly disposables: { dispose(): void }[] = [];
  private pos: Px = [...BIRTH_POINT];
  private target: Px | null = null;
  private facing = 1;
  private moving = false;
  private cameraX = 0;
  private time = 0;
  private birth = 0;
  private exited = false;

  constructor(
    private readonly ctx: GameContext,
    private readonly options: PaintedSceneOptions,
  ) {
    // Draw the backdrop in coloured pencil up front (about a second), so it's ready when shown.
    const layout = drawVentLayout();
    const painting = pencilDraw(layout);
    const texture = new CanvasTexture(painting);
    texture.colorSpace = SRGBColorSpace;
    const geometry = new PlaneGeometry(VENT_SIZE.width, VENT_SIZE.height);
    const material = new MeshBasicMaterial({ map: texture, toneMapped: false });
    this.backdrop = new Mesh(geometry, material);
    this.backdrop.position.set(VENT_SIZE.width / 2, -VENT_SIZE.height / 2, -1000);
    this.backdrop.renderOrder = -10;
    this.world.add(this.backdrop);
    this.addDepthLayers(cutDepthSprites(painting, layout));
    this.disposables.push(texture, geometry, material);

    this.blob = new BlobCharacter();
    this.blobRig.add(this.blob.root);
    this.blob.root.rotation.x = VIEW_TILT;
    this.world.add(this.blobRig);

    this.addLights();
    this.addChimneyGlows();
    this.addMarineSnow();
    this.cameraX = this.clampCamera(this.pos[0]);
  }

  enter(): void {
    this.ctx.renderer.setPost(null);
    this.ctx.renderer.webgl.domElement.style.cursor = 'pointer';
    this.blob.setMood('surprised');
    this.blob.boing(1);
  }

  exit(): void {
    this.ctx.renderer.webgl.domElement.style.cursor = '';
    this.blob.dispose();
    for (const d of this.disposables) d.dispose();
  }

  update(dt: number): void {
    const pointer = this.options.pointer;
    this.birth = Math.min(BIRTH_TIME, this.birth + dt);
    if (this.birth < BIRTH_TIME) return;
    if (this.birth >= BIRTH_TIME && this.birth - dt < BIRTH_TIME) this.blob.setMood('neutral');

    if (pointer.wasClicked())
      this.target = clampToWalkable(this.screenToPainting(pointer.x, pointer.y));

    this.moving = false;
    if (this.target) {
      const speed = WALK_SPEED * (this.depthScale(this.pos[1]) / SCALE_FRONT);
      const { pos, arrived } = stepToward(this.pos, this.target, speed * dt);
      const dx = pos[0] - this.pos[0];
      if (Math.abs(dx) > 0.05) this.facing = Math.sign(dx);
      this.moving = Math.hypot(dx, pos[1] - this.pos[1]) > 0.01;
      this.pos = pos;
      if (arrived || !this.moving) this.target = null;
    }

    if (!this.exited && this.pos[0] > EXIT_X) {
      this.exited = true;
      this.options.onExit();
    }
  }

  render(_alpha: number, frameDt: number): void {
    const dt = Math.min(frameDt, 0.1);
    this.time += dt;
    const { webgl } = this.ctx.renderer;
    const canvas = webgl.domElement;
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);

    // Orthographic view: the painting's full height always fills the screen.
    const viewH = VENT_SIZE.height;
    const viewW = viewH * aspect;
    this.cameraX = lerp(this.cameraX, this.clampCamera(this.pos[0], viewW), damp(4, dt));
    this.camera.left = this.cameraX - viewW / 2;
    this.camera.right = this.cameraX + viewW / 2;
    this.camera.top = 0;
    this.camera.bottom = -viewH;
    this.camera.updateProjectionMatrix();

    // The blob grows out of nothing at birth, then stands where it is.
    const born = Math.min(1, this.birth / 0.6);
    const pop = born < 1 ? Math.sin(born * Math.PI * 0.9) * 1.15 : 1;
    const scale = this.depthScale(this.pos[1]) * pop;
    this.blobRig.position.set(this.pos[0], -this.pos[1], 0);
    this.sortDepthLayers();
    this.blobRig.scale.setScalar(scale);
    this.blob.update(dt, this.time, {
      moving: this.moving,
      facing: this.facing,
      look: this.lookAtCursor(scale),
    });

    for (const o of this.overlays) o.update(this.time);
    webgl.render(this.world, this.camera);
  }

  // ---- Helpers ----

  /** Blob size by depth: smaller further back up the screen. */
  private depthScale(y: number): number {
    const t = Math.max(0, Math.min(1, (y - DEPTH_BACK_Y) / (DEPTH_FRONT_Y - DEPTH_BACK_Y)));
    return lerp(SCALE_BACK, SCALE_FRONT, t);
  }

  private clampCamera(x: number, viewW = VENT_SIZE.height * (16 / 9)): number {
    const half = viewW / 2;
    if (VENT_SIZE.width <= viewW) return VENT_SIZE.width / 2;
    return Math.max(half, Math.min(VENT_SIZE.width - half, x));
  }

  /**
   * Which way the blob's eye should look to follow the cursor (-1..1 each way, y up):
   * leaning further the further the cursor is, easing off so it never stares sideways.
   */
  private lookAtCursor(scale: number): [number, number] | null {
    const { pointer } = this.options;
    if (!pointer.active) return null;
    const [cx, cy] = this.screenToPainting(pointer.x, pointer.y);
    const dx = cx - this.pos[0];
    const dy = this.pos[1] - scale * 0.5 - cy;
    const ease = (d: number): number => d / (Math.abs(d) + 180);
    return [ease(dx) * 1.3, ease(dy) * 1.3];
  }

  /** Pointer (normalized device coordinates) to painting pixels. */
  private screenToPainting(nx: number, ny: number): Px {
    const x = this.camera.left + ((nx + 1) / 2) * (this.camera.right - this.camera.left);
    const y = this.camera.bottom + ((ny + 1) / 2) * (this.camera.top - this.camera.bottom);
    return [x, -y];
  }

  /**
   * Standing objects cut out of the drawing, layered with the blob: each one whose base
   * is nearer the camera than the blob's feet draws in front of him, the rest behind.
   */
  private addDepthLayers(sprites: DepthSprite[]): void {
    for (const sprite of sprites) {
      const texture = new CanvasTexture(sprite.canvas);
      texture.colorSpace = SRGBColorSpace;
      const geometry = new PlaneGeometry(sprite.canvas.width, sprite.canvas.height);
      const material = new MeshBasicMaterial({
        map: texture,
        toneMapped: false,
        alphaTest: 0.5,
        depthTest: false,
        depthWrite: false,
      });
      const mesh = new Mesh(geometry, material);
      // Near the camera, so objects in front also hide the blob's shadow.
      mesh.position.set(
        sprite.x + sprite.canvas.width / 2,
        -(sprite.y + sprite.canvas.height / 2),
        2000,
      );
      this.world.add(mesh);
      this.depthLayers.push({ mesh, baseY: sprite.baseY });
      this.disposables.push(texture, geometry, material);
    }
  }

  private sortDepthLayers(): void {
    const feet = this.pos[1];
    for (const layer of this.depthLayers) {
      const inFront = layer.baseY > feet;
      layer.mesh.renderOrder = inFront ? 100 : -5;
      layer.mesh.material.depthWrite = inFront;
    }
  }

  private addLights(): void {
    const sky = new HemisphereLight(0xb8aee0, 0x3a2c48, 1.6);
    const key = new DirectionalLight(0xf2e8ff, 1.6);
    key.position.set(-300, 400, 600);
    this.world.add(sky, key);
    // Each chimney mouth warms whatever walks nearby.
    for (const c of CHIMNEYS) {
      const [mx, my] = chimneyMouth(c);
      const light = new PointLight(0xff9a5a, 3.2, 650, 0);
      light.position.set(mx, -my + 80, 220);
      this.world.add(light);
    }
  }

  /** Soft pulsing glows on the chimney mouths, with bubbles rising out of them. */
  private addChimneyGlows(): void {
    const glowGeo = new PlaneGeometry(2, 2);
    const glowTexture = softGlowTexture();
    const bubbleGeo = new CircleGeometry(1, 16);
    const bubbleMat = new MeshBasicMaterial({
      depthTest: false,
      color: 0xffd9b0,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.disposables.push(glowGeo, glowTexture, bubbleGeo, bubbleMat);
    CHIMNEYS.forEach((c, i) => {
      const [mx, my] = chimneyMouth(c);
      const mat = new MeshBasicMaterial({
        depthTest: false,
        color: 0xffa060,
        map: glowTexture,
        transparent: true,
        opacity: 0.25,
        blending: AdditiveBlending,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const glow = new Mesh(glowGeo, mat);
      glow.position.set(mx, -my, -900);
      glow.scale.set(c.width * 1.3, c.width * 0.7, 1);
      this.world.add(glow);
      const bubbles = Array.from({ length: 6 }, (_, k) => {
        const b = new Mesh(bubbleGeo, bubbleMat);
        this.world.add(b);
        return { b, offset: k / 6 };
      });
      this.overlays.push({
        update: (t) => {
          mat.opacity = 0.55 + Math.sin(t * 1.7 + i * 2) * 0.2;
          for (const { b, offset } of bubbles) {
            const p = (t * 0.25 + offset + i * 0.13) % 1;
            b.position.set(mx + Math.sin(t * 2 + offset * 9) * 14, -my + p * 300, -890);
            b.scale.setScalar(3 + p * 5);
            (b.material as Material).opacity = 0.45 * (1 - p);
          }
        },
      });
    });
  }

  /** Specks of marine snow drifting slowly down, so the dark water feels deep and still. */
  private addMarineSnow(): void {
    const count = 260;
    const rand = seeded(5);
    const base = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      base[i * 3] = rand() * VENT_SIZE.width;
      base[i * 3 + 1] = -rand() * VENT_SIZE.height;
      base[i * 3 + 2] = -800;
    }
    const positions = base.slice();
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    const material = new PointsMaterial({
      depthTest: false,
      color: 0xdfe4f2,
      size: 3,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    this.world.add(points);
    this.disposables.push(geometry, material);
    this.overlays.push({
      update: (t) => {
        for (let i = 0; i < count; i++) {
          const bx = base[i * 3] ?? 0;
          const by = base[i * 3 + 1] ?? 0;
          positions[i * 3] = bx + Math.sin(t * 0.3 + i) * 12;
          // Drift downward and wrap around.
          positions[i * 3 + 1] = -(
            (((-by + t * (8 + (i % 5) * 3)) % VENT_SIZE.height) + VENT_SIZE.height) %
            VENT_SIZE.height
          );
        }
        geometry.attributes.position!.needsUpdate = true;
      },
    });
  }
}

/** A white circle that fades to transparent at the edge, for soft glows. */
function softGlowTexture(): CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return new CanvasTexture(canvas);
}
