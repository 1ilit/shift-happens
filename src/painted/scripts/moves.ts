import { audio } from '../../audio/audio';
import type { Actor } from '../actor';
import type { SceneApi } from '../scene-api';
import type { Px } from '../walk';

/** Seconds a hop takes. */
const HOP_TIME = 0.55;

/**
 * A hop through the air from where the actor is to `to`, ending `height` pixels off the ground (0 =
 * back on the ground), arcing up over the way.
 */
export function hop(
  api: SceneApi,
  actor: Actor,
  to: Px,
  height: number,
  from = actor.lift,
): Promise<void> {
  const start: Px = [...actor.pos];
  let t = 0;
  actor.character.boing(0.6);
  audio.play('hop', { pitch: 0.85 + Math.random() * 0.3 });
  return new Promise((resolve) => {
    const stop = api.onStep((dt) => {
      t = Math.min(1, t + dt / HOP_TIME);
      const ease = t * t * (3 - 2 * t);
      actor.pos = [start[0] + (to[0] - start[0]) * ease, start[1] + (to[1] - start[1]) * ease];
      actor.lift = from + (height - from) * ease + Math.sin(t * Math.PI) * 90;
      if (t >= 1) {
        stop();
        actor.character.boing(0.8);
        resolve();
      }
    });
  });
}
