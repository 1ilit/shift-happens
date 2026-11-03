import type { FormId } from '../data/tuning';

/** Graybox palette. Biome palettes will replace this once art direction lands. */
export const PALETTE = {
  background: 0x0b1820,
  fog: 0x0b1820,
  solid: 0x27404c,
  brittle: 0xc9a96e,
  fluid: 0x2bb3c0,
  goal: 0xff7ab6,
  eye: 0x101418,
  forms: {
    amoeba: 0x7fe0a8,
    flagellate: 0x6cc6ff,
    diatom: 0xf2c14e,
  } satisfies Record<FormId, number>,
} as const;
