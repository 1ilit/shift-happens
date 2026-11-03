import { CircleGeometry, Color, Mesh, ShaderMaterial } from 'three';

export interface DiatomOptions {
  color: number;
  fadeColor: number;
  fade: number;
  /** Radial ribs around the shell. */
  ribs?: number;
  /** Elongation: 1 = round (centric), >1 = boat-shaped (pennate). */
  elongation?: number;
}

/**
 * A diatom's glass shell seen face-on: rings, radial ribs and rows of pores, drawn
 * entirely in a shader so it stays crisp at any size.
 */
export function createDiatom(options: DiatomOptions): Mesh<CircleGeometry, ShaderMaterial> {
  const material = new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(options.color) },
      uFadeColor: { value: new Color(options.fadeColor) },
      uFade: { value: options.fade },
      uRibs: { value: options.ribs ?? 28 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uFadeColor;
      uniform float uFade;
      uniform float uRibs;
      varying vec2 vUv;
      const float TAU = 6.2831853;
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float a = atan(vUv.y, vUv.x) / TAU + 0.5;

        float rim = smoothstep(0.86, 0.93, r) * (1.0 - smoothstep(0.97, 1.0, r));
        float rib = 1.0 - smoothstep(0.0, 0.08, abs(fract(a * uRibs) - 0.5) * 2.0 - 0.86);
        rib *= step(0.22, r) * step(r, 0.88);
        vec2 cell = vec2(fract(r * 11.0), fract(a * uRibs + 0.5));
        float pore = 1.0 - smoothstep(0.18, 0.26, length(cell - 0.5));
        pore *= step(0.25, r) * step(r, 0.86);
        float centre = smoothstep(0.12, 0.16, r) * (1.0 - smoothstep(0.19, 0.23, r));

        float pattern = max(max(rim, rib * 0.7), max(pore * 0.8, centre));
        vec3 col = mix(uColor, vec3(1.0), pattern * 0.55);
        col = mix(col, uFadeColor, uFade);
        float alpha = (0.1 + pattern * 0.6) * (1.0 - uFade * 0.7);
        gl_FragColor = vec4(col, alpha);
      }`,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new Mesh(new CircleGeometry(1, 64), material);
  mesh.scale.x = options.elongation ?? 1;
  return mesh;
}
