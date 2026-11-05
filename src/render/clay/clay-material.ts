import {
  CanvasTexture,
  MeshStandardMaterial,
  RepeatWrapping,
  type MeshStandardMaterialParameters,
} from 'three';

let smudgeTexture: CanvasTexture | null = null;

/**
 * A shared bump texture of soft blotches and fine speckle: the thumb-pressed,
 * slightly lumpy surface of plasticine. Generated once, reused by every clay material.
 */
function getSmudgeTexture(): CanvasTexture {
  if (smudgeTexture) return smudgeTexture;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  // Fixed pseudo-random sequence so the surface never flickers between loads.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 260; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 22;
    const light = rand() > 0.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, light ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const image = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const n = (rand() - 0.5) * 18;
    image.data[i] = (image.data[i] ?? 128) + n;
    image.data[i + 1] = (image.data[i + 1] ?? 128) + n;
    image.data[i + 2] = (image.data[i + 2] ?? 128) + n;
  }
  ctx.putImageData(image, 0, 0);

  smudgeTexture = new CanvasTexture(canvas);
  smudgeTexture.wrapS = RepeatWrapping;
  smudgeTexture.wrapT = RepeatWrapping;
  return smudgeTexture;
}

/** Soft, matte plasticine. */
export function createClayMaterial(
  color: number,
  extra: MeshStandardMaterialParameters = {},
): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    roughness: 0.82,
    metalness: 0,
    bumpMap: getSmudgeTexture(),
    bumpScale: 1.6,
    ...extra,
  });
}
