/** Default keyboard bindings. Keys are `KeyboardEvent.code` values (layout independent). */

export type Action =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'jump'
  | 'ability'
  | 'shift'
  | 'form1'
  | 'form2'
  | 'form3'
  | 'interact'
  | 'confirm'
  | 'pause';

export const DEFAULT_BINDINGS: Readonly<Record<string, Action>> = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyK: 'jump',
  KeyJ: 'ability',
  Space: 'ability',
  ShiftLeft: 'shift',
  ShiftRight: 'shift',
  Digit1: 'form1',
  Digit2: 'form2',
  Digit3: 'form3',
  KeyE: 'interact',
  Enter: 'confirm',
  NumpadEnter: 'confirm',
  Escape: 'pause',
  KeyP: 'pause',
};
