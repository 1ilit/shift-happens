/** Small math helpers shared by simulation and rendering. */

export interface Vec2 {
  x: number;
  y: number;
}

export const vec2 = (x = 0, y = 0): Vec2 => ({ x, y });

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Moves `current` toward `target` by at most `maxDelta`, never overshooting. */
export const approach = (current: number, target: number, maxDelta: number): number =>
  current < target ? Math.min(current + maxDelta, target) : Math.max(current - maxDelta, target);

/**
 * Frame-rate independent smoothing factor for exponential decay.
 * `rate` is how many "e-foldings" happen per second.
 */
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
