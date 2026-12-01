import type { Camera, Scene, WebGLRenderer } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/**
 * Painterly look: a Kuwahara filter flattens shading into brush-like patches, then a colour grade,
 * soft vignette and paper grain make the 3D render read as a painting.
 */
const PainterlyShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTexel: { value: [1 / 1280, 1 / 720] },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uTexel;
    uniform float uTime;
    varying vec2 vUv;
    const int R = 4;

    // Mean colour and variance of one quadrant around the pixel.
    void quadrant(vec2 dir, out vec3 mean, out float variance) {
      vec3 sum = vec3(0.0);
      vec3 sumSq = vec3(0.0);
      for (int x = 0; x <= R; x++) {
        for (int y = 0; y <= R; y++) {
          vec3 c = texture2D(tDiffuse, vUv + vec2(float(x), float(y)) * dir * uTexel).rgb;
          sum += c;
          sumSq += c * c;
        }
      }
      float n = float((R + 1) * (R + 1));
      mean = sum / n;
      vec3 v = sumSq / n - mean * mean;
      variance = v.r + v.g + v.b;
    }

    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

    void main() {
      vec3 best = vec3(0.0);
      float bestVar = 1e9;
      vec2 dirs[4];
      dirs[0] = vec2(-1.0, -1.0); dirs[1] = vec2(1.0, -1.0);
      dirs[2] = vec2(-1.0, 1.0); dirs[3] = vec2(1.0, 1.0);
      for (int i = 0; i < 4; i++) {
        vec3 m; float v;
        quadrant(dirs[i], m, v);
        if (v < bestVar) { bestVar = v; best = m; }
      }
      vec3 col = best;

      // Grade: cool, purple-ish shadows and warm highlights, like the reference paintings.
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, col * vec3(0.86, 0.84, 1.08), smoothstep(0.45, 0.0, lum) * 0.6);
      col = mix(col, col * vec3(1.08, 1.0, 0.88), smoothstep(0.5, 1.0, lum) * 0.5);

      vec2 d = vUv - 0.5;
      col *= 1.0 - smoothstep(0.25, 0.75, dot(d, d) * 2.0) * 0.45;
      col += (hash(vUv * 900.0 + uTime) - 0.5) * 0.035;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

/** Post-processing chain: scene → painterly filter → tone mapping and colour space. */
export class PostStack {
  private readonly composer: EffectComposer;
  private readonly painterly: ShaderPass;

  constructor(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.painterly = new ShaderPass(PainterlyShader);
    this.composer.addPass(this.painterly);
    this.composer.addPass(new OutputPass());
  }

  setSize(width: number, height: number, pixelRatio: number): void {
    // The filter samples 100 texels per pixel; rendering at 1x also makes strokes chunkier.
    const ratio = Math.min(pixelRatio, 1);
    this.composer.setPixelRatio(ratio);
    this.composer.setSize(width, height);
    this.painterly.uniforms.uTexel!.value = [1 / (width * ratio), 1 / (height * ratio)];
  }

  render(time = 0): void {
    this.painterly.uniforms.uTime!.value = time % 10;
    this.composer.render();
  }

  dispose(): void {
    this.composer.dispose();
  }
}
