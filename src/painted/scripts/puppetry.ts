import type { Puppet, SceneApi } from '../scene-api';

/** Small helpers for scripts that animate puppets (see `SceneApi.addPuppet`). */

export const narrate = (api: SceneApi, ...lines: string[]): Promise<void> =>
  api.say(lines.map((text) => ({ who: 'narrator' as const, text })));

/** Runs `step(f)` with f going 0..1 over `seconds`; resolves at the end. */
export function tween(api: SceneApi, seconds: number, step: (f: number) => void): Promise<void> {
  return new Promise((resolve) => {
    let t = 0;
    const stop = api.onStep((dt) => {
      t += dt;
      const f = Math.min(1, t / seconds);
      step(f);
      if (f >= 1) {
        stop();
        resolve();
      }
    });
  });
}

/** Something that boings when it changes: call `bump()`, it squashes back to normal. */
export function bouncy(api: SceneApi, puppet: Puppet, sway = 0, phase = 0): { bump: () => void } {
  let since = 9;
  let t = phase;
  api.onStep((dt) => {
    t += dt;
    since += dt;
    const boing = Math.exp(-since * 6) * Math.sin(since * 22) * 0.18;
    puppet.scale(1 - boing * 0.6, 1 + boing);
    puppet.tilt(sway ? Math.sin(t * 1.2) * sway : 0);
  });
  return { bump: () => (since = 0) };
}
