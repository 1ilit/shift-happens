/** The player's shapes. Each one is a different set of verbs for exploring. */
export type FormId = 'amoeba' | 'flagellate' | 'diatom';

export const FORM_ORDER: readonly FormId[] = ['amoeba', 'flagellate', 'diatom'];

export interface FormInfo {
  name: string;
  /** Clay body colour. */
  color: number;
  /** Walking speed in world units per second. */
  speed: number;
  /** One line for the HUD: what this form is for. */
  verb: string;
}

export const FORMS: Readonly<Record<FormId, FormInfo>> = {
  amoeba: { name: 'Amoeba', color: 0x8fd9b6, speed: 3.2, verb: 'Squishy: fits through cracks' },
  flagellate: {
    name: 'Flagellate',
    color: 0x8fc3e8,
    speed: 5.4,
    verb: 'Fast: swims against currents',
  },
  diatom: { name: 'Diatom', color: 0xf0cf72, speed: 2, verb: 'Heavy: nothing pushes you around' },
};

/** Player tuning shared by every form. */
export const PLAYER = {
  radius: 0.45,
  maxHearts: 3,
  /** Seconds of invulnerability after a hit. */
  invulnTime: 1.2,
  knockback: 1.6,
  /** How close to stand before interacting with something. */
  reach: 0.7,
} as const;
