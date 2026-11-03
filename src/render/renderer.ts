import {
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';
import { PALETTE } from './palette';

/** Owns the WebGL context, the Three.js scene graph, camera and lights. */
export class Renderer {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 0.1, 200);
  private readonly webgl: WebGLRenderer;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.webgl = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.webgl.outputColorSpace = SRGBColorSpace;
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.scene.background = new Color(PALETTE.background);
    this.scene.fog = new Fog(PALETTE.fog, 30, 70);

    this.scene.add(new HemisphereLight(0xcfefff, 0x1a2a33, 1.4));
    const key = new DirectionalLight(0xffffff, 1.6);
    key.position.set(-6, 10, 12);
    this.scene.add(key);

    this.resize();
    window.addEventListener('resize', this.resize);
  }

  render(): void {
    this.webgl.render(this.scene, this.camera);
  }

  dispose(): void {
    window.removeEventListener('resize', this.resize);
    this.webgl.dispose();
  }

  private readonly resize = (): void => {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    this.webgl.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  };
}
