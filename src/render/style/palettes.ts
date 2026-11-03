/**
 * Per-act palettes. Everything is pastel, but each act owns a distinct mood so acts
 * stand apart. Only Act 1 is defined so far; later acts get added as they're built.
 */
export interface ActPalette {
  /** Backdrop gradient, top and bottom. */
  skyTop: number;
  skyBottom: number;
  /** Warm light source of the act (the vent's glow in Act 1). */
  glow: number;
  /** Terrain the player stands on: darker than characters so they read clearly. */
  rock: number;
  rockLight: number;
  /** Background organisms and particles. */
  flora: readonly number[];
  /** Ink for eyes and outlines. */
  ink: number;
}

export const ACT_PALETTES = {
  vent: {
    skyTop: 0x1f1834,
    skyBottom: 0x4b3157,
    glow: 0xffb49e,
    rock: 0x4f3b63,
    rockLight: 0x7b5e8c,
    flora: [0xc9b8ff, 0xa8f0d8, 0xffc2dd, 0xffe6a8, 0xa9d8ff],
    ink: 0x2b2140,
  },
} as const satisfies Record<string, ActPalette>;

/** Pastel body colours for the player's forms and the cast. */
export const CHARACTER_COLORS = {
  amoeba: 0x9ff0cf,
  flagellate: 0xa8d8ff,
  diatom: 0xffe08a,
  mito: 0xffb38f,
  rna: 0xff9ec7,
  cristae: 0xe9806a,
  granule: 0xc9b8ff,
} as const;
