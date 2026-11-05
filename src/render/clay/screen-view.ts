import { Group } from 'three';
import type { ChapterState } from '../../adventure/state';
import type { HotspotDef, ScreenDef } from '../../adventure/types';
import { ventPhase, type WorldSim } from '../../adventure/world-sim';
import type { SpeakerId } from '../../story/cutscene';
import { createCastMember, createSpiker, type CastMember } from './cast';
import { createHazardView, type HazardView } from './hazards';
import { PlayerFigure } from './player-figure';
import { createProp, type Prop } from './props';
import { ClaySet } from './set';

interface HotspotView {
  def: HotspotDef;
  /** The figure's or prop's root, placed at the hotspot. */
  object: Group;
  figure: CastMember | null;
  prop: Prop | null;
}

/**
 * Everything visible on one adventure screen: the clay set, hotspots (characters and
 * props), hazards, mobs and the player. Reads simulation state; never changes it.
 */
export class ScreenView {
  readonly root = new Group();
  readonly player: PlayerFigure;
  private readonly set: ClaySet;
  private readonly hotspots: HotspotView[] = [];
  private readonly hazards: { view: HazardView; offset: number | null }[] = [];
  private readonly mobs: CastMember[] = [];

  constructor(screen: ScreenDef, state: ChapterState) {
    this.set = new ClaySet(screen.decor ?? []);
    this.root.add(this.set.root);

    screen.hotspots.forEach((def, i) => {
      const figure = def.visual.kind === 'character' ? createCastMember(def.visual.id) : null;
      const prop = def.visual.kind === 'prop' ? createProp(def.visual.prop, i) : null;
      const object = figure?.root ?? prop?.object;
      if (!object) return;
      object.position.set(def.pos.x, 0, def.pos.z);
      if (def.visual.kind === 'character') object.rotation.y = def.visual.facing ?? 0;
      else {
        object.scale.setScalar(def.visual.scale ?? 1);
        object.rotation.y = def.visual.rotation ?? 0;
      }
      this.hotspots.push({ def, object, figure, prop });
      this.root.add(object);
    });

    for (const obstacle of screen.obstacles ?? []) {
      const view = createHazardView(obstacle);
      this.hazards.push({ view, offset: obstacle.kind === 'vent' ? obstacle.offset : null });
      this.root.add(view.object);
    }

    for (const mob of screen.mobs ?? []) {
      const figure = mob.kind === 'recruiter' ? createCastMember('recruiter') : createSpiker();
      if (!figure) continue;
      this.mobs.push(figure);
      this.root.add(figure.root);
    }

    this.player = new PlayerFigure(state.form);
    this.root.add(this.player.root);
  }

  /** The clay figure standing in for a speaker, if they're on this screen. */
  figureFor(speaker: SpeakerId): CastMember | null {
    return this.hotspots.find((h) => h.figure?.id === speaker)?.figure ?? null;
  }

  update(
    dt: number,
    time: number,
    clock: number,
    sim: WorldSim,
    state: ChapterState,
    speaking: SpeakerId | null,
  ): void {
    this.set.update(time);

    // Everyone looks at whoever is talking, or at you when nobody is.
    const speakerX =
      speaking && speaking !== 'you'
        ? (this.hotspots.find((h) => h.figure?.id === speaking)?.def.pos.x ?? sim.player.x)
        : sim.player.x;
    for (const h of this.hotspots) {
      h.object.visible = state.check(h.def.showWhen);
      h.prop?.update(time);
      if (h.figure) {
        h.figure.lookToward(speaking === h.figure.id ? sim.player.x : speakerX);
        h.figure.update(dt, time, speaking === h.figure.id);
      }
    }

    for (const h of this.hazards)
      h.view.update(time, h.offset === null ? undefined : ventPhase(h.offset, clock));

    sim.mobs.forEach((mob, i) => {
      const figure = this.mobs[i];
      if (!figure) return;
      figure.root.visible = mob.hp > 0;
      figure.root.position.set(mob.pos.x, 0, mob.pos.z);
      figure.setMood(mob.stun > 0 ? 'surprised' : mob.chasing ? 'determined' : 'annoyed');
      figure.lookToward(sim.player.x);
      // Stunned bosses wobble; walkers roll along.
      figure.root.rotation.z = mob.stun > 0 ? Math.sin(time * 25) * 0.1 : 0;
      figure.update(dt, time, mob.chasing);
    });

    this.player.root.position.set(sim.player.x, 0, sim.player.z);
    this.player.update(dt, time, {
      moving: sim.moving,
      facing: sim.facing,
      hidden: sim.hidden,
      invuln: sim.invuln > 0,
      talking: speaking === 'you',
    });
  }

  dispose(): void {
    this.root.removeFromParent();
    this.set.dispose();
    for (const h of this.hotspots) {
      h.figure?.dispose();
      h.prop?.dispose();
    }
    for (const h of this.hazards) h.view.dispose();
    for (const m of this.mobs) m.dispose();
    this.player.dispose();
  }
}
