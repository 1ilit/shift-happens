import { ABILITIES, CONTROL, PHYSICS, type FormId } from '../data/tuning';
import type { Player } from '../entities/player';
import type { TileGrid } from '../world/tile-grid';
import { tickDash, updateAbilities, type AbilityEvent } from './abilities';
import { nextForm, tryShift } from './forms';
import { applyMovement } from './movement';
import { isGrounded, moveAndCollide, submersion, type Axis, type TileCoord } from './physics';
import type { PlayerIntent } from './player-intent';

export type PlayerEvent =
  | { type: 'shifted'; from: FormId; to: FormId }
  | { type: 'shiftBlocked'; to: FormId }
  | { type: 'shiftLocked'; to: FormId }
  | { type: 'ability'; ability: AbilityEvent }
  | { type: 'jumped' }
  | { type: 'landed'; impact: number }
  | { type: 'tileBroken'; tile: TileCoord };

/**
 * One fixed step of the player. Pure with respect to the outside world: it only
 * changes the player and grid, and reports what happened as events for the scene.
 */
export function updatePlayer(
  player: Player,
  intent: PlayerIntent,
  grid: TileGrid,
  dt: number,
): PlayerEvent[] {
  const events: PlayerEvent[] = [];
  player.prevPos = { ...player.body.pos };

  tickTimers(player, intent, dt);
  handleShift(player, intent, grid, events);
  if (intent.moveX !== 0) player.facing = intent.moveX > 0 ? 1 : -1;

  const ability = updateAbilities(player, intent, grid);
  if (ability) events.push({ type: 'ability', ability });
  tickDash(player, dt);

  if (applyMovement(player, intent, dt)) events.push({ type: 'jumped' });

  const breaks = (impact: number, axis: Axis) =>
    player.form === 'diatom' && impact >= ABILITIES.breakSpeed[axis];
  const move = moveAndCollide(grid, player.body, dt, breaks);
  for (const tile of move.broken) events.push({ type: 'tileBroken', tile });

  const wasGrounded = player.grounded;
  player.grounded = isGrounded(grid, player.body);
  player.submersion = submersion(grid, player.body);

  if (player.grounded) {
    player.slamming = false;
    if (!wasGrounded) events.push({ type: 'landed', impact: move.impactY });
  }
  if (player.grounded || player.submersion >= PHYSICS.swimThreshold) player.dash.charges = 1;

  return events;
}

function tickTimers(player: Player, intent: PlayerIntent, dt: number): void {
  const t = player.timers;
  t.shiftCooldown = Math.max(0, t.shiftCooldown - dt);
  t.shiftBuffer = Math.max(0, t.shiftBuffer - dt);
  player.invuln = Math.max(0, player.invuln - dt);
  t.jumpBuffer = intent.jumpPressed ? CONTROL.jumpBuffer : Math.max(0, t.jumpBuffer - dt);
  t.coyote = player.grounded ? CONTROL.coyoteTime : Math.max(0, t.coyote - dt);
}

function handleShift(
  player: Player,
  intent: PlayerIntent,
  grid: TileGrid,
  events: PlayerEvent[],
): void {
  const pressed =
    intent.pickForm ?? (intent.shiftPressed ? nextForm(player.form, player.unlocked) : null);
  if (pressed) {
    // Remember the press so one made during the cooldown fires as soon as it ends.
    player.pendingShift = pressed;
    player.timers.shiftBuffer = CONTROL.shiftBuffer;
  }
  const to = player.pendingShift;
  if (!to) return;

  const from = player.form;
  const outcome = tryShift(player, to, grid);
  if (outcome === 'cooldown' && player.timers.shiftBuffer > 0) return;
  player.pendingShift = null;
  if (outcome === 'shifted') events.push({ type: 'shifted', from, to });
  else if (outcome === 'blocked') events.push({ type: 'shiftBlocked', to });
  else if (outcome === 'locked') events.push({ type: 'shiftLocked', to });
}
