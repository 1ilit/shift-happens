import {
  CanvasTexture,
  Color,
  CustomBlending,
  OneMinusSrcAlphaFactor,
  SrcAlphaFactor,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  OrthographicCamera,
  PlaneGeometry,
  type Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { audio } from '../audio/audio';
import type { Actor } from './actor';
import type { Px } from './walk';

/**
 * Water you can see things in: pools that mirror whoever stands at their edge, round
 * drops that show the world upside down (like a real lens), ripples when something
 * touches them, and rocks that drip. All of it lives on top of the painted backdrop, so
 * the drawing underneath stays the pool's colour and the water adds the life.
 */

export interface WaterSpec {
  /** Centre of the surface, and its half-width and half-height (painting pixels). */
  at: Px;
  rx: number;
  ry: number;
  /** 'pool': a flat surface mirroring what stands behind it. 'drop': a round lens. */
  kind?: 'pool' | 'drop';
  /** The water's own sheen colour. */
  color?: number;
  /** False for a puddle too small to show anything (it still ripples). */
  reflect?: boolean;
  /** Little ripples popping up by themselves each second (a fizzing pool). */
  fizz?: number;
  /**
   * Pools: the line things are mirrored across (painting y), usually the back rim. How
   * much taller a stretch above it is squeezed into the pool (a pool seen at a slant).
   */
  mirrorY?: number;
  squash?: number;
}

export interface DripSpec {
  /** Where the drop forms, and where it lands. */
  from: Px;
  to: Px;
  /** Seconds between drops, at least and at most. */
  every: readonly [number, number];
}

/** Up to this many ripples on one surface at once (the oldest are reused). */
const MAX_RIPPLES = 8;
/** Seconds a ripple lasts. */
const RIPPLE_LIFE = 2.2;
/** Things on this layer show up in reflections (the characters). */
const REFLECT_LAYER = 2;
/** Painting pixels per second², for falling drops. */
const GRAVITY = 2600;
/** Beyond this far from the camera's middle, drips are silent. */
const HEARING = 1300;

interface Ripple {
  x: number;
  y: number;
  age: number;
  strength: number;
}

class Surface {
  readonly mesh: Mesh;
  readonly material: ShaderMaterial;
  private readonly target: WebGLRenderTarget | null;
  private readonly camera = new OrthographicCamera(0, 1, 0, -1, -20000, 20000);
  private readonly ripples: Ripple[] = [];
  private nextRipple = 0;
  private fizzClock = 0;
  private walkClock = 0;

  constructor(readonly spec: WaterSpec) {
    const { at, rx, ry } = spec;
    const kind = spec.kind ?? 'pool';
    const reflect = spec.reflect ?? true;
    this.target = reflect
      ? new WebGLRenderTarget(kind === 'drop' ? 256 : 512, kind === 'drop' ? 256 : 384)
      : null;
    const mirrorY = spec.mirrorY ?? at[1] - ry;
    const line = (mirrorY - (at[1] - ry)) / (2 * ry);
    this.material = new ShaderMaterial({
      // Blended, but not "transparent": three.js draws transparent things after
      // everything else, which put the water over anyone standing in front of its rim.
      // Like the characters' shadows, it's drawn in depth order with the rest instead.
      transparent: false,
      blending: CustomBlending,
      blendSrc: SrcAlphaFactor,
      blendDst: OneMinusSrcAlphaFactor,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uMirror: { value: this.target?.texture ?? null },
        uHasMirror: { value: 0 },
        uTime: { value: 0 },
        uRipples: { value: Array.from({ length: MAX_RIPPLES }, () => new Vector4()) },
        uColor: { value: new Color(spec.color ?? 0x9fd8e0) },
        uTint: { value: new Color(0xffffff) },
        uLine: { value: Math.max(0, Math.min(0.95, line)) },
        uKind: { value: kind === 'drop' ? 1 : 0 },
        uFizz: { value: spec.fizz ?? 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMirror;
        uniform float uHasMirror;
        uniform float uTime;
        uniform vec4 uRipples[${MAX_RIPPLES}];
        uniform vec3 uColor;
        uniform vec3 uTint;
        uniform float uLine;
        uniform float uKind;
        uniform float uFizz;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          // Ripples: rings spreading out, pushing the picture about as they pass.
          vec2 push = vec2(0.0);
          float ring = 0.0;
          for (int i = 0; i < ${MAX_RIPPLES}; i++) {
            vec4 rp = uRipples[i];
            if (rp.w <= 0.0) continue;
            vec2 d = p - rp.xy;
            float dist = length(d);
            float k = (dist - rp.z * 0.85) / (0.07 + rp.z * 0.06);
            float wave = exp(-k * k) * sin(k * 2.6) * rp.w * exp(-rp.z * 1.5);
            push += d / max(dist, 0.001) * wave * 0.07;
            ring += abs(wave);
          }
          // A slow shimmer all the time (a fizzing pool never sits still).
          float jitter = 1.0 + uFizz * 5.0;
          push += vec2(sin(p.y * 17.0 + uTime * 2.1), sin(p.x * 13.0 + uTime * 1.7)) * 0.0035 * jitter;
          vec2 q = p + push;
          vec3 col = uColor;
          float alpha = 0.06;
          if (uKind < 0.5) {
            // A pool: what stands behind the mirror line, upside down below it.
            float fromTop = 0.5 - q.y * 0.5;
            float v = (fromTop - uLine) / (1.0 - uLine);
            if (v > 0.0 && v < 1.0 && uHasMirror > 0.5) {
              vec4 m = texture2D(uMirror, vec2(q.x * 0.5 + 0.5, v));
              float fade = 1.0 - smoothstep(0.55, 1.0, v);
              col = mix(col, m.rgb * 0.8 + uColor * 0.2, m.a);
              alpha = max(alpha, m.a * 0.72 * fade);
            }
          } else {
            // A drop: the whole world squeezed in, upside down, brighter in the middle.
            // The round drop holds the whole square picture (corners and all), bulging
            // out the middle like a lens.
            float rr = min(1.0, length(q));
            vec2 fe = q * (rr / max(max(abs(q.x), abs(q.y)), 0.0001)) * (0.7 + 0.3 * rr);
            if (uHasMirror > 0.5) {
              vec4 m = texture2D(uMirror, 0.5 - fe * 0.5);
              col = mix(col, m.rgb * 0.85 + uColor * 0.15, m.a);
              alpha = max(alpha, m.a * 0.8);
            }
            // A window of light in its top-left, and a darker rim.
            float glint = smoothstep(0.12, 0.0, length(p - vec2(-0.5, 0.52)) - 0.05);
            col = mix(col, vec3(1.0), glint * 0.9);
            alpha = max(alpha, glint * 0.85);
            float rim = smoothstep(0.88, 1.0, r);
            col = mix(col, uColor * 0.55, rim * 0.4);
            alpha = max(alpha, rim * 0.35);
          }
          // Light catching the ripples and the odd sparkle.
          float sparkle = pow(max(0.0, sin(p.x * 9.0 + p.y * 23.0 + uTime * 1.3)), 28.0) * 0.5;
          col += vec3(ring * 0.55 + sparkle);
          alpha = max(alpha, min(0.9, ring * 0.9 + sparkle * 0.6));
          alpha *= smoothstep(1.0, 0.86, r);
          gl_FragColor = vec4(col * uTint, alpha);
          #include <colorspace_fragment>
        }`,
    });
    const geometry = new PlaneGeometry(rx * 2, ry * 2);
    this.mesh = new Mesh(geometry, this.material);
    this.mesh.position.set(at[0], -at[1], 1500);
    // Over the backdrop, under anyone standing in front of the rim.
    this.mesh.renderOrder = kind === 'drop' ? at[1] + ry : mirrorY;
  }

  /** Whether a painting point is on this water. */
  contains([x, y]: Px, margin = 1): boolean {
    const { at, rx, ry } = this.spec;
    return ((x - at[0]) / rx) ** 2 + ((y - at[1]) / ry) ** 2 <= margin * margin;
  }

  ripple([x, y]: Px, strength = 1): void {
    const { at, rx, ry } = this.spec;
    const ripple = { x: (x - at[0]) / rx, y: -(y - at[1]) / ry, age: 0, strength };
    if (this.ripples.length < MAX_RIPPLES) this.ripples.push(ripple);
    else this.ripples[this.nextRipple++ % MAX_RIPPLES] = ripple;
  }

  update(dt: number, time: number, actors: readonly Actor[]): void {
    const uniforms = this.material.uniforms;
    if (uniforms.uTime) uniforms.uTime.value = time;
    // Fizzing: small rings popping up all over.
    const fizz = this.spec.fizz ?? 0;
    if (fizz > 0) {
      this.fizzClock -= dt;
      if (this.fizzClock <= 0) {
        this.fizzClock = (0.4 + Math.random()) / fizz;
        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * 0.8;
        const { at, rx, ry } = this.spec;
        this.ripple([at[0] + Math.cos(a) * d * rx, at[1] + Math.sin(a) * d * ry], 0.45);
      }
    }
    // Anyone wading through.
    this.walkClock -= dt;
    if (this.walkClock <= 0) {
      for (const actor of actors) {
        if (actor.moving && actor.visible && actor.lift === 0 && this.contains(actor.pos, 1.1)) {
          this.ripple(actor.pos, 0.8);
          this.walkClock = 0.32;
        }
      }
    }
    const slots = uniforms.uRipples?.value as Vector4[] | undefined;
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      if (!r) continue;
      r.age += dt;
      if (r.age > RIPPLE_LIFE) this.ripples.splice(i, 1);
    }
    slots?.forEach((slot, i) => {
      const r = this.ripples[i];
      if (r) slot.set(r.x, r.y, r.age, r.strength);
      else slot.set(0, 0, 0, 0);
    });
  }

  /** Draws the characters near it into its mirror (only while it's on screen). */
  reflect(webgl: WebGLRenderer, world: Scene, actors: readonly Actor[], view: View): void {
    const uniforms = this.material.uniforms;
    if (!this.target || !uniforms.uHasMirror) return;
    const { at, rx } = this.spec;
    const onScreen = at[0] + rx * 3 > view.left && at[0] - rx * 3 < view.right;
    const box = this.sourceBox(actors);
    // Only who's standing in the stretch it mirrors (not someone in front of the water).
    const seen = (a: Actor): boolean =>
      a.visible &&
      a.pos[0] > box.left - 90 &&
      a.pos[0] < box.right + 90 &&
      a.pos[1] > box.top &&
      a.pos[1] < box.feet;
    const shown = actors.filter(seen);
    uniforms.uHasMirror.value = onScreen && shown.length > 0 ? 1 : 0;
    if (!onScreen || shown.length === 0) return;
    const cam = this.camera;
    cam.left = box.left;
    cam.right = box.right;
    cam.top = -box.top;
    cam.bottom = -box.bottom;
    cam.updateProjectionMatrix();
    cam.layers.set(REFLECT_LAYER);
    const hidden: Actor[] = [];
    for (const a of actors) {
      enableLayer(a.rig);
      if (a.rig.visible && !shown.includes(a)) {
        a.rig.visible = false;
        hidden.push(a);
      }
    }
    const previous = webgl.getRenderTarget();
    const clearAlpha = webgl.getClearAlpha();
    webgl.getClearColor(CLEAR);
    const background = world.background;
    world.background = null;
    webgl.setRenderTarget(this.target);
    webgl.setClearColor(0x000000, 0);
    webgl.clear();
    webgl.render(world, cam);
    webgl.setRenderTarget(previous);
    webgl.setClearColor(CLEAR, clearAlpha);
    world.background = background;
    for (const a of hidden) a.rig.visible = true;
  }

  /** The stretch of the scene (painting pixels) its mirror shows. */
  private sourceBox(actors: readonly Actor[]): {
    left: number;
    right: number;
    top: number;
    bottom: number;
    feet: number;
  } {
    const { at, rx, ry } = this.spec;
    if ((this.spec.kind ?? 'pool') === 'drop') {
      // A drop is a lens: it frames whoever's nearest, big and upside down.
      let nearest: Actor | null = null;
      let best = rx * 2.6;
      for (const a of actors) {
        const d = Math.hypot(a.pos[0] - at[0], a.pos[1] - (at[1] + ry));
        if (a.visible && d < best) {
          best = d;
          nearest = a;
        }
      }
      const [cx, feet] = nearest ? nearest.pos : [at[0], at[1] + ry];
      const half = rx * 1.25;
      return {
        left: cx - half,
        right: cx + half,
        top: feet + 30 - half * 2,
        bottom: feet + 30,
        feet: feet + 31,
      };
    }
    const mirrorY = this.spec.mirrorY ?? at[1] - ry;
    const below = at[1] + ry - mirrorY;
    const height = below * (this.spec.squash ?? 2.2);
    return {
      left: at[0] - rx,
      right: at[0] + rx,
      top: mirrorY - height,
      bottom: mirrorY,
      feet: mirrorY + 12,
    };
  }

  dispose(): void {
    this.target?.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
    this.mesh.removeFromParent();
  }
}

interface View {
  left: number;
  right: number;
}

const CLEAR = new Color();

function enableLayer(root: Object3D): void {
  root.traverse((node) => node.layers.enable(REFLECT_LAYER));
}

/** One drop: forming, falling, then a splash of droplets. */
interface Drop {
  phase: 'forming' | 'falling' | 'splash';
  t: number;
  y: number;
  speed: number;
  /** Splash droplets: offset and velocity. */
  bits: { x: number; y: number; vx: number; vy: number }[];
}

class Drip {
  private readonly mesh: Mesh;
  private readonly bits: Mesh[] = [];
  private wait: number;
  private drop: Drop | null = null;

  constructor(
    world: Scene,
    readonly spec: DripSpec,
    texture: CanvasTexture,
    private readonly land: (at: Px) => boolean,
  ) {
    const material = new MeshBasicMaterial({
      map: texture,
      // Blended but drawn in depth order (see the water above), so a drop falls behind
      // anyone standing in front of it rather than over them.
      transparent: false,
      blending: CustomBlending,
      blendSrc: SrcAlphaFactor,
      blendDst: OneMinusSrcAlphaFactor,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.mesh = new Mesh(new PlaneGeometry(22, 30), material);
    this.mesh.renderOrder = spec.to[1] + 2;
    this.mesh.visible = false;
    world.add(this.mesh);
    for (let k = 0; k < 3; k++) {
      const bit = new Mesh(new PlaneGeometry(9, 11), material);
      bit.renderOrder = spec.to[1] + 2;
      bit.visible = false;
      world.add(bit);
      this.bits.push(bit);
    }
    this.wait = 0.8 + Math.random() * spec.every[0];
  }

  /** A drop now (poked), unless one's already on its way. */
  now(): void {
    if (!this.drop || this.drop.phase === 'splash') this.wait = 0;
  }

  near([x, y]: Px): boolean {
    return Math.hypot(x - this.spec.from[0], y - this.spec.from[1]) < 70;
  }

  update(dt: number, listenerX: number): void {
    const { from, to, every } = this.spec;
    if (!this.drop) {
      this.wait -= dt;
      if (this.wait > 0) return;
      this.drop = { phase: 'forming', t: 0, y: from[1], speed: 0, bits: [] };
    }
    const drop = this.drop;
    drop.t += dt;
    if (drop.phase === 'forming') {
      const grow = Math.min(1, drop.t / 0.7);
      this.place(from[1] + grow * 6, 0.3 + grow * 0.7, 1 + Math.sin(drop.t * 18) * 0.05 * grow);
      if (drop.t > 0.95) {
        drop.phase = 'falling';
        drop.t = 0;
      }
    } else if (drop.phase === 'falling') {
      drop.speed += GRAVITY * dt;
      drop.y += drop.speed * dt;
      this.place(drop.y, 1, 1.25);
      if (drop.y >= to[1]) {
        drop.phase = 'splash';
        drop.t = 0;
        this.mesh.visible = false;
        const volume = Math.max(0, 1 - Math.abs(to[0] - listenerX) / HEARING);
        if (volume > 0)
          audio.play('drip', { pitch: 0.85 + Math.random() * 0.4, volume: volume * 0.9 });
        if (!this.land(to)) {
          drop.bits = this.bits.map((_, k) => ({
            x: 0,
            y: 0,
            vx: (k - 1) * 90 + (Math.random() - 0.5) * 40,
            vy: -260 - Math.random() * 120,
          }));
        }
      }
    } else {
      for (let k = 0; k < drop.bits.length; k++) {
        const b = drop.bits[k];
        const mesh = this.bits[k];
        if (!b || !mesh) continue;
        b.vy += GRAVITY * 0.6 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        mesh.visible = b.y < 0;
        mesh.position.set(to[0] + b.x, -(to[1] + b.y), 2100);
      }
      if (drop.t > 0.5) {
        for (const mesh of this.bits) mesh.visible = false;
        this.drop = null;
        this.wait = every[0] + Math.random() * (every[1] - every[0]);
      }
    }
  }

  private place(y: number, scale: number, stretch: number): void {
    this.mesh.visible = true;
    this.mesh.position.set(this.spec.from[0], -y, 2100);
    this.mesh.scale.set(scale, scale * stretch, 1);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicMaterial).dispose();
    this.mesh.removeFromParent();
    for (const b of this.bits) {
      b.geometry.dispose();
      b.removeFromParent();
    }
  }
}

/** A drop of water, drawn once: a little teardrop with a shine. */
function dropTexture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 44;
  canvas.height = 60;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const p = new Path2D();
    p.moveTo(22, 4);
    p.bezierCurveTo(30, 22, 40, 32, 40, 40);
    p.arc(22, 40, 18, 0, Math.PI);
    p.bezierCurveTo(4, 32, 14, 22, 22, 4);
    ctx.fillStyle = 'rgba(170, 225, 240, 0.92)';
    ctx.fill(p);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(36, 29, 44, 0.8)';
    ctx.stroke(p);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.ellipse(16, 38, 4, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Every pool, drop and drip in a scene. */
export class Waters {
  private readonly surfaces: Surface[] = [];
  private readonly drips: Drip[] = [];
  private readonly texture: CanvasTexture | null;
  private time = 0;

  constructor(
    private readonly world: Scene,
    waters: readonly WaterSpec[],
    drips: readonly DripSpec[],
  ) {
    for (const spec of waters) {
      const surface = new Surface(spec);
      world.add(surface.mesh);
      this.surfaces.push(surface);
    }
    this.texture = drips.length > 0 ? dropTexture() : null;
    const texture = this.texture;
    if (texture) {
      for (const spec of drips) {
        this.drips.push(new Drip(world, spec, texture, (at) => this.splash(at, 1)));
      }
    }
  }

  /** Ripples whatever water is at a point; false if there's none. */
  splash(at: Px, strength = 1): boolean {
    const surface = this.surfaces.find((s) => s.contains(at, 1.05));
    surface?.ripple(at, strength);
    return surface !== undefined;
  }

  /** Something a click would do here (a plop, a drop), if anything. */
  pokeable(at: Px): boolean {
    return this.surfaces.some((s) => s.contains(at)) || this.drips.some((d) => d.near(at));
  }

  /** A click: a plop in the water, or a drop shaken loose. */
  poke(at: Px): boolean {
    const drip = this.drips.find((d) => d.near(at));
    if (drip) {
      drip.now();
      return true;
    }
    if (!this.surfaces.some((s) => s.contains(at))) return false;
    this.splash(at, 1.2);
    audio.play('plop', { pitch: 0.85 + Math.random() * 0.35 });
    return true;
  }

  /** Makes a drip let go now (by index, in the order the spec lists them). */
  drip(index: number): void {
    this.drips[index]?.now();
  }

  update(
    dt: number,
    webgl: WebGLRenderer,
    actors: readonly Actor[],
    view: View,
    listenerX: number,
  ): void {
    this.time += dt;
    for (const s of this.surfaces) {
      s.update(dt, this.time, actors);
      s.reflect(webgl, this.world, actors, view);
    }
    for (const d of this.drips) d.update(dt, listenerX);
  }

  /** The night (or a mood) darkening the scene darkens the water too. */
  tint(color: Color): void {
    for (const s of this.surfaces)
      (s.material.uniforms.uTint?.value as Color | undefined)?.copy(color);
  }

  dispose(): void {
    for (const s of this.surfaces) s.dispose();
    for (const d of this.drips) d.dispose();
    this.texture?.dispose();
  }
}
