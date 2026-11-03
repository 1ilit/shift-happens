import { Color, MeshPhysicalMaterial } from 'three';

export interface MembraneOptions {
  color: number;
  /** Colour of the fresnel rim glow. */
  rim?: number;
  opacity?: number;
  rimPower?: number;
}

/**
 * A soft, translucent cell membrane: glossy physical material plus a fresnel rim
 * glow, so you can see organelles inside and the silhouette always reads.
 * Works with morph targets because it extends a built-in material.
 */
export function createMembraneMaterial(options: MembraneOptions): MeshPhysicalMaterial {
  const rimColor = new Color(options.rim ?? 0xffffff);
  const rimPower = options.rimPower ?? 2.2;

  const material = new MeshPhysicalMaterial({
    color: options.color,
    transparent: true,
    opacity: options.opacity ?? 0.68,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.25,
    // No sheen: it produces NaN pixels on morphing blobs, which bloom smears into black boxes.
    depthWrite: false,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimColor = { value: rimColor };
    shader.uniforms.rimPower = { value: rimPower };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 rimColor;\nuniform float rimPower;\nvoid main() {')
      .replace(
        '#include <opaque_fragment>',
        `float rim = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), rimPower);
        outgoingLight += rimColor * rim * 0.9;
        diffuseColor.a = mix(diffuseColor.a, 1.0, rim * 0.85);
        #include <opaque_fragment>`,
      );
  };
  // Distinct program cache key so the patched shader isn't shared with plain materials.
  material.customProgramCacheKey = () => `membrane-${rimPower}`;
  return material;
}
