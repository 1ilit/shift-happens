import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CircleGeometry,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  type Scene,
} from 'three';
import { seeded } from '../art/rng';
import type { Glow, PaintedSceneSpec } from './scene-spec';

/** Something that animates every frame. */
export interface Animated {
  update(time: number): void;
}

/**
 * A scene's light and air: the lights on the characters, soft pulsing glows (some with
 * rising bubbles), and specks drifting down through the water.
 */
export class Atmosphere {
  private readonly animated: Animated[] = [];
  private readonly disposables: { dispose(): void }[] = [];
  private hemisphere: HemisphereLight | null = null;
  private key: DirectionalLight | null = null;

  constructor(
    private readonly world: Scene,
    private readonly spec: PaintedSceneSpec,
  ) {
    this.addLights();
    this.addGlows();
    this.addMarineSnow();
  }

  /**
   * A glow a script turns up and down (0 = off, 1 = full): for a vent erupting, say.
   * Taller than wide, rising up from `at`.
   */
  addControlledGlow(
    at: readonly [number, number],
    size: readonly [number, number],
    color: number,
  ): {
    set(strength: number): void;
  } {
    const geometry = new PlaneGeometry(2, 2);
    const texture = softGlowTexture();
    const material = new MeshBasicMaterial({
      depthTest: false,
      color,
      map: texture,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(geometry, texture, material);
    const mesh = new Mesh(geometry, material);
    mesh.position.set(at[0], -at[1] + size[1] * 0.5, -880);
    mesh.scale.set(size[0], size[1], 1);
    this.world.add(mesh);
    return {
      set: (strength) => {
        material.opacity = Math.max(0, Math.min(1, strength));
        mesh.scale.set(size[0] * (0.6 + strength * 0.4), size[1] * (0.4 + strength * 0.6), 1);
        mesh.position.y = -at[1] + mesh.scale.y * 0.5;
      },
    };
  }

  /**
   * How far into the night shift the light is (0 day .. 1 night): the characters' sky and
   * ground light shift toward the night colours, and the key light dims.
   */
  setNight(amount: number, night: { sky: number; ground: number }): void {
    const { sky, ground } = this.spec.ambient;
    if (this.hemisphere) {
      this.hemisphere.color.set(sky).lerp(SCRATCH.set(night.sky), amount);
      this.hemisphere.groundColor.set(ground).lerp(SCRATCH.set(night.ground), amount);
    }
    if (this.key) this.key.intensity = 1.6 - amount * 0.8;
  }

  update(time: number): void {
    for (const a of this.animated) a.update(time);
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }

  private addLights(): void {
    const { sky, ground } = this.spec.ambient;
    const key = new DirectionalLight(0xf2e8ff, 1.6);
    key.position.set(-300, 400, 600);
    this.key = key;
    this.hemisphere = new HemisphereLight(sky, ground, 1.6);
    this.world.add(this.hemisphere, key);
    // Each glowing spot warms whatever walks nearby.
    for (const { at, light } of this.spec.glows) {
      if (!light) continue;
      const point = new PointLight(light.color, light.intensity, light.distance, 0);
      point.position.set(at[0], -at[1] + 80, 220);
      this.world.add(point);
    }
  }

  /** Soft pulsing glows on the scene's lit spots, some with bubbles rising out of them. */
  private addGlows(): void {
    const glowGeo = new PlaneGeometry(2, 2);
    const glowTexture = softGlowTexture();
    const bubbleGeo = new CircleGeometry(1, 16);
    this.disposables.push(glowGeo, glowTexture, bubbleGeo);
    this.spec.glows.forEach((spot, i) => {
      const [gx, gy] = spot.at;
      const mat = new MeshBasicMaterial({
        depthTest: false,
        color: spot.color,
        map: glowTexture,
        transparent: true,
        opacity: 0.25,
        blending: AdditiveBlending,
        depthWrite: false,
      });
      this.disposables.push(mat);
      const glow = new Mesh(glowGeo, mat);
      glow.position.set(gx, -gy, -900);
      glow.scale.set(spot.size[0], spot.size[1], 1);
      this.world.add(glow);
      const bubbles = this.addBubbles(spot, bubbleGeo);
      const rise = spot.bubbles?.rise ?? 0;
      this.animated.push({
        update: (t) => {
          mat.opacity = 0.55 + Math.sin(t * 1.7 + i * 2) * 0.2;
          for (const { mesh, material, offset } of bubbles) {
            const p = (t * 0.25 + offset + i * 0.13) % 1;
            mesh.position.set(gx + Math.sin(t * 2 + offset * 9) * 14, -gy + p * rise, -890);
            mesh.scale.setScalar(3 + p * 5);
            material.opacity = 0.45 * (1 - p);
          }
        },
      });
    });
  }

  private addBubbles(
    spot: Glow,
    geometry: CircleGeometry,
  ): { mesh: Mesh; material: MeshBasicMaterial; offset: number }[] {
    if (!spot.bubbles) return [];
    const { count, color } = spot.bubbles;
    return Array.from({ length: count }, (_, k) => {
      // One material per bubble, so each fades on its own.
      const material = new MeshBasicMaterial({
        depthTest: false,
        color,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      this.disposables.push(material);
      const mesh = new Mesh(geometry, material);
      this.world.add(mesh);
      return { mesh, material, offset: k / count };
    });
  }

  /** Specks of marine snow drifting slowly down, so the water feels deep and still. */
  private addMarineSnow(): void {
    const { count, color } = this.spec.snow;
    const { width, height } = this.spec.size;
    const rand = seeded(5);
    const base = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      base[i * 3] = rand() * width;
      base[i * 3 + 1] = -rand() * height;
      base[i * 3 + 2] = -800;
    }
    const positions = base.slice();
    const geometry = new BufferGeometry();
    const attribute = new BufferAttribute(positions, 3);
    geometry.setAttribute('position', attribute);
    const material = new PointsMaterial({
      depthTest: false,
      color,
      size: 3,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    this.world.add(points);
    this.disposables.push(geometry, material);
    this.animated.push({
      update: (t) => {
        for (let i = 0; i < count; i++) {
          const bx = base[i * 3] ?? 0;
          const by = base[i * 3 + 1] ?? 0;
          positions[i * 3] = bx + Math.sin(t * 0.3 + i) * 12;
          // Drift downward and wrap around.
          positions[i * 3 + 1] = -((((-by + t * (8 + (i % 5) * 3)) % height) + height) % height);
        }
        attribute.needsUpdate = true;
      },
    });
  }
}

const SCRATCH = new Color();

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
