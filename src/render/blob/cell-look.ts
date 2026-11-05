import {
  antenna,
  beadEye,
  blush,
  clipboard,
  cyclopsEye,
  glasses,
  glint,
  tie,
  type Drawing,
} from './blob-decals';

/**
 * What a cell character looks like: body size and colour, its hem, its eyes and any
 * flat pieces it wears. The player and every other cell are built from one of these.
 */
export interface CellLook {
  /** Crayon colours for the body: lit and shaded. */
  light: number;
  shade: number;
  /** Body half-width and height, in model units. */
  width: number;
  height: number;
  /** How deep the round flaps along the hem are (0 = a smooth round bottom). */
  flaps: number;
  eyes: EyeLook;
  /** Pink cheeks, or none. */
  blush: string | null;
  /** The springy antenna's ring colour, or no antenna. */
  antenna: string | null;
  /** Flat pieces drawn on the front (glasses, a tie, a clipboard...). */
  extras: readonly Extra[];
}

export interface EyeLook {
  /** Each eye's drawing, centred on its spot. */
  drawing: Drawing;
  /** Square size of the eye's drawing, in model units. */
  size: number;
  /** Eye centres relative to the face's centre (one for the player, two for most). */
  spots: readonly (readonly [number, number])[];
  /** Height of the eyes, as a fraction of the body's height. */
  y: number;
  glint: { radius: number; at: readonly [number, number] };
  /** How far the eyes can roll toward what they look at. */
  travel: readonly [number, number];
}

export interface Extra {
  drawing: Drawing;
  /** Square size of the drawing, in model units. */
  size: number;
  /** Position relative to the body: x from the centre, y as a fraction of its height. */
  at: readonly [number, number];
  rotation?: number;
}

/** The player: a pale-blue gumdrop with one big eye, from the user's pencil drawing. */
export const PLAYER_LOOK: CellLook = {
  light: 0xa9cbe8,
  shade: 0x7299c8,
  width: 0.45,
  height: 0.46,
  flaps: 1,
  eyes: {
    drawing: cyclopsEye('#2f69b3', '#1c1b22'),
    size: 0.4,
    spots: [[0, 0]],
    y: 0.95,
    glint: { radius: 0.032, at: [0.06, 0.06] },
    travel: [0.09, 0.06],
  },
  blush: '#ee9fb0',
  antenna: '#2f69b3',
  extras: [],
};

/**
 * HR: a tall, prim, rosy cell with two bead eyes behind round glasses, a small tie,
 * and a clipboard always at the ready.
 */
export const HR_LOOK: CellLook = {
  light: 0xf0c3d2,
  shade: 0xc58aa6,
  width: 0.39,
  height: 0.56,
  flaps: 0.35,
  eyes: {
    drawing: beadEye('#1c1b22', 0.045),
    size: 0.12,
    spots: [
      [-0.1, 0],
      [0.1, 0],
    ],
    y: 1.02,
    glint: { radius: 0.014, at: [0.016, 0.018] },
    travel: [0.025, 0.018],
  },
  blush: '#e37f9b',
  antenna: null,
  extras: [
    { drawing: glasses(0.1, 0.07), size: 0.42, at: [0, 1.02] },
    { drawing: tie('#c0404a'), size: 0.5, at: [0, 0.6] },
    { drawing: clipboard(), size: 0.36, at: [0.36, 0.42], rotation: -0.25 },
  ],
};

/** The eye glint drawing for a look. */
export function glintDrawing(look: CellLook): Drawing {
  return glint(look.eyes.glint.radius);
}

/** CSS colour for a body colour number. */
export function css(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/** The antenna drawing for a look, if it has one. */
export function antennaDrawing(look: CellLook): Drawing | null {
  return look.antenna ? antenna(css(look.light), look.antenna) : null;
}

/** The blush drawing for a look, if it has one. */
export function blushDrawing(look: CellLook): Drawing | null {
  return look.blush ? blush(look.blush) : null;
}
