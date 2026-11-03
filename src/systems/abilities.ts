import { ABILITIES } from '../data/tuning';
import type { Player } from '../entities/player';
import type { TileGrid } from '../world/tile-grid';
import { sizeFor, tryResize } from './forms';
import type { PlayerIntent } from './player-intent';

export type AbilityEvent = 'dashed' | 'slammed' | 'squeezed' | 'unsqueezed';

/** Runs the current form's Space-bar ability. Returns what happened, for feedback. */
export function updateAbilities(
  player: Player,
  intent: PlayerIntent,
  grid: TileGrid,
): AbilityEvent | null {
  switch (player.form) {
    case 'amoeba':
      return squeeze(player, intent.abilityHeld, grid);
    case 'flagellate':
      return intent.abilityPressed ? dash(player, intent) : null;
    case 'diatom':
      return intent.abilityPressed ? slam(player) : null;
  }
}

/** Amoeba: flatten while held. Stays flat if there's no room to stand back up. */
function squeeze(player: Player, want: boolean, grid: TileGrid): AbilityEvent | null {
  if (want === player.squeezed) return null;
  if (!tryResize(grid, player.body, sizeFor('amoeba', want))) return null;
  player.squeezed = want;
  return want ? 'squeezed' : 'unsqueezed';
}

/** Flagellate: a burst in the held direction (or facing). One charge until grounded or wet. */
function dash(player: Player, intent: PlayerIntent): AbilityEvent | null {
  if (player.dash.charges <= 0 || player.dash.timer > 0) return null;
  let dx = intent.moveX;
  const dy = intent.moveY;
  if (dx === 0 && dy === 0) dx = player.facing;
  const length = Math.hypot(dx, dy);
  player.body.vel.x = (dx / length) * ABILITIES.dash.speed;
  player.body.vel.y = (dy / length) * ABILITIES.dash.speed;
  player.dash.timer = ABILITIES.dash.duration;
  player.dash.charges -= 1;
  return 'dashed';
}

/** Diatom: drive straight down in mid-air. Fast enough to shatter brittle floors. */
function slam(player: Player): AbilityEvent | null {
  if (player.grounded || player.slamming) return null;
  player.slamming = true;
  player.body.vel.x *= ABILITIES.slam.horizontalKeep;
  player.body.vel.y = -ABILITIES.slam.speed;
  return 'slammed';
}

/** Counts the dash down; when it ends naturally, bleed off part of the burst. */
export function tickDash(player: Player, dt: number): void {
  if (player.dash.timer <= 0) return;
  player.dash.timer -= dt;
  if (player.dash.timer <= 0) {
    player.dash.timer = 0;
    player.body.vel.x *= ABILITIES.dash.keepVelocity;
    player.body.vel.y *= ABILITIES.dash.keepVelocity;
  }
}
