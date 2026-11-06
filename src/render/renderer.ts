import {
  Color,
  NeutralToneMapping,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';
import type { PostStack } from './post';

/**
 * The sharpest the canvas is drawn, in device pixels per CSS pixel. The painted backdrops
 * hold about one texel per CSS pixel, so going higher (retina's 2x) mostly costs GPU time
 * (a quarter more pixels again than 1.5x) for little visible gain.
 */
const MAX_PIXEL_RATIO = 1.5;

/** Owns the WebGL context, the Three.js scene graph and the camera. Scenes add their own lights. */
export class Renderer {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 0.1, 200);
  readonly webgl: WebGLRenderer;
  private post: PostStack | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.webgl = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.webgl.outputColorSpace = SRGBColorSpace;
    // Neutral tone mapping keeps pastels pastel instead of shifting their hue.
    this.webgl.toneMapping = NeutralToneMapping;
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));

    this.scene.background = new Color(0x120f1c);

    this.resize();
    window.addEventListener('resize', this.resize);
  }

  /** Routes rendering through a post-processing stack, or straight to screen with `null`. */
  setPost(post: PostStack | null): void {
    this.post?.dispose();
    this.post = post;
    this.resize();
  }

  render(): void {
    if (this.post) this.post.render(performance.now() / 1000);
    else this.webgl.render(this.scene, this.camera);
  }

  dispose(): void {
    window.removeEventListener('resize', this.resize);
    this.webgl.dispose();
  }

  private readonly resize = (): void => {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    this.webgl.setSize(w, h, false);
    this.post?.setSize(w, h, this.webgl.getPixelRatio());
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  };
}
