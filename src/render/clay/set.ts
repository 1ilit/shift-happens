import {
  CircleGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  ShaderMaterial,
  SphereGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import type { DecorDef } from '../../adventure/types';
import { createClayMaterial } from './clay-material';
import { createProp, type Prop } from './props';

/** The set's base palette: cool shadows, warm light pooling on a sandy floor. */
const BASE = {
  skyTop: 0x1f1a33,
  skyMid: 0x34445a,
  horizon: 0xb8735a,
  ground: 0x9c7468,
  groundLight: 0xd9a58c,
  bubble: 0xcfe8f0,
} as const;

/**
 * A clay diorama: painted-looking backdrop, sandy ground with a warm pool of light,
 * cozy lighting, drifting bubbles and any decor props. Shared by cutscenes and screens.
 */
export class ClaySet {
  readonly root = new Group();
  private readonly props: Prop[] = [];
  private readonly bubbles: Mesh[] = [];
  private readonly disposables: (BufferGeometry | Material)[] = [];

  constructor(decor: readonly DecorDef[]) {
    this.buildBackdrop();
    this.buildLights();
    decor.forEach((d, i) => this.addProp(d, i));
  }

  addProp(def: DecorDef, seed: number): Prop {
    const prop = createProp(def.prop, seed);
    prop.object.position.set(def.pos.x, 0, def.pos.z);
    prop.object.scale.setScalar(def.scale ?? 1);
    prop.object.rotation.y = def.rotation ?? 0;
    this.props.push(prop);
    this.root.add(prop.object);
    return prop;
  }

  update(time: number): void {
    for (const prop of this.props) prop.update(time);
    for (const [i, b] of this.bubbles.entries()) {
      b.position.y = ((time * (0.3 + (i % 3) * 0.1) + i * 1.7) % 6) + 0.2;
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const prop of this.props) prop.dispose();
    for (const d of this.disposables) d.dispose();
  }

  private buildBackdrop(): void {
    const skyMat = new ShaderMaterial({
      uniforms: {
        uTop: { value: new Color(BASE.skyTop) },
        uMid: { value: new Color(BASE.skyMid) },
        uHorizon: { value: new Color(BASE.horizon) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon;
        varying vec2 vUv;
        void main() {
          vec3 col = mix(uMid, uTop, smoothstep(0.35, 1.0, vUv.y));
          col = mix(col, uHorizon, exp(-pow((vUv.y - 0.3) * 6.0, 2.0)) * 0.45);
          gl_FragColor = vec4(col, 1.0);
        }`,
      depthWrite: false,
    });
    const skyGeo = new PlaneGeometry(90, 45);
    const sky = new Mesh(skyGeo, skyMat);
    sky.position.set(0, 6, -18);
    this.root.add(sky);

    const groundMat = createClayMaterial(BASE.ground);
    const groundGeo = new CircleGeometry(40, 64);
    const ground = new Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    const poolMat = createClayMaterial(BASE.groundLight);
    const poolGeo = new CircleGeometry(6, 48);
    const pool = new Mesh(poolGeo, poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.005;
    pool.scale.y = 0.5;
    this.root.add(ground, pool);

    const bubbleMat = new MeshStandardMaterial({
      color: BASE.bubble,
      transparent: true,
      opacity: 0.35,
      roughness: 0.1,
    });
    const bubbleGeo = new SphereGeometry(0.08, 12, 8);
    for (let i = 0; i < 14; i++) {
      const bubble = new Mesh(bubbleGeo, bubbleMat);
      bubble.position.set(-7 + ((i * 7.3) % 14), 0, -2.5 - (i % 4));
      bubble.scale.setScalar(0.6 + (i % 3) * 0.4);
      this.bubbles.push(bubble);
      this.root.add(bubble);
    }
    this.disposables.push(
      skyMat,
      skyGeo,
      groundMat,
      groundGeo,
      poolMat,
      poolGeo,
      bubbleMat,
      bubbleGeo,
    );
  }

  private buildLights(): void {
    const sky = new HemisphereLight(0xa9b8e8, 0x3a2c40, 0.9);
    const key = new DirectionalLight(0xffd9b0, 1.7);
    key.position.set(-4, 7, 6);
    const rim = new DirectionalLight(0x8fc6ff, 0.8);
    rim.position.set(5, 4, -6);
    const pool = new PointLight(0xffb27a, 6, 10, 1.5);
    pool.position.set(0, 3, 2);
    this.root.add(sky, key, rim, pool);
  }
}
