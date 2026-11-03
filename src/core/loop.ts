/**
 * Fixed-timestep game loop: the simulation always advances in equal steps, so physics
 * behaves the same on 60 Hz and 144 Hz screens. Rendering interpolates between steps.
 */

export interface StepPlan {
  /** How many fixed updates to run this frame. */
  steps: number;
  /** Leftover time (0..1 of a step) used to interpolate rendering. */
  alpha: number;
  /** Accumulator to carry into the next frame. */
  accumulator: number;
}

/**
 * Pure accumulator math, split out so it can be unit-tested without timers.
 * `maxSteps` stops a "spiral of death" after a long pause (tab switch, breakpoint).
 */
export function planSteps(
  accumulator: number,
  elapsed: number,
  step: number,
  maxSteps: number,
): StepPlan {
  let acc = accumulator + Math.max(0, elapsed);
  let steps = Math.floor(acc / step);
  if (steps > maxSteps) {
    steps = maxSteps;
    acc = steps * step;
  }
  acc -= steps * step;
  return { steps, alpha: acc / step, accumulator: acc };
}

export interface LoopCallbacks {
  update(dt: number): void;
  render(alpha: number, frameDt: number): void;
}

export class GameLoop {
  private accumulator = 0;
  private lastTime = 0;
  private frameId = 0;
  private running = false;

  constructor(
    private readonly callbacks: LoopCallbacks,
    private readonly step = 1 / 60,
    private readonly maxSteps = 5,
  ) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.frameId = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
  }

  private readonly frame = (now: number): void => {
    if (!this.running) return;
    const elapsed = (now - this.lastTime) / 1000;
    this.lastTime = now;

    const plan = planSteps(this.accumulator, elapsed, this.step, this.maxSteps);
    this.accumulator = plan.accumulator;
    for (let i = 0; i < plan.steps; i++) this.callbacks.update(this.step);
    this.callbacks.render(plan.alpha, elapsed);

    this.frameId = requestAnimationFrame(this.frame);
  };
}
