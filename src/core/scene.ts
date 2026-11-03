/** Scenes own a slice of the game (title, a biome, a transition). One is active at a time. */
export interface Scene {
  enter(): void;
  exit(): void;
  update(dt: number): void;
  render(alpha: number, frameDt: number): void;
}

export class SceneManager {
  private current: Scene | null = null;

  get active(): Scene | null {
    return this.current;
  }

  switchTo(next: Scene): void {
    this.current?.exit();
    this.current = next;
    next.enter();
  }

  update(dt: number): void {
    this.current?.update(dt);
  }

  render(alpha: number, frameDt: number): void {
    this.current?.render(alpha, frameDt);
  }
}
