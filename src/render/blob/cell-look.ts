import {
  antenna,
  badge,
  beadEye,
  circle,
  ellipse,
  blinkingEye,
  blush,
  clipboard,
  cristae,
  closedEye,
  cyclopsEye,
  folds,
  glasses,
  glint,
  mop,
  whip,
  grana,
  headset,
  paperHat,
  sail,
  sunglasses,
  cirri,
  plaster,
  smile,
  snout,
  tie,
  type Drawing,
} from './blob-decals';
import { DRAWN, type Drawn } from './drawn-cast';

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
  /**
   * A pencil drawing of the whole character (see drawn-cast). If it has one, that's what
   * stands in the scene and in its portrait, and the fields above are only a fallback.
   */
  drawn?: Drawn;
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
  drawn: DRAWN.hr,
};

/**
 * Gary, the tardigrade: a plump, tan, low-slung water bear with stubby legs (his hem
 * flaps), tiny close-set eyes and a round little snout. Deeply unbothered.
 */
export const GARY_LOOK: CellLook = {
  light: 0xe6cfa4,
  shade: 0xb5966c,
  width: 0.5,
  height: 0.34,
  flaps: 1.6,
  eyes: {
    drawing: beadEye('#1c1b22', 0.03),
    size: 0.08,
    spots: [
      [-0.07, 0],
      [0.07, 0],
    ],
    y: 1.05,
    glint: { radius: 0.01, at: [0.01, 0.012] },
    travel: [0.02, 0.012],
  },
  blush: '#e8a29a',
  antenna: null,
  extras: [
    { drawing: snout('#e79aa5'), size: 0.14, at: [0, 0.8] },
    { drawing: folds(0.32, 2, 0.09), size: 0.72, at: [0, 0.52] },
  ],
  drawn: DRAWN.gary,
};

/**
 * Gary dried up into a "tun": what tardigrades do to wait out bad times. Small, shrivelled,
 * brown and fast asleep.
 */
export const GARY_DRY_LOOK: CellLook = {
  light: 0xa88a64,
  shade: 0x6f5a42,
  width: 0.36,
  height: 0.24,
  flaps: 0.4,
  eyes: {
    drawing: closedEye(0.025),
    size: 0.08,
    spots: [
      [-0.06, 0],
      [0.06, 0],
    ],
    y: 1.05,
    glint: { radius: 0.001, at: [0, 0] },
    travel: [0, 0],
  },
  blush: null,
  antenna: null,
  extras: [{ drawing: folds(0.24, 3, 0.06), size: 0.56, at: [0, 0.75] }],
  drawn: DRAWN.garyDry,
};

/** The player caught mid-blink: his ID photo. */
export const PLAYER_BLINK_LOOK: CellLook = {
  ...PLAYER_LOOK,
  eyes: {
    ...PLAYER_LOOK.eyes,
    drawing: blinkingEye(0.12),
    glint: { radius: 0.001, at: [0, 0] },
  },
};

/** Pair of bead eyes, `spacing` apart. */
function beads(radius: number, spacing: number, y = 0.98): CellLook['eyes'] {
  return {
    drawing: beadEye('#1c1b22', radius),
    size: radius * 2.6,
    spots: [
      [-spacing, 0],
      [spacing, 0],
    ],
    y,
    glint: { radius: radius * 0.32, at: [radius * 0.35, radius * 0.4] },
    travel: [radius * 0.7, radius * 0.45],
  };
}

/**
 * The Recruiter, from Talent Acquisition: a giant, glossy, lilac-blue amoeba with a huge
 * eager smile and a name badge. It "acquires" new hires by swallowing them whole.
 */
export const RECRUITER_LOOK: CellLook = {
  light: 0xb7c4f0,
  shade: 0x7d8ad0,
  width: 0.95,
  height: 0.62,
  flaps: 1.8,
  eyes: beads(0.06, 0.2, 1.08),
  blush: '#e8a0c0',
  antenna: null,
  extras: [
    { drawing: smile(0.2), size: 0.5, at: [0, 0.76] },
    { drawing: badge(), size: 0.32, at: [0.42, 0.42] },
  ],
  drawn: DRAWN.recruiter,
};

/** The Recruiter once it has hiccupped Mito out: the same, minus one hire. */
export const RECRUITER_EMPTY_LOOK: CellLook = { ...RECRUITER_LOOK, drawn: DRAWN.recruiterEmpty };

/**
 * Mito: a small, grumpy orange bean with wavy folds inside. The powerhouse of the cell,
 * and very much not interested in being anyone's anything.
 */
export const MITO_LOOK: CellLook = {
  light: 0xffb27a,
  shade: 0xe07a48,
  width: 0.3,
  height: 0.24,
  flaps: 0,
  eyes: beads(0.028, 0.06, 1.05),
  blush: null,
  antenna: null,
  extras: [{ drawing: cristae(0.17, '#c85a30'), size: 0.42, at: [0, 0.55] }],
  drawn: DRAWN.mito,
};

/** Pam, from the next rock over: a round, mint-green gossip with big curious eyes. */
export const PAM_LOOK: CellLook = {
  light: 0xb8e6c4,
  shade: 0x7fbf94,
  width: 0.4,
  height: 0.42,
  flaps: 0.8,
  eyes: beads(0.05, 0.1),
  blush: '#f0a0a8',
  antenna: null,
  extras: [],
  drawn: DRAWN.pam,
};

/** Dennis: a grey, droopy cell who has been on shift since the Cambrian. */
export const DENNIS_LOOK: CellLook = {
  light: 0xc9c2bc,
  shade: 0x958c86,
  width: 0.42,
  height: 0.36,
  flaps: 0.5,
  eyes: beads(0.035, 0.09, 0.95),
  blush: null,
  antenna: null,
  extras: [],
  drawn: DRAWN.dennis,
};

/**
 * The office printer: a beige cell that has been trying to divide into two for three
 * days, straining, stuck at the waist. Drawn as two halves pressed together.
 */
export const PRINTER_LOOK: CellLook = {
  light: 0xe0d4be,
  shade: 0xa99a80,
  width: 0.28,
  height: 0.38,
  flaps: 0.3,
  eyes: beads(0.032, 0.06),
  blush: '#e8a0a0',
  antenna: null,
  extras: [],
  drawn: DRAWN.printer,
};

/**
 * Steve: acquired by the Recruiter, then spat back out. Pale, a little crumpled, with a
 * plaster on. He has been on his break for a week.
 */
export const STEVE_LOOK: CellLook = {
  light: 0xc9d4b6,
  shade: 0x95a383,
  width: 0.4,
  height: 0.4,
  flaps: 0.7,
  eyes: beads(0.04, 0.11, 0.96),
  blush: null,
  antenna: null,
  extras: [{ drawing: plaster(), size: 0.24, at: [0.2, 1.25], rotation: 0.5 }],
  drawn: DRAWN.steve,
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

/**
 * Lyso, the night janitor: a lysosome. In a cell, lysosomes break down waste; here, it
 * mops. Lilac, round, unbothered, holding a mop it does not strictly need.
 */
export const LYSO_LOOK: CellLook = {
  light: 0xdcb0dc,
  shade: 0xa878ac,
  width: 0.4,
  height: 0.4,
  flaps: 0.6,
  eyes: beads(0.04, 0.09, 0.98),
  blush: '#f0a0b8',
  antenna: null,
  extras: [{ drawing: mop(), size: 0.5, at: [0.36, 0.6], rotation: -0.25 }],
  drawn: DRAWN.lyso,
};

/**
 * Lumi, night security: a dinoflagellate, so she glows in the dark. She is her own
 * flashlight. Pale teal, with a badge and a little lantern antenna.
 */
export const LUMI_LOOK: CellLook = {
  light: 0xb6f0e4,
  shade: 0x6ec4bc,
  width: 0.36,
  height: 0.44,
  flaps: 0.9,
  eyes: beads(0.04, 0.09, 1),
  blush: '#f0b0a0',
  antenna: '#f6e27a',
  extras: [{ drawing: badge(), size: 0.24, at: [0.18, 0.5] }],
  drawn: DRAWN.lumi,
};

/** Gary, on his break: sunglasses on. */
export const GARY_SUN_LOOK: CellLook = {
  ...GARY_LOOK,
  extras: [...GARY_LOOK.extras, { drawing: sunglasses(0.075, 0.05), size: 0.3, at: [0, 1.06] }],
  drawn: DRAWN.garyShades,
};

/** Gary, on his break, with a sun hat (it's the visitor log, folded). */
export const GARY_HAT_LOOK: CellLook = {
  ...GARY_SUN_LOOK,
  extras: [...GARY_SUN_LOOK.extras, { drawing: paperHat(), size: 0.36, at: [0.02, 1.62] }],
  drawn: DRAWN.garyHat,
};

/**
 * Barb, reception: a barnacle. Glued head-first to her desk since she was a larva, she
 * eats by kicking food into her mouth with her legs. A pale ridged cone with feathery
 * legs waving out of the top, and reading glasses.
 */
export const BARB_LOOK: CellLook = {
  light: 0xf0e6d4,
  shade: 0xb8a68e,
  width: 0.4,
  height: 0.44,
  flaps: 0.4,
  eyes: beads(0.04, 0.1, 0.92),
  blush: '#f0a8a0',
  antenna: null,
  extras: [
    { drawing: cirri(), size: 0.42, at: [0, 1.5] },
    { drawing: glasses(0.1, 0.055), size: 0.36, at: [0, 0.92] },
    { drawing: folds(0.3, 3, 0.07), size: 0.66, at: [0, 0.45] },
  ],
  drawn: DRAWN.barb,
};

/**
 * The leaf shuttle: a by-the-wind sailor (Velella), a deep-blue float with a stiff clear
 * sail on top. Goes wherever the wind goes. Today, to the leaf.
 */
export const VELELLA_LOOK: CellLook = {
  light: 0x6aa6e8,
  shade: 0x3a6ab8,
  width: 0.62,
  height: 0.26,
  flaps: 1.4,
  eyes: beads(0.045, 0.13, 1.05),
  blush: '#b8c8f8',
  antenna: null,
  extras: [{ drawing: sail(), size: 1.5, at: [0.02, 2.9] }],
  drawn: DRAWN.velella,
};

/**
 * A guard cell: one of the pair of kidney-shaped cells either side of a stoma, which
 * swell to open it and slump to shut it. Here, they're security. Leafy green, a little
 * stern, badges on.
 */
export const GUARD_LOOK: CellLook = {
  light: 0x9fd27a,
  shade: 0x5f9a46,
  width: 0.34,
  height: 0.62,
  flaps: 0.5,
  eyes: beads(0.04, 0.08, 1.02),
  blush: '#e8a0a0',
  antenna: null,
  extras: [{ drawing: badge(), size: 0.28, at: [0.14, 0.6] }],
  drawn: DRAWN.guard,
};

/** The night pair at the stoma: the same job, slumped (limp guard cells shut the door). */
export const GUARD_NIGHT_LOOK: CellLook = {
  ...GUARD_LOOK,
  light: 0x8fb89a,
  shade: 0x55806a,
  height: 0.5,
  drawn: DRAWN.guardNight,
};

/**
 * Chlo, team lead of Green Energy: a chloroplast. In a cell, chloroplasts turn sunlight
 * into sugar; one was once swallowed whole and stayed (like Mito). Lens-shaped, deep
 * green, stacks of grana showing, headset on. Very busy. Very sunny.
 */
export const CHLO_LOOK: CellLook = {
  light: 0x7cc45a,
  shade: 0x3f8a34,
  width: 0.46,
  height: 0.3,
  flaps: 0.6,
  eyes: beads(0.045, 0.1, 1.05),
  blush: '#f0b0a0',
  antenna: null,
  extras: [
    { drawing: grana(), size: 0.4, at: [0, 0.45] },
    { drawing: headset(), size: 0.5, at: [0, 1.25] },
  ],
  drawn: DRAWN.chlo,
};

/** A Green Energy team member: a smaller chloroplast, no headset. */
export const CHLORO_LOOK: CellLook = {
  ...CHLO_LOOK,
  width: 0.34,
  height: 0.24,
  extras: [{ drawing: grana(), size: 0.32, at: [0, 0.45] }],
  drawn: DRAWN.chloro,
};

/**
 * Euglena: green like a plant (it photosynthesises), but it swims and eats like an animal,
 * so nobody can decide which department it belongs in. Slender, green, a red eyespot,
 * and a long flagellum.
 */
export const EUGLENA_LOOK: CellLook = {
  light: 0x9fdc7a,
  shade: 0x5f9a4a,
  width: 0.28,
  height: 0.56,
  flaps: 0.4,
  eyes: beads(0.04, 0.08, 0.98),
  blush: '#f0a0a0',
  antenna: null,
  extras: [
    { drawing: (pen) => pen.solid(circle(0, 0, 0.03), '#e04a3a'), size: 0.1, at: [0.02, 1.32] },
    { drawing: whip('#5f9a4a'), size: 0.7, at: [0.3, 0.3] },
  ],
  drawn: DRAWN.euglena,
};

/**
 * Mac, Head of Security: a macrophage. Huge, pale lilac, lumpy, built like a bouncer,
 * sunglasses on indoors. He doesn't fire people. He engulfs them.
 */
export const MAC_LOOK: CellLook = {
  light: 0xd8c8ec,
  shade: 0x9a86c0,
  width: 0.72,
  height: 0.6,
  flaps: 1.5,
  eyes: beads(0.05, 0.14, 1.04),
  blush: null,
  antenna: null,
  extras: [
    { drawing: sunglasses(0.14, 0.075), size: 0.5, at: [0, 1.04] },
    { drawing: headset(), size: 0.7, at: [0, 1.3] },
    { drawing: badge(), size: 0.3, at: [0.4, 0.5] },
  ],
  drawn: DRAWN.mac,
};

/**
 * Ruby, courier: a fish's red blood cell. A plump red oval with a nucleus in the middle
 * (fish keep theirs), a courier bag across her front. Four hundred laps a day.
 */
export const RUBY_LOOK: CellLook = {
  light: 0xf0707a,
  shade: 0xc0404e,
  width: 0.5,
  height: 0.26,
  flaps: 0.2,
  eyes: beads(0.04, 0.11, 1.05),
  blush: '#ffb0b8',
  antenna: null,
  extras: [
    {
      drawing: (pen) => pen.solid(ellipse(0, 0, 0.16, 0.05), '#f8a0a8', false),
      size: 0.4,
      at: [0, 0.5],
    },
  ],
  drawn: DRAWN.ruby,
};

/** A platelet: a tiny pale chip of a cell. Facilities, but for leaks. Day crew. Sleepy. */
export const PLATELET_LOOK: CellLook = {
  light: 0xf6e0b0,
  shade: 0xd0b07a,
  width: 0.22,
  height: 0.17,
  flaps: 0.9,
  eyes: beads(0.026, 0.055, 1.05),
  blush: '#f0a080',
  antenna: null,
  extras: [],
  drawn: DRAWN.platelet,
};

/**
 * The consultant in the line-up: a bacterium in a tie, with a hand-written badge that
 * says SELF. Rod-shaped, a bit too keen.
 */
export const BACTERIUM_LOOK: CellLook = {
  light: 0xd8e08a,
  shade: 0xa0a850,
  width: 0.26,
  height: 0.5,
  flaps: 0.3,
  eyes: beads(0.035, 0.08, 1.02),
  blush: null,
  antenna: null,
  extras: [
    { drawing: tie('#4a6ac0'), size: 0.4, at: [0, 0.62] },
    { drawing: badge(), size: 0.22, at: [0.14, 0.42] },
  ],
  drawn: DRAWN.bacterium,
};

/**
 * The night intruder: a virus, here to "help you scale". Purple, shady, sunglasses, a
 * tie, a clipboard. It works remote (from inside your cells).
 */
export const VIRUS_LOOK: CellLook = {
  light: 0xc49ae0,
  shade: 0x8a5ab0,
  width: 0.3,
  height: 0.34,
  flaps: 1.2,
  eyes: beads(0.03, 0.07),
  blush: null,
  antenna: '#6a3a90',
  extras: [
    { drawing: sunglasses(0.07, 0.045), size: 0.26, at: [0, 1.0] },
    { drawing: tie('#2a2533'), size: 0.34, at: [0, 0.55] },
  ],
  drawn: DRAWN.virus,
};

/** Sales: a muscle cell. Long, striped, pink, and always tired by mid-afternoon. */
export const SALES_LOOK: CellLook = {
  light: 0xf09a9a,
  shade: 0xc06a72,
  width: 0.6,
  height: 0.32,
  flaps: 0.4,
  eyes: beads(0.04, 0.12, 0.98),
  blush: null,
  antenna: null,
  extras: [
    { drawing: folds(0.4, 4, 0.05), size: 0.8, at: [0, 0.5], rotation: Math.PI / 2 },
    { drawing: tie('#3a3a6a'), size: 0.36, at: [0.25, 0.55] },
  ],
  drawn: DRAWN.sales,
};

/**
 * Tik, Head of Expansion: a lobe-finned fish. Olive green, wide, low, with four stubby
 * fins that are very nearly legs. Wants to go on land. Terrified of land.
 */
export const TIK_LOOK: CellLook = {
  light: 0xb8c47a,
  shade: 0x7a8a48,
  width: 0.62,
  height: 0.32,
  flaps: 1.7,
  eyes: beads(0.05, 0.13, 1.12),
  blush: '#f0b090',
  antenna: null,
  extras: [{ drawing: folds(0.34, 3, 0.06), size: 0.6, at: [0, 0.5] }],
  drawn: DRAWN.tik,
};

/**
 * The CEO, the Founder: a cyanobacterium. Small, blue-green, very, very old. Invented
 * oxygen. Has run the place for three and a half billion years from on top of a
 * stromatolite it built itself, one layer at a time.
 */
export const CEO_LOOK: CellLook = {
  light: 0x7cc8b8,
  shade: 0x3a8a80,
  width: 0.4,
  height: 0.34,
  flaps: 0.6,
  eyes: beads(0.035, 0.09, 1.02),
  blush: null,
  antenna: null,
  extras: [
    { drawing: glasses(0.09, 0.055), size: 0.36, at: [0, 1.02] },
    { drawing: tie('#d0a040'), size: 0.4, at: [0, 0.6] },
  ],
  drawn: DRAWN.founder,
};

/**
 * The sun, at last: a big round gold face, eyes shut, smiling, coming up over the edge of
 * the world on Friday morning. (Lit warm all over; it doesn't need a light.)
 */
export const SUN_LOOK: CellLook = {
  light: 0xffe27a,
  shade: 0xf6b440,
  width: 0.6,
  height: 0.62,
  flaps: 0,
  eyes: {
    drawing: closedEye(0.05),
    size: 0.14,
    spots: [
      [-0.14, 0],
      [0.14, 0],
    ],
    y: 0.95,
    glint: { radius: 0.001, at: [0, 0] },
    travel: [0, 0],
  },
  blush: '#ff9a6a',
  antenna: null,
  extras: [{ drawing: smile(0.16), size: 0.4, at: [0, 0.62] }],
};
