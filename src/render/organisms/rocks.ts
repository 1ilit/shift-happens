import {
  BufferAttribute,
  Color,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/** Cheap smooth 3D value noise from summed sines; plenty for lumpy rock shapes. */
function lumpy(v: Vector3, seed: number): number {
  return (
    Math.sin(v.x * 2.1 + seed) * Math.cos(v.y * 1.7 - seed) * 0.5 +
    Math.sin(v.z * 3.3 + v.x * 1.1 + seed * 2.0) * 0.25 +
    Math.sin(v.y * 5.7 + v.z * 2.3 + seed * 3.0) * 0.12
  );
}

/**
 * A soft, pebbly rock: an icosphere pushed in and out by noise, with vertex colours
 * that brighten toward the top so it reads as lit from above.
 */
export function createRock(
  radius: number,
  color: number,
  highlight: number,
  seed: number,
): Mesh<BufferGeometry, MeshStandardMaterial> {
  // Weld the icosphere's per-face vertices so normals come out smooth, not faceted.
  const sphere = new IcosahedronGeometry(1, 4);
  sphere.deleteAttribute('normal');
  sphere.deleteAttribute('uv');
  const geometry = mergeVertices(sphere);
  sphere.dispose();
  const pos = geometry.getAttribute('position');
  const v = new Vector3();
  const colors = new Float32Array(pos.count * 3);
  const base = new Color(color);
  const top = new Color(highlight);
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.multiplyScalar(1 + lumpy(v, seed) * 0.34);
    pos.setXYZ(i, v.x, v.y, v.z);
    c.copy(base).lerp(top, Math.max(0, v.y) * 0.8);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const mesh = new Mesh(geometry, material);
  mesh.scale.setScalar(radius);
  return mesh;
}
