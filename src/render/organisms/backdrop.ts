import { Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import type { ActPalette } from '../style/palettes';

/**
 * The far background: a gradient sky, a soft glow from the act's light source and slow
 * caustic ripples, like light through water under a microscope.
 */
export function createBackdrop(palette: ActPalette): {
  mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  update(time: number): void;
} {
  const material = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTop: { value: new Color(palette.skyTop) },
      uBottom: { value: new Color(palette.skyBottom) },
      uGlow: { value: new Color(palette.glow) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTop;
      uniform vec3 uBottom;
      uniform vec3 uGlow;
      varying vec2 vUv;
      float caustic(vec2 p) {
        float c = 0.0;
        for (int i = 0; i < 3; i++) {
          float fi = float(i);
          p += vec2(sin(p.y * 1.7 + uTime * 0.3 + fi), cos(p.x * 1.3 - uTime * 0.25 + fi * 2.0));
          c += 1.0 / (1.0 + 18.0 * abs(sin(p.x + p.y)));
        }
        return c / 3.0;
      }
      void main() {
        vec3 col = mix(uBottom, uTop, smoothstep(0.0, 1.0, vUv.y));
        float glow = exp(-6.0 * length((vUv - vec2(0.62, -0.05)) * vec2(1.4, 1.0)));
        col += uGlow * glow * 0.55;
        col += vec3(caustic(vUv * vec2(9.0, 6.0))) * 0.05 * (0.4 + vUv.y);
        gl_FragColor = vec4(col, 1.0);
      }`,
    depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(1, 1), material);
  mesh.renderOrder = -10;
  return {
    mesh,
    update(time) {
      material.uniforms.uTime!.value = time;
    },
  };
}
