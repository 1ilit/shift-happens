import { approach, lerp } from '../core/math';
import { ABILITIES, CONTROL, FORMS, PHYSICS } from '../data/tuning';
import type { Player } from '../entities/player';
import type { PlayerIntent } from './player-intent';

/** Running, jumping, swimming and gravity. Returns true if the player jumped. */
export function applyMovement(player: Player, intent: PlayerIntent, dt: number): boolean {
  // A dash is a committed burst: no gravity, no steering.
  if (player.dash.timer > 0) return false;

  const stats = FORMS[player.form];
  const vel = player.body.vel;
  const swimming = stats.swim.canSwim && player.submersion >= PHYSICS.swimThreshold;

  if (!player.slamming) steer(player, intent, dt, swimming);

  // Gravity, weakened by how deep in fluid we are.
  const fluidScale = lerp(1, stats.swim.fluidGravityScale, player.submersion);
  const fallScale = vel.y < 0 && !swimming ? PHYSICS.fallGravityScale : 1;
  vel.y -= PHYSICS.gravity * stats.gravityScale * fluidScale * fallScale * dt;
  if (swimming) vel.y = approach(vel.y, intent.moveY * stats.swim.speed, PHYSICS.swimAccel * dt);

  if (player.submersion > 0) {
    const drag = Math.exp(-PHYSICS.fluidDrag * player.submersion * dt);
    vel.x *= drag;
    vel.y *= drag;
  }
  vel.y = Math.max(vel.y, -PHYSICS.maxFallSpeed);

  return jump(player, intent, swimming);
}

function steer(player: Player, intent: PlayerIntent, dt: number, swimming: boolean): void {
  const stats = FORMS[player.form];
  const vel = player.body.vel;
  const squeezeScale = player.squeezed ? ABILITIES.squeeze.speedScale : 1;
  const maxSpeed = (swimming ? stats.swim.speed : stats.runSpeed) * squeezeScale;
  const target = intent.moveX * maxSpeed;

  const overSpeed =
    intent.moveX !== 0 && Math.sign(vel.x) === intent.moveX && Math.abs(vel.x) > maxSpeed;
  let accel: number;
  if (overSpeed) {
    // Keep momentum from dashes and shift-cancels instead of snapping back to run speed.
    accel = player.grounded ? stats.overSpeedDecel.ground : stats.overSpeedDecel.air;
  } else {
    accel = player.grounded ? stats.groundAccel : stats.airAccel;
  }
  vel.x = approach(vel.x, target, accel * dt);
}

function jump(player: Player, intent: PlayerIntent, swimming: boolean): boolean {
  const vel = player.body.vel;
  if (intent.jumpReleased && vel.y > 0 && !player.slamming) vel.y *= CONTROL.jumpCut;

  // Swimming up into the surface hops you out, so leaving water never needs a frame-perfect press.
  const breaching =
    swimming && intent.moveY > 0 && vel.y > 0 && player.submersion < PHYSICS.breachSubmersion;
  const canJump = player.timers.coyote > 0 || swimming;
  const wantsJump = player.timers.jumpBuffer > 0 || breaching;
  if (!wantsJump || !canJump || player.slamming) return false;

  vel.y = FORMS[player.form].jumpSpeed;
  player.timers.jumpBuffer = 0;
  player.timers.coyote = 0;
  return true;
}
