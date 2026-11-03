import {
  Color,
  ConeGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type BufferGeometry,
} from 'three';

/** 3D cellular (Voronoi) noise: returns distances to the nearest and second-nearest cell. */
const CELLULAR_GLSL = /* glsl */ `
vec3 hash3(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)),
           dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453123);
}
vec2 cellular(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int x = -1; x <= 1; x++)
  for (int y = -1; y <= 1; y++)
  for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 r = g + hash3(i + g) - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return sqrt(vec2(d1, d2));
}`;

export interface RadiolarianOptions {
  color: number;
  /** Background colour the organism fades toward with depth. */
  fadeColor: number;
  /** 0 = crisp foreground, 1 = fully faded into the backdrop. */
  fade: number;
  /** Number of cells across the lattice: higher is lacier. */
  density?: number;
  seed?: number;
}

/**
 * A radiolarian: a glassy lattice shell (Voronoi walls with holes cut out) plus
 * radiating spines. Everything is generated, so each one can differ.
 */
export class Radiolarian {
  readonly root = new Group();
  private readonly shellMaterial: ShaderMaterial;

  constructor(options: RadiolarianOptions) {
    const seed = options.seed ?? 0;
    this.shellMaterial = new ShaderMaterial({
      uniforms: {
        uColor: { value: new Color(options.color) },
        uFadeColor: { value: new Color(options.fadeColor) },
        uFade: { value: options.fade },
        uDensity: { value: options.density ?? 4.5 },
        uSeed: { value: seed * 13.7 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vPos;
        varying vec3 vNormal;
        varying vec3 vView;
        void main() {
          vPos = position;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vView = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform vec3 uFadeColor;
        uniform float uFade;
        uniform float uDensity;
        uniform float uSeed;
        varying vec3 vPos;
        varying vec3 vNormal;
        varying vec3 vView;
        ${CELLULAR_GLSL}
        void main() {
          vec2 c = cellular(vPos * uDensity + uSeed);
          float wall = c.y - c.x;
          if (wall > 0.16) discard;
          float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 1.6);
          float edgeGlow = 1.0 - smoothstep(0.0, 0.16, wall);
          vec3 col = mix(uColor, vec3(1.0), rim * 0.55 + edgeGlow * 0.25);
          col = mix(col, uFadeColor, uFade);
          gl_FragColor = vec4(col, mix(0.8, 0.18, uFade));
        }`,
      transparent: true,
      side: DoubleSide,
      depthWrite: false,
    });

    const shell = new Mesh(new IcosahedronGeometry(1, 5), this.shellMaterial);
    this.root.add(shell);
    this.root.add(this.createSpines(options));
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.traverse((obj) => {
      if (obj instanceof Mesh) {
        const mesh = obj as Mesh<BufferGeometry, ShaderMaterial>;
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    });
  }

  private createSpines(options: RadiolarianOptions): InstancedMesh {
    const directions = new IcosahedronGeometry(1, 1).getAttribute('position');
    // The icosphere repeats vertices per face; keep unique directions only.
    const unique = new Map<string, Vector3>();
    for (let i = 0; i < directions.count; i++) {
      const v = new Vector3().fromBufferAttribute(directions, i).normalize();
      unique.set(
        v
          .toArray()
          .map((n) => n.toFixed(3))
          .join(),
        v,
      );
    }
    const spineColor = new Color(options.color).lerp(new Color(0xffffff), 0.35);
    spineColor.lerp(new Color(options.fadeColor), options.fade);
    const material = new ShaderMaterial({
      uniforms: { uColor: { value: spineColor }, uAlpha: { value: 0.9 - options.fade * 0.5 } },
      vertexShader: /* glsl */ `
        void main() { gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uAlpha;
        void main() { gl_FragColor = vec4(uColor, uAlpha); }`,
      transparent: true,
      depthWrite: false,
    });
    const spines = new InstancedMesh(new ConeGeometry(0.035, 0.9, 6), material, unique.size);
    const up = new Vector3(0, 1, 0);
    const m = new Matrix4();
    let i = 0;
    for (const dir of unique.values()) {
      const q = new Quaternion().setFromUnitVectors(up, dir);
      const length = i % 2 === 0 ? 1 : 0.6;
      m.compose(dir.clone().multiplyScalar(1 + 0.45 * length), q, new Vector3(1, length, 1));
      spines.setMatrixAt(i++, m);
    }
    return spines;
  }
}
