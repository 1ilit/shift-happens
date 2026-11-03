import { FORM_ORDER, type FormId } from '../data/tuning';
import type { Input } from './input';

/**
 * What the player wants to do this step, independent of the device. The simulation
 * only sees intents, so gamepad, touch, replays and tests all plug in here.
 */
export interface PlayerIntent {
  moveX: number;
  moveY: number;
  jumpPressed: boolean;
  jumpReleased: boolean;
  abilityPressed: boolean;
  abilityHeld: boolean;
  shiftPressed: boolean;
  pickForm: FormId | null;
}

export const IDLE_INTENT: Readonly<PlayerIntent> = {
  moveX: 0,
  moveY: 0,
  jumpPressed: false,
  jumpReleased: false,
  abilityPressed: false,
  abilityHeld: false,
  shiftPressed: false,
  pickForm: null,
};

const PICK_ACTIONS = ['form1', 'form2', 'form3'] as const;

export function readIntent(input: Input): PlayerIntent {
  const pickIndex = PICK_ACTIONS.findIndex((action) => input.wasPressed(action));
  return {
    moveX: input.axis('left', 'right'),
    moveY: input.axis('down', 'up'),
    // Up doubles as jump so the left hand never has to leave WASD.
    jumpPressed: input.wasPressed('jump') || input.wasPressed('up'),
    jumpReleased: input.wasReleased('jump') || input.wasReleased('up'),
    abilityPressed: input.wasPressed('ability'),
    abilityHeld: input.isDown('ability'),
    shiftPressed: input.wasPressed('shift'),
    pickForm: FORM_ORDER[pickIndex] ?? null,
  };
}
