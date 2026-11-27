import type { SceneApi } from '../scene-api';

/**
 * Clocking in without stopping: the time clock stands by the path like a turnstile, and
 * walking past it punches him in on the way (*ka-CHUNK*). There's no going further
 * into the level without being on the clock, and no extra errand on the list either.
 */
export function clockInGate(
  api: SceneApi,
  clockX: number,
  punched: () => boolean,
  punch: () => Promise<void>,
): void {
  let going = false;
  api.onStep(() => {
    if (going || punched() || api.isBusy()) return;
    if (api.player.pos[0] < clockX - 30) return;
    going = true;
    void api
      .cutscene(async () => {
        api.player.stop();
        await punch();
      })
      .finally(() => (going = false));
  });
}
