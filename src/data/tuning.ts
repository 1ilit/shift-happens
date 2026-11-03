/**
 * Every gameplay number lives here so balancing never touches logic.
 * Units: tiles and seconds (1 tile = 1 world unit).
 */

export type FormId = 'amoeba' | 'flagellate' | 'diatom';

export interface Size {
  w: number;
  h: number;
}

export interface FormStats {
  readonly name: string;
  readonly size: Size;
  readonly runSpeed: number;
  readonly groundAccel: number;
  readonly airAccel: number;
  /** Deceleration when moving faster than runSpeed (keeps shift-cancel momentum alive). */
  readonly overSpeedDecel: { ground: number; air: number };
  readonly jumpSpeed: number;
  readonly gravityScale: number;
  readonly swim: { canSwim: boolean; speed: number; fluidGravityScale: number };
}

export const FORM_ORDER: readonly FormId[] = ['amoeba', 'flagellate', 'diatom'];

export const FORMS: Readonly<Record<FormId, FormStats>> = {
  amoeba: {
    name: 'Amoeba',
    size: { w: 1.4, h: 1.4 },
    runSpeed: 8,
    groundAccel: 110,
    airAccel: 70,
    overSpeedDecel: { ground: 50, air: 8 },
    jumpSpeed: 17.5,
    gravityScale: 1,
    swim: { canSwim: true, speed: 7, fluidGravityScale: 0.05 },
  },
  flagellate: {
    name: 'Flagellate',
    size: { w: 1.1, h: 1.1 },
    runSpeed: 10.5,
    groundAccel: 140,
    airAccel: 90,
    overSpeedDecel: { ground: 25, air: 6 },
    jumpSpeed: 16.5,
    gravityScale: 0.9,
    swim: { canSwim: true, speed: 11, fluidGravityScale: 0.05 },
  },
  diatom: {
    name: 'Diatom',
    size: { w: 1.2, h: 1.2 },
    runSpeed: 5,
    groundAccel: 60,
    airAccel: 25,
    overSpeedDecel: { ground: 8, air: 2 },
    jumpSpeed: 10,
    gravityScale: 1.4,
    swim: { canSwim: false, speed: 0, fluidGravityScale: 0.6 },
  },
};

export const PHYSICS = {
  gravity: 60,
  /** Extra gravity while falling: rise floaty, fall fast. Feels snappier at the same jump height. */
  fallGravityScale: 1.5,
  maxFallSpeed: 40,
  /** Velocity damping per second while fully submerged. */
  fluidDrag: 2,
  /** How quickly swimming reaches the target vertical speed (tiles/s^2). */
  swimAccel: 70,
  /** Submersion (0..1) needed before swimming controls take over. */
  swimThreshold: 0.4,
  /** Below this submersion, swimming upward breaches the surface with a jump. */
  breachSubmersion: 0.75,
} as const;

export const CONTROL = {
  coyoteTime: 0.1,
  jumpBuffer: 0.12,
  /** Upward speed is multiplied by this when jump is released early. */
  jumpCut: 0.5,
  shiftCooldown: 0.15,
  /** How long a shift pressed during the cooldown is remembered. */
  shiftBuffer: 0.2,
} as const;

export const ABILITIES = {
  squeeze: { size: { w: 2, h: 0.8 }, speedScale: 0.85 },
  dash: { speed: 26, duration: 0.13, keepVelocity: 0.6 },
  slam: { speed: 34, horizontalKeep: 0.3 },
  /**
   * Minimum diatom impact speed to shatter brittle tiles, per axis. Walking diatoms (5) never
   * break walls; one carrying flagellate speed does, for about a second after a dash.
   */
  breakSpeed: { x: 8.5, y: 14 },
} as const;

export const ENERGY = {
  max: 100,
  /** Seconds of invulnerability after taking a hit. */
  invulnTime: 1,
  knockback: { x: 9, y: 11 },
} as const;

export const FOOD = { energy: 15, dna: 1, radius: 0.45 } as const;

export const PLUMES = {
  /** Full eruption cycle in seconds; phases below are offsets into it. */
  period: 3,
  warnAt: 1.5,
  hotAt: 2.1,
  maxHeight: 8,
  width: 0.9,
  damage: 25,
} as const;

export const SPIKER = { speed: 2.5, size: 1, damage: 20 } as const;

/** How close (in tiles) the player must get to trigger pickups and memos. */
export const TRIGGER_RADIUS = { pickup: 0.9, memo: 2.2, checkpoint: 1 } as const;
