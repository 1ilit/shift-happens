import type { Vec2 } from '../core/math';
import { ABILITIES, CONTROL, FORM_ORDER, FORMS, type FormId, type Size } from '../data/tuning';
import type { Player } from '../entities/player';
import type { TileGrid } from '../world/tile-grid';
import { overlapsBlocking, type Body } from './physics';

export type ShiftOutcome = 'shifted' | 'blocked' | 'cooldown' | 'unchanged' | 'locked';

/** The next unlocked form after `form`, in the standard order. */
export function nextForm(form: FormId, unlocked: readonly FormId[] = FORM_ORDER): FormId {
  const cycle = FORM_ORDER.filter((f) => unlocked.includes(f));
  const index = cycle.indexOf(form);
  return cycle[(index + 1) % cycle.length] ?? form;
}

export function sizeFor(form: FormId, squeezed: boolean): Size {
  return form === 'amoeba' && squeezed ? ABILITIES.squeeze.size : FORMS[form].size;
}

/**
 * Changes the body's size if the new box fits. Tries keeping the feet planted first,
 * then nudging sideways, then hanging from the head (useful mid-air under a ceiling).
 */
export function tryResize(grid: TileGrid, body: Body, size: Size): boolean {
  const half: Vec2 = { x: size.w / 2, y: size.h / 2 };
  const bottom = body.pos.y - body.half.y;
  const top = body.pos.y + body.half.y;
  const nudge = Math.max(0, half.x - body.half.x) + 0.01;

  const candidates: Vec2[] = [
    { x: body.pos.x, y: bottom + half.y },
    { x: body.pos.x - nudge, y: bottom + half.y },
    { x: body.pos.x + nudge, y: bottom + half.y },
    { x: body.pos.x, y: top - half.y },
  ];
  const fit = candidates.find((pos) => !overlapsBlocking(grid, pos, half));
  if (!fit) return false;

  body.pos.x = fit.x;
  body.pos.y = fit.y;
  body.half.x = half.x;
  body.half.y = half.y;
  return true;
}

/**
 * Shifts the player into `to`. Velocity is always kept: that is what makes
 * shift-cancels work (dash as a flagellate, become a diatom, keep the speed).
 */
export function tryShift(player: Player, to: FormId, grid: TileGrid): ShiftOutcome {
  if (to === player.form) return 'unchanged';
  if (!player.unlocked.includes(to)) return 'locked';
  if (player.timers.shiftCooldown > 0) return 'cooldown';
  if (!tryResize(grid, player.body, sizeFor(to, false))) return 'blocked';

  player.form = to;
  player.squeezed = false;
  player.dash.timer = 0;
  if (to !== 'diatom') player.slamming = false;
  player.timers.shiftCooldown = CONTROL.shiftCooldown;
  return 'shifted';
}
