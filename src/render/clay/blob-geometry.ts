import { BufferAttribute, SphereGeometry, type BufferGeometry } from 'three';

/**
 * A unit sphere (diameter 1) with two morph targets built from the same vertices:
 * a rounded cube and a spindle. Sharing topology is what lets the shapes blend smoothly.
 */
export function createMorphingBlob(): BufferGeometry {
  const sphere = new SphereGeometry(0.5, 48, 32);
  const base = sphere.getAttribute('position');
  const count = base.count;
  const cube = new Float32Array(count * 3);
  const spindle = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const dx = base.getX(i) * 2;
    const dy = base.getY(i) * 2;
    const dz = base.getZ(i) * 2;

    // Superellipsoid with exponent 6: a cube with soft edges.
    const n = 6;
    const r = Math.pow(Math.abs(dx) ** n + Math.abs(dy) ** n + Math.abs(dz) ** n, 1 / n);
    cube.set([(dx / r) * 0.5, (dy / r) * 0.5, (dz / r) * 0.5], i * 3);

    // Spindle: long along x, tapering toward the tips.
    const taper = 0.75 * (1 - 0.45 * Math.abs(dx));
    spindle.set([dx * 0.5, dy * 0.5 * taper, dz * 0.5 * taper], i * 3);
  }

  sphere.morphAttributes.position = [new BufferAttribute(cube, 3), new BufferAttribute(spindle, 3)];
  sphere.morphAttributes.normal = [cube, spindle].map((positions) => {
    const temp = sphere.clone();
    temp.morphAttributes = {};
    temp.setAttribute('position', new BufferAttribute(positions, 3));
    temp.computeVertexNormals();
    const normal = temp.getAttribute('normal') as BufferAttribute;
    temp.dispose();
    return normal;
  });
  return sphere;
}
