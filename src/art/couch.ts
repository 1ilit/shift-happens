/**
 * The sponge couch's shape, shared by the break room scene and its close-up: a domed
 * back, a seat cushion, a front panel and two rolled arms, like a cartoon armchair.
 *
 * Drawn in unit space (u across, -1 to 1; v up, 0 at the floor to about 1 at the top of
 * the back), then mapped to wherever it's going (y up or y down, any size).
 */

export type CouchMap = (u: number, v: number) => readonly [number, number];

export interface CouchPaths {
  back: Path2D;
  front: Path2D;
  cushion: Path2D;
  arms: readonly [Path2D, Path2D];
  feet: readonly [Path2D, Path2D];
}

type Step = ['M' | 'L', number, number] | ['C', number, number, number, number, number, number];

function build(map: CouchMap, steps: readonly Step[]): Path2D {
  const p = new Path2D();
  for (const s of steps) {
    if (s[0] === 'C') {
      const [a, b] = map(s[1], s[2]);
      const [c, d] = map(s[3], s[4]);
      const [e, f] = map(s[5], s[6]);
      p.bezierCurveTo(a, b, c, d, e, f);
    } else {
      const [x, y] = map(s[1], s[2]);
      if (s[0] === 'M') p.moveTo(x, y);
      else p.lineTo(x, y);
    }
  }
  p.closePath();
  return p;
}

function arm(side: -1 | 1): Step[] {
  const u = (x: number): number => x * side;
  return [
    ['M', u(-0.9), 0],
    ['L', u(-0.9), 0.5],
    ['C', u(-1.0), 0.52, u(-1.05), 0.74, u(-0.86), 0.77],
    ['C', u(-0.74), 0.79, u(-0.63), 0.72, u(-0.66), 0.6],
    ['L', u(-0.68), 0],
  ];
}

function box(u0: number, v0: number, u1: number, v1: number): Step[] {
  return [
    ['M', u0, v0],
    ['L', u1, v0],
    ['L', u1, v1],
    ['L', u0, v1],
  ];
}

function foot(u: number): Step[] {
  return [
    ['M', u - 0.06, 0.02],
    ['L', u + 0.06, 0.02],
    ['L', u + 0.04, -0.05],
    ['L', u - 0.04, -0.05],
  ];
}

export function couchPaths(map: CouchMap): CouchPaths {
  return {
    back: build(map, [
      ['M', -0.72, 0.3],
      ['L', -0.72, 0.78],
      ['C', -0.76, 0.97, -0.5, 1.03, 0, 1.03],
      ['C', 0.5, 1.03, 0.76, 0.97, 0.72, 0.78],
      ['L', 0.72, 0.3],
    ]),
    front: build(map, box(-0.68, 0, 0.68, 0.22)),
    cushion: build(map, box(-0.68, 0.22, 0.68, 0.4)),
    arms: [build(map, arm(-1)), build(map, arm(1))],
    feet: [build(map, foot(-0.8)), build(map, foot(0.8))],
  };
}

/** Where her pores are (u, v, size): across the back and down both arms. */
export const COUCH_PORES: readonly (readonly [number, number, number])[] = [
  [-0.55, 0.9, 0.9],
  [-0.62, 0.55, 1.1],
  [-0.45, 0.42, 0.8],
  [0.5, 0.92, 0.8],
  [0.6, 0.5, 1],
  [0.42, 0.44, 0.9],
  [-0.2, 0.97, 0.7],
  [0.18, 0.96, 0.9],
  [-0.84, 0.62, 0.9],
  [-0.79, 0.3, 1.1],
  [-0.8, 0.1, 0.8],
  [0.82, 0.6, 0.8],
  [0.8, 0.28, 1],
  [0.78, 0.08, 0.9],
  [-0.4, 0.1, 0.9],
  [0.1, 0.13, 1],
  [0.45, 0.08, 0.8],
  [-0.25, 0.31, 0.7],
  [0.3, 0.3, 0.8],
];

/** Her face, on the seat back (u, v). */
export const COUCH_FACE = {
  eyes: 0.79,
  eyeGap: 0.4,
  mouth: 0.73,
  blush: [0.31, 0.7],
} as const;
