import { audio } from '../audio/audio';
import { Group, Mesh, type Object3D } from 'three';
import type { Lane } from '../art/scenes/paths';
import { CellCharacter } from '../render/blob/cell-character';
import { SpriteCharacter } from '../render/blob/sprite-character';
import type { CellLook } from '../render/blob/cell-look';
import type { Mood } from '../story/cutscene';
import type { Shift } from './shift';
import { route, stepToward, type Px } from './walk';

/** Walking speed in painting pixels per second (at the front of the scene). */
const WALK_SPEED = 380;
/** How far the 3D characters tip toward the camera, to match the painting's high angle. */
const VIEW_TILT = 0.3;
/**
 * Depth per painting pixel of feet position: characters further forward (lower on
 * screen) sit nearer the camera, so where two overlap, the one in front wins.
 */
export const FEET_DEPTH = 10;
/** Seconds to pop in or out of existence. */
const POP_TIME = 0.45;
/** Seconds to fade out (or in) at a shift change. */
const DUTY_FADE = 0.5;
/** Moves bigger than this (painting pixels) in one step are jumps, drawn without smoothing. */
const SNAP_DISTANCE = 60;

/** Size in pixels per model unit at a given depth (y) in the scene. */
export type DepthScale = (y: number) => number;

/**
 * Someone standing in a painted scene (the player too): a cell character placed in
 * painting pixels, walking on the scene's sand or straight across it, popping in and
 * out, and looking at something.
 */
export class Actor {
  /** A squishy 3D blob, or (for looks that have one) a pencil drawing standing up. */
  readonly character: CellCharacter | SpriteCharacter;
  readonly rig = new Group();
  pos: Px;
  /** Where it was at the start of the last fixed step (to draw smoothly between steps). */
  private prevPos: Px;
  facing = 1;
  moving = false;
  /** How high off the ground, in painting pixels (hopping onto something, being carried). */
  lift = 0;
  /** Walking speed, relative to the player's. */
  speed = 1;
  /** Size, relative to the character's normal size (shrinking, swelling). */
  size = 1;
  /** The face it goes back to after a conversation (tired, cheerful...). */
  restMood: Mood = 'neutral';
  /** The only shift this character works (null: it's there on both). */
  shift: Shift | null = null;
  /** Whether its shift is on (set by the scene); off duty, it fades out of the room. */
  onDuty = true;
  /** What the eyes follow, as a point in painting pixels (null: look ahead). */
  lookAt: () => Px | null = () => null;
  private target: Px | null = null;
  /** Further stops after `target` (via a junction onto a branch). */
  private waypoints: Px[] = [];
  private arrive: ((reached: boolean) => void) | null = null;
  private onSand = true;
  /** 0 (not there) .. 1 (fully there); animates when popping. */
  private presence = 1;
  private presenceTarget = 1;
  private popClock = 0;
  private popDone: (() => void) | null = null;
  /** 0 (clocked out) .. 1 (on duty); fades when the shift changes. */
  private duty = 1;
  /** Its meshes and their own draw order within it (gathered on first draw). */
  private meshes: { mesh: Object3D; own: number }[] | null = null;
  private dutyKnown = false;

  constructor(
    look: CellLook,
    at: Px,
    private readonly lanes: readonly Lane[],
    seed = 1,
  ) {
    this.pos = [...at];
    this.prevPos = [...at];
    this.character = look.drawn ? new SpriteCharacter(look) : new CellCharacter(look, seed);
    this.character.root.rotation.x = VIEW_TILT;
    this.rig.add(this.character.root);
  }

  get walking(): boolean {
    return this.target !== null;
  }

  /**
   * Walks to a point and resolves true on arrival, or false if sent somewhere else
   * first. `onSand: false` walks straight there (to walk in from off-screen).
   */
  walkTo(to: Px, onSand = true): Promise<boolean> {
    this.arrive?.(false);
    const stops = onSand ? route(this.lanes, this.pos, to) : [to];
    this.target = [...(stops[0] ?? to)];
    this.waypoints = stops.slice(1).map((p): Px => [...p]);
    this.onSand = onSand;
    return new Promise((resolve) => (this.arrive = resolve));
  }

  stop(): void {
    this.target = null;
    this.waypoints = [];
    this.arrive?.(false);
    this.arrive = null;
  }

  /** Turns to face a point. */
  face(x: number): void {
    if (Math.abs(x - this.pos[0]) > 1) this.facing = Math.sign(x - this.pos[0]);
  }

  /** Pops into being (with a boing), or out of it. */
  pop(into: boolean): Promise<void> {
    this.presenceTarget = into ? 1 : 0;
    this.popClock = 0;
    audio.play(into ? 'pop' : 'unpop', { pitch: 0.9 + Math.random() * 0.2 });
    if (into) this.character.boing(1);
    return new Promise((resolve) => (this.popDone = resolve));
  }

  /** Starts hidden, until popped in. */
  hide(): void {
    this.presence = 0;
    this.presenceTarget = 0;
  }

  /** There, and on duty. */
  get visible(): boolean {
    return this.presence > 0 && this.onDuty;
  }

  /** Moves along, called once per fixed step. */
  step(dt: number, scaleAt: DepthScale, frontScale: number): void {
    this.prevPos[0] = this.pos[0];
    this.prevPos[1] = this.pos[1];
    this.moving = false;
    if (!this.target) return;
    const speed = WALK_SPEED * this.speed * (scaleAt(this.pos[1]) / frontScale);
    const { pos, arrived } = this.onSand
      ? stepToward(this.lanes, this.pos, this.target, speed * dt)
      : stepStraight(this.pos, this.target, speed * dt);
    const dx = pos[0] - this.pos[0];
    if (Math.abs(dx) > 0.05) this.facing = Math.sign(dx);
    this.moving = Math.hypot(dx, pos[1] - this.pos[1]) > 0.01;
    this.pos = pos;
    if (arrived && this.waypoints.length > 0) {
      this.target = this.waypoints.shift() ?? null;
      return;
    }
    if (arrived || !this.moving) {
      const reached = arrived;
      this.target = null;
      const done = this.arrive;
      this.arrive = null;
      done?.(reached);
    }
  }

  /**
   * Where to draw it: part way between the last two fixed steps (`alpha` 0..1), so it
   * glides smoothly on screens faster than the simulation. A jump (being moved by a
   * script) isn't smoothed.
   */
  drawPos(alpha: number): Px {
    const [px, py] = this.prevPos;
    const [x, y] = this.pos;
    if (Math.abs(x - px) + Math.abs(y - py) > SNAP_DISTANCE) return [x, y];
    return [px + (x - px) * alpha, py + (y - py) * alpha];
  }

  /** Places and animates the character, called once per rendered frame. */
  render(dt: number, time: number, scaleAt: DepthScale, alpha = 1): void {
    this.updatePresence(dt);
    this.updateDuty(dt);
    const pop =
      (this.presenceTarget === 1 && this.presence < 1
        ? Math.sin(this.presence * Math.PI * 0.9) * 1.15
        : this.presence) * this.duty;
    this.rig.visible = this.presence > 0 && this.duty > 0;
    const [x, y] = this.drawPos(alpha);
    this.rig.position.set(x, -y + this.lift, y * FEET_DEPTH);
    this.sortByFeet(y);
    this.rig.scale.setScalar(scaleAt(y) * this.size * Math.max(0.0001, pop));
    this.character.update(dt, time, {
      moving: this.moving,
      facing: this.facing,
      look: this.lookDirection(scaleAt(this.pos[1])),
    });
  }

  /**
   * Draw order by where the feet are, like the scene's standing objects, so whoever is
   * further forward covers whatever is behind. Each part keeps its order within the
   * character (body, then face pieces on top).
   */
  private sortByFeet(feet: number): void {
    if (!this.meshes) {
      this.meshes = [];
      this.rig.traverse((node) => {
        if (node instanceof Mesh) this.meshes?.push({ mesh: node, own: node.renderOrder });
      });
    }
    for (const { mesh, own } of this.meshes) mesh.renderOrder = feet + own * 0.01;
  }

  dispose(): void {
    this.character.dispose();
    this.rig.removeFromParent();
  }

  /** Fades in or out as its shift starts or ends (straight away the first time). */
  private updateDuty(dt: number): void {
    const target = this.onDuty ? 1 : 0;
    if (!this.dutyKnown) {
      this.dutyKnown = true;
      this.duty = target;
      return;
    }
    // Already there: stay put. (Without this, at exactly 1 it took a step down and back up
    // every other frame, and everyone standing still shimmered in and out of size.)
    if (this.duty === target) return;
    const step = dt / DUTY_FADE;
    this.duty = target > this.duty ? Math.min(1, this.duty + step) : Math.max(0, this.duty - step);
  }

  private updatePresence(dt: number): void {
    if (this.presence === this.presenceTarget) return;
    this.popClock += dt;
    const t = Math.min(1, this.popClock / POP_TIME);
    this.presence = this.presenceTarget === 1 ? t : 1 - t;
    if (t >= 1) {
      this.presence = this.presenceTarget;
      const done = this.popDone;
      this.popDone = null;
      done?.();
    }
  }

  /**
   * Which way to look (-1..1 each way, y up): leaning further the further away the
   * point is, easing off so it never stares sideways.
   */
  private lookDirection(scale: number): [number, number] | null {
    const point = this.lookAt();
    if (!point) return null;
    const dx = point[0] - this.pos[0];
    const dy = this.pos[1] - scale * 0.5 - point[1];
    const ease = (d: number): number => d / (Math.abs(d) + 180);
    return [ease(dx) * 1.3, ease(dy) * 1.3];
  }
}

/** Moves straight toward a point by at most `step` (no sand to stay on). */
function stepStraight(from: Px, to: Px, step: number): { pos: Px; arrived: boolean } {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  if (len <= step) return { pos: [...to], arrived: true };
  return { pos: [from[0] + (dx / len) * step, from[1] + (dy / len) * step], arrived: false };
}
