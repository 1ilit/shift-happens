import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  ShaderMaterial,
} from 'three';

export interface MoteField {
  points: Points<BufferGeometry, ShaderMaterial>;
  update(time: number): void;
  dispose(): void;
}

/**
 * Glowing specks drifting upward like particles in a vent plume. All motion happens on
 * the GPU, so hundreds of motes cost almost nothing.
 */
export function createMotes(
  count: number,
  bounds: { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number },
  colors: readonly number[],
): MoteField {
  const positions = new Float32Array(count * 3);
  const tints = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  const color = new Color();
  for (let i = 0; i < count; i++) {
    positions[i * 3] = bounds.minX + Math.random() * (bounds.maxX - bounds.minX);
    positions[i * 3 + 1] = bounds.minY + Math.random() * (bounds.maxY - bounds.minY);
    positions[i * 3 + 2] = bounds.minZ + Math.random() * (bounds.maxZ - bounds.minZ);
    color.set(colors[i % colors.length] ?? 0xffffff);
    tints.set([color.r, color.g, color.b], i * 3);
    seeds[i] = Math.random();
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('tint', new BufferAttribute(tints, 3));
  geometry.setAttribute('seed', new BufferAttribute(seeds, 1));

  const material = new ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMinY: { value: bounds.minY },
      uHeight: { value: bounds.maxY - bounds.minY },
    },
    vertexShader: /* glsl */ `
      attribute vec3 tint;
      attribute float seed;
      uniform float uTime;
      uniform float uMinY;
      uniform float uHeight;
      varying vec3 vTint;
      varying float vTwinkle;
      void main() {
        vec3 p = position;
        p.y = uMinY + mod(p.y - uMinY + uTime * (0.25 + seed * 0.5), uHeight);
        p.x += sin(uTime * 0.6 + seed * 30.0) * 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.5 + seed * 5.0) * (24.0 / -mv.z);
        vTint = tint;
        vTwinkle = 0.55 + 0.45 * sin(uTime * 2.0 + seed * 50.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vTint;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float glow = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vTint * glow * vTwinkle, glow * vTwinkle);
      }`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });

  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return {
    points,
    update(time) {
      material.uniforms.uTime!.value = time;
    },
    dispose() {
      points.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
