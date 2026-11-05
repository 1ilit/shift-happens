import { Group, type PerspectiveCamera } from 'three';
import type { DecorDef } from '../../adventure/types';
import type { Mood, SpeakerId } from '../../story/cutscene';
import { createCastMember, type CastMember } from './cast';
import { ClaySet } from './set';

const GAP = 0.5;

/** Default cutscene dressing: kelp and chimneys behind, coral and anemones around. */
const STAGE_DECOR: readonly DecorDef[] = [
  { prop: 'kelp', pos: { x: -7.5, z: -4 } },
  { prop: 'kelp', pos: { x: -5.8, z: -5 } },
  { prop: 'kelp', pos: { x: -4.2, z: -6 } },
  { prop: 'kelp', pos: { x: 3.9, z: -4 } },
  { prop: 'kelp', pos: { x: 5.4, z: -5 } },
  { prop: 'kelp', pos: { x: 7.2, z: -6 } },
  { prop: 'chimney', pos: { x: -3.2, z: -6 } },
  { prop: 'chimney', pos: { x: 5.8, z: -7 } },
  { prop: 'coral', pos: { x: -6.5, z: -1.5 } },
  { prop: 'coral', pos: { x: 6.6, z: -2.2 }, scale: 1.2 },
  { prop: 'bottleCap', pos: { x: -5.6, z: -3.4 } },
  { prop: 'anemone', pos: { x: -4.6, z: 1.2 } },
  { prop: 'anemone', pos: { x: 4.4, z: 0.6 } },
  { prop: 'anemone', pos: { x: -1.8, z: 2.9 } },
  { prop: 'anemone', pos: { x: 2.2, z: 3.1 } },
  { prop: 'pebble', pos: { x: -3.4, z: 1.6 } },
  { prop: 'pebble', pos: { x: 3.1, z: 1.8 }, scale: 1.2 },
];

/**
 * The cutscene diorama: the shared clay set with the cast standing in a row.
 * The active speaker bounces; everyone else glances at them.
 */
export class CutsceneStage {
  readonly root = new Group();
  private readonly set = new ClaySet(STAGE_DECOR);
  private readonly cast: CastMember[] = [];
  private active: SpeakerId | null = null;
  private stageWidth = 0;

  constructor(speakers: readonly SpeakerId[]) {
    this.root.add(this.set.root);
    this.placeCast(speakers);
  }

  /** Points the camera so the whole cast fits, a little from above like a diorama. */
  frame(camera: PerspectiveCamera): void {
    const width = Math.max(this.stageWidth, 3.5) + 2;
    const halfFov = (camera.fov * Math.PI) / 360;
    const distance = width / 2 / (Math.tan(halfFov) * camera.aspect) + 1;
    camera.position.set(0, 2.2, Math.max(5.5, distance));
    camera.lookAt(0, 0.9, 0);
  }

  /** Who is talking now (null for narration and storyboard beats). */
  setActive(speaker: SpeakerId | null, mood: Mood = 'neutral'): void {
    this.active = speaker;
    const member = this.cast.find((c) => c.id === speaker);
    if (!member) return;
    member.setMood(mood);
    for (const other of this.cast) if (other !== member) other.lookToward(member.root.position.x);
    member.lookToward(0);
  }

  update(dt: number, time: number, talking: boolean): void {
    this.set.update(time);
    for (const member of this.cast) member.update(dt, time, talking && member.id === this.active);
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const member of this.cast) member.dispose();
    this.set.dispose();
  }

  private placeCast(speakers: readonly SpeakerId[]): void {
    // You always stand on the left, the way we read a scene.
    const ordered = [...speakers].sort((a, b) => (a === 'you' ? -1 : b === 'you' ? 1 : 0));
    const members = ordered.map(createCastMember).filter((m): m is CastMember => m !== null);
    this.stageWidth = members.reduce((sum, m) => sum + m.width, 0) + GAP * (members.length - 1);
    let x = -this.stageWidth / 2;
    for (const member of members) {
      member.root.position.set(x + member.width / 2, 0, 0);
      x += member.width + GAP;
      this.cast.push(member);
      this.root.add(member.root);
    }
  }
}
