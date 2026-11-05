import type { BufferAttribute, BufferGeometry, Material, Texture } from 'three';
import {
  BackSide,
  CanvasTexture,
  Color,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { STROKE } from '../../art/pencil';
import { damp, lerp } from '../../core/math';
import type { Mood } from '../../story/cutscene';
import {
  ANTENNA_DECAL_SIZE,
  BLUSH_DECAL_SIZE,
  EYE_DECAL_SIZE,
  antennaDecal,
  blushDecal,
  eyeDecal,
  glintDecal,
} from './blob-decals';

/** Body size in model units: about 1.15 wide at the base, 0.72 tall, plus the antenna. */
const WIDTH = 0.45;
const HEIGHT = 0.46;

/** Coloured-pencil palette, from the drawing, toned to sit in the dark vent. */
const BLUE_LIGHT = 0xa9cbe8;
const BLUE_SHADE = 0x7299c8;
const BLUE_RIM = '#2f69b3';
const EYE_BLACK = '#1c1b22';
const BLUSH = '#ee9fb0';
/** The same dark graphite outline every background object has. */
const OUTLINE = 0x241d2c;
const PAPER = 0xf1f0ea;

/** How far the face sits in front of the body's centre (it is drawn over the body). */
const FACE_Z = 0.3;
/** How far the eye can roll toward what it looks at, in model units. */
const EYE_TRAVEL: [number, number] = [0.09, 0.06];

export interface BlobState {
  moving: boolean;
  /** -1 left, 1 right. */
  facing: number;
  /** Where to look, as a direction from the blob (-1..1 each way, y up), if anywhere. */
  look?: [number, number] | null;
}

/** How each mood shapes the one big eye: [open, size]. */
const EYE: Record<Mood, [number, number]> = {
  neutral: [1, 1],
  happy: [0.3, 1.05],
  surprised: [1.1, 1.18],
  annoyed: [0.45, 0.95],
  smug: [0.5, 1],
  sad: [0.75, 0.95],
  determined: [0.62, 0.95],
};

/**
 * The player, after the user's coloured-pencil drawing: a pale-blue bell-shaped blob
 * with a wavy three-lobed hem, one big black eye with a glint and a blue rim, pink blush
 * marks and a springy antenna. The body is 3D but hatched like the background; the face
 * and antenna are flat pencil drawings made by the background's own renderer.
 */
export class BlobCharacter {
  readonly root = new Group();
  private readonly bodyGroup = new Group();
  private readonly body: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly dirs: Float32Array;
  private readonly eye = new Group();
  private readonly glint: Mesh;
  private readonly antenna = new Group();
  private readonly pencilMaterials: ShaderMaterial[] = [];
  private readonly disposables: (BufferGeometry | Material | Texture)[] = [];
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
  private nextBlink = 1.5;

  constructor() {
    const sphere = new IcosahedronGeometry(1, 5);
    sphere.deleteAttribute('normal');
    sphere.deleteAttribute('uv');
    const geometry = mergeVertices(sphere);
    sphere.dispose();
    this.dirs = Float32Array.from(geometry.getAttribute('position').array as Float32Array);

    const bodyMat = pencilMaterial(BLUE_LIGHT, BLUE_SHADE, 1);
    this.body = new Mesh(geometry, bodyMat);
    const outlineMat = sketchOutline(OUTLINE, 0.018);
    this.pencilMaterials.push(bodyMat, outlineMat);
    this.bodyGroup.add(new Mesh(geometry, outlineMat), this.body);
    this.disposables.push(geometry, bodyMat, outlineMat);

    this.glint = this.decal(glintDecal(), 0.1, 3);
    this.addEye();
    this.addBlush();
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

  update(dt: number, time: number, state: BlobState): void {
    if (this.wasMoving && !state.moving) {
      this.jiggle = Math.max(this.jiggle, 0.7);
      this.antennaVel -= state.facing * 4;
    }
    this.wasMoving = state.moving;
    this.jiggle = lerp(this.jiggle, 0, damp(2.5, dt));
    this.crawl = lerp(this.crawl, state.moving ? 1 : 0, damp(6, dt));
    if (state.moving) this.walkPhase += dt * 8;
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

    // Look at what it's told to (the cursor); otherwise ahead, or glance around when idle.
    let lookTarget: [number, number];
    if (state.look) {
      lookTarget = state.look;
    } else if (this.idle > 2.5) {
      this.glance += dt;
      lookTarget = [Math.sin(this.glance * 1.3) > 0 ? -1 : 1, 0];
    } else {
      lookTarget = [state.facing * 0.7, 0];
    }
    const t = damp(8, dt);
    this.look = [lerp(this.look[0], lookTarget[0], t), lerp(this.look[1], lookTarget[1], t)];

    this.deform(time, hop);
    this.animateEye(dt);
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }

  /** A flat pencil drawing on a square plane, drawn over the body in the given order. */
  private decal(texture: CanvasTexture, size: number, order: number, overBody = true): Mesh {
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

  /** Gumdrop shape: a round dome over a skirt that ends in round, cute flaps. */
  private deform(time: number, hop = 0): void {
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
      spread *= 1 + scallop * 0.12 * low ** 4;
      const wobble =
        Math.sin(time * 2.4 + x * 3 + y * 2) * 0.5 + Math.sin(time * 3.1 - z * 3) * 0.5;
      spread *= 1 + wobble * wobbleAmp;
      // Flat underside; its edge hangs down in round flaps with little notches between.
      const flatY = Math.max(y, -0.36 - scallop * 0.24);
      arr[i * 3] = (x * spread * WIDTH) / Math.sqrt(squash);
      arr[i * 3 + 1] = (flatY + 0.6) * HEIGHT * squash;
      arr[i * 3 + 2] = (z * spread * WIDTH * 0.85) / Math.sqrt(squash);
    }
    pos.needsUpdate = true;
    this.body.geometry.computeVertexNormals();
    this.body.geometry.computeBoundingSphere();
  }

  /** One big black eye in a closed blue rim, with a glint left as bare paper. */
  private addEye(): void {
    const ball = this.decal(eyeDecal({ rim: BLUE_RIM, black: EYE_BLACK }), EYE_DECAL_SIZE, 2);
    this.eye.add(ball, this.glint);
    this.eye.position.set(0, HEIGHT * 0.95, FACE_Z);
    this.bodyGroup.add(this.eye);
  }

  private addBlush(): void {
    for (const side of [-1, 1]) {
      const cheek = this.decal(blushDecal(BLUSH), BLUSH_DECAL_SIZE, 1);
      cheek.position.set(side * 0.25, HEIGHT * 0.7, FACE_Z);
      cheek.rotation.z = side * -0.12;
      this.bodyGroup.add(cheek);
    }
  }

  /** A stalk with a ring on top, springing around as it moves. Its base hides in the head. */
  private addAntenna(): void {
    const css = `#${new Color(BLUE_LIGHT).getHexString()}`;
    const stick = this.decal(antennaDecal(css, BLUE_RIM), ANTENNA_DECAL_SIZE, 0, false);
    stick.position.y = 0.16;
    this.antenna.add(stick);
    this.antenna.position.set(0, HEIGHT * 1.4, 0);
    this.bodyGroup.add(this.antenna);
  }

  private addShadow(): void {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, 'rgba(8,4,16,0.55)');
      g.addColorStop(1, 'rgba(8,4,16,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    const texture = new CanvasTexture(canvas);
    const mat = new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
    const geo = new PlaneGeometry(1.6, 1.1);
    const shadow = new Mesh(geo, mat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.005;
    this.root.add(shadow);
    this.disposables.push(texture, mat, geo);
  }

  private animateEye(dt: number): void {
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
    this.eye.scale.set(size, size * Math.max(0.08, open * blink), 1);
    // The eye rolls toward what it looks at; the glint stays put against the light,
    // which is what makes it read as a round, turning eyeball.
    const [lx, ly] = this.look;
    this.eye.position.x = lx * EYE_TRAVEL[0];
    this.eye.position.y = HEIGHT * 0.95 + ly * EYE_TRAVEL[1];
    this.glint.position.set(0.06 - lx * 0.03, 0.06 - ly * 0.025, 0);
  }
}

/** Shared GLSL: a cheap hash for grain and stroke variation. */
const HASH = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
`;

/**
 * The background's crayon treatment, so the blob looks drawn by the same hand: flat-ish
 * colour with gentle light, strokes the size of the background's, colour thinning
 * toward the edge and paper flecks in the gaps.
 * Strokes live in the body's own space, so they travel with it instead of sliding over it.
 */
function pencilMaterial(light: number, shade: number, seed: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uLight: { value: new Color(light) },
      uShade: { value: new Color(shade) },
      uPaper: { value: new Color(PAPER) },
      uSeed: { value: seed },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec2 vBody;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        // Body-space position in background-painting pixels (the blob is ~135 px per unit).
        vBody = position.xy * 135.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      uniform vec3 uShade;
      uniform vec3 uPaper;
      uniform float uSeed;
      varying vec3 vNormal;
      varying vec2 vBody;
      ${HASH}

      // One layer of crayon strokes, like crayonLayer() in art/pencil.ts.
      // Returns (pressure, tone, grain).
      vec3 crayon(vec2 p, float seed) {
        float angle = -1.2 + (hash(vec2(uSeed, 1.0)) - 0.5) * 1.1;
        vec2 dir = vec2(cos(angle), sin(angle));
        p += uSeed * 97.0;
        float along = dot(p, dir);
        float across = dot(p, vec2(-dir.y, dir.x));
        float bandPos = (across + sin(along * 0.012 + seed) * 2.5) / ${STROKE.band.toFixed(1)};
        float band = floor(bandPos);
        float f = bandPos - band;
        float len = ${STROKE.segMin.toFixed(1)} + hash(vec2(band, 3.0 + seed)) * ${STROKE.segRange.toFixed(1)};
        float segPos = (along + hash(vec2(band, 1.0 + seed)) * len) / len;
        float seg = floor(segPos);
        float t = segPos - seg;
        float edge = 1.0 - pow(abs(2.0 * f - 1.0), 2.5);
        float ends = min(1.0, t / 0.08) * min(1.0, (1.0 - t) / 0.12);
        float strength = 0.88 + hash(vec2(band, seg + 7.0)) * 0.16;
        float grain = vnoise(vec2(along / 8.0, across / 1.6)) * 0.6
                    + hash(floor(vec2(along / 1.5, across / 1.2)) + 5.0) * 0.4;
        float tone = (hash(vec2(band, seg + 13.0)) - 0.5) * 0.22;
        return vec3(strength * (0.4 + 0.6 * edge) * (0.65 + 0.35 * ends), tone, grain);
      }

      void main() {
        vec3 n = normalize(vNormal);
        // Gentle, flat-ish light like the background's objects: lit top-left.
        float lit = smoothstep(-0.1, 0.55, dot(n, normalize(vec3(-0.45, 0.7, 0.55))));
        vec3 col = mix(uShade, uLight, 0.5 + 0.5 * lit);
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        // Two overlapping layers of strokes, like going over an area twice.
        vec3 l1 = crayon(vBody, uSeed);
        vec3 l2 = crayon(vBody + vec2(37.0, ${(STROKE.band / 2).toFixed(1)}), uSeed + 101.0);
        // Colour thins out near the silhouette, like inside a background object's outline.
        float nearEdge = 1.0 - smoothstep(0.15, 0.35, abs(n.z));
        float base = (0.74 + (1.0 - lum) * 0.18) * (1.0 - nearEdge * 0.18);
        float c1 = base * l1.x - l1.z;
        float c2 = base * l2.x - l2.z;
        vec3 best = c1 >= c2 ? l1 : l2;
        float cover = max(c1, c2);
        if (cover > 0.0) {
          col *= 0.74 + min(1.0, cover * 2.5) * 0.38 + best.y - (0.5 - best.z) * 0.14;
        } else {
          col = mix(col, uPaper, min(1.0, -cover * 4.0) * ${STROKE.paperMix.toFixed(2)});
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * A rough graphite outline: back faces pushed out along their normals by a width that
 * varies along the edge, with flecks where the pencil skipped over the paper.
 */
function sketchOutline(color: number, width: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(color) },
      uWidth: { value: width },
    },
    vertexShader: /* glsl */ `
      uniform float uWidth;
      ${HASH}
      void main() {
        float wobble = hash(floor(position.xy * 9.0)) * 0.5 + 0.75;
        vec3 p = position + normal * uWidth * wobble;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      ${HASH}
      void main() {
        float tooth = hash(floor(gl_FragCoord.xy / 1.5));
        if (tooth < 0.1) discard;
        gl_FragColor = vec4(uColor * (0.85 + tooth * 0.25), 1.0);
        #include <colorspace_fragment>
      }`,
    side: BackSide,
  });
}
