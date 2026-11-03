import { ENERGY, FORMS } from '../data/tuning';
import type { Player } from '../entities/player';

/**
 * Applies damage from a source at `fromX`, knocking the player away from it.
 * Returns 'ignored' during invulnerability, 'hurt', or 'died' when energy runs out.
 */
export function damagePlayer(
  player: Player,
  amount: number,
  fromX: number,
): 'ignored' | 'hurt' | 'died' {
  if (player.invuln > 0) return 'ignored';
  player.energy = Math.max(0, player.energy - amount);
  player.invuln = ENERGY.invulnTime;
  const away = Math.sign(player.body.pos.x - fromX) || -player.facing;
  player.body.vel.x = away * ENERGY.knockback.x;
  player.body.vel.y = ENERGY.knockback.y;
  player.dash.timer = 0;
  player.slamming = false;
  return player.energy <= 0 ? 'died' : 'hurt';
}

export function healPlayer(player: Player, amount: number): void {
  player.energy = Math.min(ENERGY.max, player.energy + amount);
}

/** Puts the player back at the last checkpoint with full energy. */
export function respawnPlayer(player: Player): void {
  const { h } = FORMS[player.form].size;
  player.squeezed = false;
  player.body.half.x = FORMS[player.form].size.w / 2;
  player.body.half.y = h / 2;
  player.body.pos.x = player.checkpoint.x;
  player.body.pos.y = player.checkpoint.y + h / 2;
  player.prevPos = { ...player.body.pos };
  player.body.vel.x = 0;
  player.body.vel.y = 0;
  player.energy = ENERGY.max;
  player.invuln = ENERGY.invulnTime;
  player.dash.timer = 0;
  player.slamming = false;
}
