import { BackSide, Color, ShaderMaterial } from 'three';
import { STROKE } from '../../art/pencil';

/**
 * Shaders that colour a 3D character the way the background is drawn: crayon strokes
 * in the character's own space, and a rough graphite outline.
 */

/** Paper showing through the gaps between strokes. */
const PAPER = 0xf1f0ea;

/** Shared GLSL: a cheap hash for grain and stroke variation. */
const HASH = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
`;

/**
 * The background's crayon treatment, so the blob looks drawn by the same hand: flat-ish
 * colour with gentle light, strokes the size of the background's, colour thinning
 * toward the edge and paper flecks in the gaps.
 * Strokes live in the body's own space, so they travel with it instead of sliding over it.
 */
export function pencilMaterial(light: number, shade: number, seed: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uLight: { value: new Color(light) },
      uShade: { value: new Color(shade) },
      uPaper: { value: new Color(PAPER) },
      uSeed: { value: seed },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec2 vBody;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        // Body-space position in background-painting pixels (the blob is ~135 px per unit).
        vBody = position.xy * 135.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLight;
      uniform vec3 uShade;
      uniform vec3 uPaper;
      uniform float uSeed;
      varying vec3 vNormal;
      varying vec2 vBody;
      ${HASH}

      // One layer of crayon strokes, like crayonLayer() in art/pencil.ts.
      // Returns (pressure, tone, grain).
      vec3 crayon(vec2 p, float seed) {
        float angle = -1.2 + (hash(vec2(uSeed, 1.0)) - 0.5) * 1.1;
        vec2 dir = vec2(cos(angle), sin(angle));
        p += uSeed * 97.0;
        float along = dot(p, dir);
        float across = dot(p, vec2(-dir.y, dir.x));
        float bandPos = (across + sin(along * 0.012 + seed) * 2.5) / ${STROKE.band.toFixed(1)};
        float band = floor(bandPos);
        float f = bandPos - band;
        float len = ${STROKE.segMin.toFixed(1)} + hash(vec2(band, 3.0 + seed)) * ${STROKE.segRange.toFixed(1)};
        float segPos = (along + hash(vec2(band, 1.0 + seed)) * len) / len;
        float seg = floor(segPos);
        float t = segPos - seg;
        float edge = 1.0 - pow(abs(2.0 * f - 1.0), 2.5);
        float ends = min(1.0, t / 0.08) * min(1.0, (1.0 - t) / 0.12);
        float strength = 0.88 + hash(vec2(band, seg + 7.0)) * 0.16;
        float grain = vnoise(vec2(along / 8.0, across / 1.6)) * 0.6
                    + hash(floor(vec2(along / 1.5, across / 1.2)) + 5.0) * 0.4;
        float tone = (hash(vec2(band, seg + 13.0)) - 0.5) * 0.22;
        return vec3(strength * (0.4 + 0.6 * edge) * (0.65 + 0.35 * ends), tone, grain);
      }

      void main() {
        vec3 n = normalize(vNormal);
        // Gentle, flat-ish light like the background's objects: lit top-left.
        float lit = smoothstep(-0.1, 0.55, dot(n, normalize(vec3(-0.45, 0.7, 0.55))));
        vec3 col = mix(uShade, uLight, 0.5 + 0.5 * lit);
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        // Two overlapping layers of strokes, like going over an area twice.
        vec3 l1 = crayon(vBody, uSeed);
        vec3 l2 = crayon(vBody + vec2(37.0, ${(STROKE.band / 2).toFixed(1)}), uSeed + 101.0);
        // Colour thins out near the silhouette, like inside a background object's outline.
        float nearEdge = 1.0 - smoothstep(0.15, 0.35, abs(n.z));
        float base = (0.74 + (1.0 - lum) * 0.18) * (1.0 - nearEdge * 0.18);
        float c1 = base * l1.x - l1.z;
        float c2 = base * l2.x - l2.z;
        vec3 best = c1 >= c2 ? l1 : l2;
        float cover = max(c1, c2);
        if (cover > 0.0) {
          col *= 0.74 + min(1.0, cover * 2.5) * 0.38 + best.y - (0.5 - best.z) * 0.14;
        } else {
          col = mix(col, uPaper, min(1.0, -cover * 4.0) * ${STROKE.paperMix.toFixed(2)});
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * A rough graphite outline: back faces pushed out along their normals by a width that
 * varies along the edge, with flecks where the pencil skipped over the paper.
 */
export function sketchOutline(color: number, width: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      uColor: { value: new Color(color) },
      uWidth: { value: width },
    },
    vertexShader: /* glsl */ `
      uniform float uWidth;
      ${HASH}
      void main() {
        float wobble = hash(floor(position.xy * 9.0)) * 0.5 + 0.75;
        vec3 p = position + normal * uWidth * wobble;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      ${HASH}
      void main() {
        float tooth = hash(floor(gl_FragCoord.xy / 1.5));
        if (tooth < 0.1) discard;
        gl_FragColor = vec4(uColor * (0.85 + tooth * 0.25), 1.0);
        #include <colorspace_fragment>
      }`,
    side: BackSide,
  });
}
