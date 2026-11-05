import { FORMS, PLAYER } from '../data/forms';
import { circleHitsRect, distance, inPolygon, inRect } from './geometry';
import type { ChapterState } from './state';
import type { MobDef, ObstacleDef, Point, ScreenDef } from './types';

/** Vent rhythm, in seconds: idle, then a warning shimmer, then a hot eruption. */
export const VENT = { period: 3.2, warnAt: 1.6, hotAt: 2.2 } as const;

export type VentPhase = 'idle' | 'warn' | 'hot';

export function ventPhase(offset: number, clock: number): VentPhase {
  const t = (clock + offset) % VENT.period;
  if (t >= VENT.hotAt) return 'hot';
  if (t >= VENT.warnAt) return 'warn';
  return 'idle';
}

export interface MobState {
  def: MobDef;
  pos: Point;
  /** Index of the next waypoint (spikers). */
  target: number;
  /** Seconds left stunned (recruiter after a vent hit). */
  stun: number;
  hp: number;
  /** Seconds before the boss can be hurt again. */
  immune: number;
  chasing: boolean;
}

export function createMob(def: MobDef): MobState {
  const pos = def.kind === 'spiker' ? { ...(def.path[0] ?? { x: 0, z: 0 }) } : { ...def.home };
  return {
    def,
    pos,
    target: 1,
    stun: 0,
    hp: def.kind === 'recruiter' ? def.hp : 1,
    immune: 0,
    chasing: false,
  };
}

export const MOB_RADIUS: Record<MobDef['kind'], number> = {
  spiker: 0.45,
  chaser: 0.45,
  recruiter: 1,
};

export type WorldEvent =
  | { type: 'hurt'; from: Point }
  | { type: 'bossHit'; mob: MobState }
  | { type: 'bossDefeated'; mob: MobState };

/**
 * The live simulation of one screen: player movement with collision, obstacles and mobs.
 * Pure logic on plain data; the scene turns its events into effects and UI.
 */
export class WorldSim {
  readonly mobs: MobState[];
  player: Point;
  facing = 1;
  moving = false;
  invuln = 0;
  /** Accumulated push from currents this step (for visuals). */
  pushed = false;

  constructor(
    readonly screen: ScreenDef,
    private readonly state: ChapterState,
    at: Point,
  ) {
    this.player = { ...at };
    this.mobs = (screen.mobs ?? []).map(createMob);
  }

  /** Is the player currently hidden inside a crack? */
  get hidden(): boolean {
    return (
      this.state.form === 'amoeba' &&
      this.obstacles('crack').some((c) => inRect(this.player, c.rect))
    );
  }

  /** Can the player stand here? Checks the floor outline, solid things and form-gated cracks. */
  canStand(p: Point, solids: readonly { pos: Point; radius: number }[]): boolean {
    const r = PLAYER.radius;
    const corners = [
      { x: p.x - r, z: p.z },
      { x: p.x + r, z: p.z },
      { x: p.x, z: p.z - r * 0.6 },
      { x: p.x, z: p.z + r * 0.6 },
    ];
    const inCrack = this.obstacles('crack').some((c) => inRect(p, c.rect));
    // Inside a crack only the crack's own rectangle counts as floor.
    if (!inCrack && !corners.every((c) => inPolygon(c, this.screen.walk))) return false;
    for (const s of solids) if (distance(p, s.pos) < s.radius + r) return false;
    if (this.state.form !== 'amoeba') {
      for (const c of this.obstacles('crack')) if (circleHitsRect(p, r, c.rect)) return false;
    }
    return true;
  }

  /**
   * Moves the player by a desired velocity, sliding along walls, then applies currents.
   * `dir` is a unit-ish vector of intent (keyboard or path toward a click).
   */
  movePlayer(dir: Point, dt: number, solids: readonly { pos: Point; radius: number }[]): void {
    const speed = FORMS[this.state.form].speed;
    const step = { x: dir.x * speed * dt, z: dir.z * speed * dt };
    this.moving = Math.hypot(step.x, step.z) > 1e-4;
    if (Math.abs(dir.x) > 0.1) this.facing = Math.sign(dir.x);

    this.pushed = false;
    if (this.state.form !== 'flagellate') {
      for (const c of this.obstacles('current')) {
        if (inRect(this.player, c.rect)) {
          step.x += c.push.x * dt;
          step.z += c.push.z * dt;
          this.pushed = true;
        }
      }
    }
    this.tryMove({ x: this.player.x + step.x, z: this.player.z }, solids);
    this.tryMove({ x: this.player.x, z: this.player.z + step.z }, solids);
  }

  /** Steps mobs and hazards; returns what happened to the player and bosses. */
  update(dt: number, clock: number): WorldEvent[] {
    const events: WorldEvent[] = [];
    this.invuln = Math.max(0, this.invuln - dt);

    for (const vent of this.obstacles('vent')) {
      if (ventPhase(vent.offset, clock) !== 'hot') continue;
      if (distance(this.player, vent.pos) < vent.radius + PLAYER.radius * 0.5) {
        this.hurt(vent.pos, events);
      }
      for (const mob of this.mobs) {
        if (mob.def.kind !== 'recruiter' || mob.immune > 0 || mob.hp <= 0) continue;
        if (distance(mob.pos, vent.pos) < vent.radius + MOB_RADIUS.recruiter * 0.6) {
          mob.hp -= 1;
          mob.stun = 2;
          mob.immune = 2.5;
          events.push({ type: mob.hp <= 0 ? 'bossDefeated' : 'bossHit', mob });
        }
      }
    }

    for (const mob of this.mobs) {
      if (mob.hp <= 0) continue;
      this.updateMob(mob, dt);
      const reach = MOB_RADIUS[mob.def.kind] + PLAYER.radius;
      if (mob.stun <= 0 && distance(mob.pos, this.player) < reach && !this.hidden) {
        this.hurt(mob.pos, events);
      }
    }
    return events;
  }

  /** Knocks the player back toward the screen's start if they were caught. */
  respawn(at: Point): void {
    this.player = { ...at };
    this.invuln = PLAYER.invulnTime;
    for (const mob of this.mobs) {
      const fresh = createMob(mob.def);
      mob.pos = fresh.pos;
      mob.target = fresh.target;
      mob.chasing = false;
    }
  }

  obstacles<K extends ObstacleDef['kind']>(kind: K): Extract<ObstacleDef, { kind: K }>[] {
    return (this.screen.obstacles ?? []).filter(
      (o): o is Extract<ObstacleDef, { kind: K }> => o.kind === kind,
    );
  }

  private hurt(from: Point, events: WorldEvent[]): void {
    if (this.invuln > 0) return;
    this.invuln = PLAYER.invulnTime;
    this.state.hearts = Math.max(0, this.state.hearts - 1);
    const dx = this.player.x - from.x;
    const dz = this.player.z - from.z;
    const len = Math.hypot(dx, dz) || 1;
    const shove = {
      x: this.player.x + (dx / len) * PLAYER.knockback,
      z: this.player.z + (dz / len) * PLAYER.knockback,
    };
    if (this.canStand(shove, [])) this.player = shove;
    events.push({ type: 'hurt', from });
  }

  private tryMove(next: Point, solids: readonly { pos: Point; radius: number }[]): void {
    if (this.canStand(next, solids)) this.player = next;
  }

  private updateMob(mob: MobState, dt: number): void {
    mob.stun = Math.max(0, mob.stun - dt);
    mob.immune = Math.max(0, mob.immune - dt);
    if (mob.stun > 0) return;
    const def = mob.def;
    switch (def.kind) {
      case 'spiker': {
        const goal = def.path[mob.target];
        if (!goal) return;
        if (this.stepToward(mob, goal, def.speed, dt)) {
          mob.target = (mob.target + 1) % def.path.length;
        }
        break;
      }
      case 'chaser': {
        const sees = !this.hidden && distance(mob.pos, this.player) < def.sight;
        mob.chasing = sees;
        this.stepToward(mob, sees ? this.player : def.home, def.speed, dt);
        break;
      }
      case 'recruiter': {
        mob.chasing = !this.hidden;
        this.stepToward(mob, mob.chasing ? this.player : def.home, def.speed, dt);
        break;
      }
    }
  }

  /** Moves a mob toward a point; true when it arrives. */
  private stepToward(mob: MobState, goal: Point, speed: number, dt: number): boolean {
    const dx = goal.x - mob.pos.x;
    const dz = goal.z - mob.pos.z;
    const len = Math.hypot(dx, dz);
    const step = speed * dt;
    if (len <= step) {
      mob.pos = { ...goal };
      return true;
    }
    mob.pos = { x: mob.pos.x + (dx / len) * step, z: mob.pos.z + (dz / len) * step };
    return false;
  }
}
