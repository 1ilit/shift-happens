import type { Vec2 } from '../core/math';
import { FORMS, type FormId } from '../data/tuning';
import type { Body } from '../systems/physics';

/** All player state as plain data. Behaviour lives in systems/player-controller. */
export interface Player {
  body: Body;
  /** Position at the start of the last update, for render interpolation. */
  prevPos: Vec2;
  form: FormId;
  facing: 1 | -1;
  grounded: boolean;
  /** 0..1 fraction of the body inside fluid. */
  submersion: number;
  squeezed: boolean;
  slamming: boolean;
  dash: { timer: number; charges: number };
  /** A shift pressed during the cooldown, waiting to fire. */
  pendingShift: FormId | null;
  timers: { coyote: number; jumpBuffer: number; shiftCooldown: number; shiftBuffer: number };
}

/** Creates a player standing on `feet` (bottom-centre point). */
export function createPlayer(feet: Vec2, form: FormId = 'amoeba'): Player {
  const { w, h } = FORMS[form].size;
  const pos = { x: feet.x, y: feet.y + h / 2 };
  return {
    body: { pos, half: { x: w / 2, y: h / 2 }, vel: { x: 0, y: 0 } },
    prevPos: { ...pos },
    form,
    facing: 1,
    grounded: false,
    submersion: 0,
    squeezed: false,
    slamming: false,
    dash: { timer: 0, charges: 1 },
    pendingShift: null,
    timers: { coyote: 0, jumpBuffer: 0, shiftCooldown: 0, shiftBuffer: 0 },
  };
}
