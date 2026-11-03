import type { Vec2 } from '../core/math';
import { PHYSICS, PLUMES, SPIKER, TRIGGER_RADIUS, type FormId } from '../data/tuning';
import type { Player } from '../entities/player';
import type { EntityOf, LevelEntity, PlumePhase } from '../world/level-entities';
import type { TileGrid } from '../world/tile-grid';
import { moveAndCollide } from './physics';

export type EntityEvent =
  | { type: 'checkpoint'; feet: Vec2 }
  | { type: 'foodEaten' }
  | { type: 'unlocked'; form: FormId }
  | { type: 'memo'; key: string }
  | { type: 'hazard'; damage: number; fromX: number }
  | { type: 'goal' };

/**
 * Runs every level entity for one fixed step and reports what the player triggered.
 * Entities only change their own state; effects on the player are applied by the scene
 * through the returned events, so this module never reaches into health or forms.
 */
export function updateEntities(
  entities: LevelEntity[],
  player: Player,
  grid: TileGrid,
  clock: number,
  dt: number,
): EntityEvent[] {
  const events: EntityEvent[] = [];
  for (const entity of entities) {
    switch (entity.kind) {
      case 'checkpoint':
        if (!entity.active && near(player, entity.feet, TRIGGER_RADIUS.checkpoint, 0.5)) {
          for (const other of entities) if (other.kind === 'checkpoint') other.active = false;
          entity.active = true;
          events.push({ type: 'checkpoint', feet: entity.feet });
        }
        break;
      case 'food':
        if (!entity.eaten && near(player, entity.pos, TRIGGER_RADIUS.pickup)) {
          entity.eaten = true;
          events.push({ type: 'foodEaten' });
        }
        break;
      case 'unlock':
        if (!entity.taken && near(player, entity.pos, TRIGGER_RADIUS.pickup)) {
          entity.taken = true;
          events.push({ type: 'unlocked', form: entity.form });
        }
        break;
      case 'memo':
        if (!entity.shown && near(player, entity.pos, TRIGGER_RADIUS.memo)) {
          entity.shown = true;
          events.push({ type: 'memo', key: entity.key });
        }
        break;
      case 'goal':
        if (!entity.reached && near(player, entity.pos, TRIGGER_RADIUS.pickup)) {
          entity.reached = true;
          events.push({ type: 'goal' });
        }
        break;
      case 'plume':
        updatePlume(entity, player, clock, events);
        break;
      case 'spiker':
        updateSpiker(entity, player, grid, dt, events);
        break;
    }
  }
  return events;
}

/** Plume phase at a given time; exported so views can show the same timing. */
export function plumePhase(plume: EntityOf<'plume'>, clock: number): PlumePhase {
  const t = (clock + plume.offset) % PLUMES.period;
  if (t >= PLUMES.hotAt) return 'hot';
  if (t >= PLUMES.warnAt) return 'warn';
  return 'idle';
}

function updatePlume(
  plume: EntityOf<'plume'>,
  player: Player,
  clock: number,
  events: EntityEvent[],
): void {
  plume.phase = plumePhase(plume, clock);
  if (plume.phase !== 'hot' || plume.height === 0) return;
  const centre = { x: plume.base.x, y: plume.base.y + plume.height / 2 };
  const half = { x: PLUMES.width / 2, y: plume.height / 2 };
  if (overlaps(player, centre, half)) {
    events.push({ type: 'hazard', damage: PLUMES.damage, fromX: plume.base.x });
  }
}

/** Walks back and forth, turning at walls and ledges. Hurts on contact. */
function updateSpiker(
  spiker: EntityOf<'spiker'>,
  player: Player,
  grid: TileGrid,
  dt: number,
  events: EntityEvent[],
): void {
  const { body } = spiker;
  body.vel.x = spiker.dir * SPIKER.speed;
  body.vel.y = Math.max(body.vel.y - PHYSICS.gravity * dt, -PHYSICS.maxFallSpeed);
  const move = moveAndCollide(grid, body, dt);

  const aheadX = Math.floor(body.pos.x + spiker.dir * (body.half.x + 0.05));
  const belowY = Math.floor(body.pos.y - body.half.y - 0.1);
  const ledgeAhead = move.hitFloor && !grid.isBlocking(aheadX, belowY);
  if (move.hitLeft || move.hitRight || ledgeAhead) spiker.dir = spiker.dir === 1 ? -1 : 1;

  if (overlaps(player, body.pos, body.half)) {
    events.push({ type: 'hazard', damage: SPIKER.damage, fromX: body.pos.x });
  }
}

function near(player: Player, point: Vec2, radius: number, yOffset = 0): boolean {
  const { pos } = player.body;
  return Math.hypot(pos.x - point.x, pos.y - (point.y + yOffset)) < radius + player.body.half.x;
}

function overlaps(player: Player, centre: Vec2, half: Vec2): boolean {
  const { pos, half: ph } = player.body;
  return Math.abs(pos.x - centre.x) < ph.x + half.x && Math.abs(pos.y - centre.y) < ph.y + half.y;
}
