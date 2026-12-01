import type { Scene, SceneManager } from '../core/scene';
import type { GameContext } from '../game-context';
import type { Pointer } from '../systems/pointer';
import { Achievements } from './achievements';
import { Settings } from '../ui/settings';
import { showTitleScreen } from './title-screen';
import { warmPortraits } from './cast';
import { Checklist } from './checklist';
import { Holding } from './holding';
import { IntroCrawl } from './intro-crawl';
import { PaintedScene } from './painted-scene';
import { SCENES, type SceneId } from './scenes';
import { ShiftClock } from './shift';
import { Career } from './career';
import type { Px } from './walk';

/** The main scenes in story order; walking off one's exit leads to the next. */
const MAIN: readonly SceneId[] = [
  'vent',
  'onboarding',
  'office',
  'tidepool',
  'leaflobby',
  'leaf',
  'blood',
  'beach',
];

/** The day of the week each act starts on (0 = Monday); its first scene starts at 9 AM. */
const STARTS_DAY: Partial<Record<SceneId, number>> = { tidepool: 1, blood: 2, beach: 3 };

/**
 * Side areas reached from a main scene (through a crack, a tunnel...). Leaving one goes
 * back to its parent, which is just as the blob left it; he walks back in from `from` to `to`.
 */
const SIDE_AREAS: Partial<Record<SceneId, { parent: SceneId; from: Px; to: Px }>> = {
  ledge: { parent: 'onboarding', from: [2060, 440], to: [2040, 560] },
  breakroom: { parent: 'office', from: [1960, 480], to: [1955, 600] },
  realty: { parent: 'tidepool', from: [700, 500], to: [690, 570] },
  canopy: { parent: 'leaf', from: [2940, 600], to: [2940, 680] },
  // Out of the heart's far end, and on to the gills.
  heart: { parent: 'blood', from: [440, 960], to: [480, 915] },
  // Back out of the gills, through the gill window.
  gills: { parent: 'blood', from: [620, 470], to: [640, 560] },
  // Back out of the corner office's door, onto the beach.
  corner: { parent: 'beach', from: [3995, 735], to: [3990, 845] },
};

/** How long the screen takes to fade to black (matches #fade in style.css). */
const FADE_MS = 300;

export interface StoryUi {
  overlay: HTMLElement;
  fade: HTMLElement;
  pointer: Pointer;
}

/**
 * Plays the game from the opening crawl through the scenes, fading to black between
 * them. Main scenes lead on to the next; side areas lead back to where they were entered.
 */
export class Story {
  private readonly checklist: Checklist;
  private readonly achievements: Achievements;
  private readonly holding: Holding;
  private readonly shift: ShiftClock;
  private readonly career: Career;
  private readonly settings: Settings;
  /** Scenes still in play (the current main scene, kept while visiting a side area). */
  private readonly live = new Map<SceneId, PaintedScene>();
  private busy = false;
  /** Development only: the scene jumped to, and where in it to skip ahead to. */
  private checkpoint: { id: SceneId; at: string | null } | null = null;

  constructor(
    private readonly ctx: GameContext,
    private readonly scenes: SceneManager,
    private readonly ui: StoryUi,
  ) {
    this.checklist = new Checklist(ui.overlay);
    this.achievements = new Achievements(ui.overlay);
    this.holding = new Holding(ui.overlay);
    this.shift = new ShiftClock(ui.overlay);
    this.career = new Career();
    listenForKonamiCode(() => this.achievements.unlock('konami'));
    warmPortraits();
    this.settings = new Settings(ui.overlay, this.achievements);
  }

  /** From the very beginning: the start screen, then the crawl, then scene 1. */
  start(): void {
    showTitleScreen(this.ui.overlay, this.settings, () => {
      const first = this.scene('vent');
      this.scenes.switchTo(
        new IntroCrawl(this.ctx, this.ui.overlay, () => this.scenes.switchTo(first)),
      );
    });
  }

  /**
   * Straight into a scene (for development): by its number in the story (1 = the Vent)
   * or by name (`office`, `breakroom`...), optionally skipping ahead inside it to a
   * checkpoint (see each scene's script). A side area starts with its parent behind it.
   */
  jumpTo(target: string, checkpoint: string | null = null): void {
    const n = Number(target);
    const id: SceneId | undefined = Number.isInteger(n)
      ? MAIN[Math.max(0, Math.min(MAIN.length - 1, n - 1))]
      : isSceneId(target)
        ? target
        : undefined;
    if (!id) {
      this.start();
      return;
    }
    const main = SIDE_AREAS[id]?.parent ?? id;
    // Skipping ahead: whatever he'd have learned and earned by now.
    const order = MAIN.indexOf(main);
    if (order >= MAIN.indexOf('onboarding')) this.career.stamp('wish');
    if (order >= MAIN.indexOf('office')) this.career.stamp('goal');
    if (order >= MAIN.indexOf('tidepool')) this.career.stamp('SUBMITTED');
    if (order >= MAIN.indexOf('blood')) this.career.stamp('PENDING');
    if (order >= MAIN.indexOf('beach')) this.career.stamp('ESCALATED');
    const day = [...MAIN.slice(0, order + 1)].reverse().find((s) => STARTS_DAY[s] !== undefined);
    if (day) this.shift.startDay(STARTS_DAY[day] ?? 0);
    this.checkpoint = { id, at: checkpoint };
    if (main !== id) this.scene(main);
    this.scenes.switchTo(this.scene(id));
  }

  /** The scene being played, if it's a painted one (for dev tools). */
  get current(): PaintedScene | null {
    const active = this.scenes.active;
    return active instanceof PaintedScene ? active : null;
  }

  /** The live scene for an id, built if it isn't in play yet. */
  private scene(id: SceneId): PaintedScene {
    const existing = this.live.get(id);
    if (existing) return existing;
    const scene = new PaintedScene(this.ctx, {
      spec: SCENES[id],
      pointer: this.ui.pointer,
      overlay: this.ui.overlay,
      checklist: this.checklist,
      achievements: this.achievements,
      holding: this.holding,
      shift: this.shift,
      career: this.career,
      checkpoint: this.checkpoint?.id === id ? this.checkpoint.at : null,
      onExit: () => this.leave(id),
      travel: (to) => this.visit(to),
      onFinishAct: () => this.finishAct(id),
    });
    this.live.set(id, scene);
    return scene;
  }

  /** Walking out of a scene: back to the parent of a side area, or on to the next scene. */
  private leave(id: SceneId): void {
    const side = SIDE_AREAS[id];
    if (side) {
      const parent = this.live.get(side.parent);
      if (!parent) return;
      this.fadeTo(() => {
        // Leave every side area of that parent (one may have led straight into another).
        for (const live of [...this.live.keys()]) {
          if (SIDE_AREAS[live]?.parent === side.parent) this.drop(live);
        }
        parent.returnAt(side.from, side.to);
        return parent;
      });
      return;
    }
    const next = MAIN[MAIN.indexOf(id) + 1];
    if (!next) {
      this.showEndCard();
      return;
    }
    this.fadeTo(() => {
      for (const live of [...this.live.keys()]) this.drop(live);
      this.checklist.hide();
      // A new department starts on the day shift (a new act, on a new day).
      const day = STARTS_DAY[next];
      if (day === undefined) this.shift.set('day');
      else this.shift.startDay(day);
      return this.scene(next);
    });
  }

  /** The act is over (maybe from a side area): on to the scene after its main one. */
  private finishAct(id: SceneId): void {
    this.leave(SIDE_AREAS[id]?.parent ?? id);
  }

  /** Into a side area; the scene it's entered from stays as it is. */
  private visit(to: string): void {
    if (!isSceneId(to)) return;
    this.fadeTo(() => this.scene(to));
  }

  private drop(id: SceneId): void {
    this.live.get(id)?.dispose();
    this.live.delete(id);
  }

  /** Fades to black, swaps scenes while it's dark (building one can take a moment), fades in. */
  private fadeTo(next: () => Scene): void {
    if (this.busy) return;
    this.busy = true;
    const { fade } = this.ui;
    fade.classList.add('on');
    window.setTimeout(() => {
      this.scenes.switchTo(next());
      fade.classList.remove('on');
      this.busy = false;
    }, FADE_MS + 40);
  }

  private showEndCard(): void {
    const card = document.createElement('div');
    card.className = 'end-card';
    card.textContent = 'To be continued...';
    this.ui.overlay.append(card);
  }
}

function isSceneId(id: string): id is SceneId {
  return id in SCENES;
}

/** The old code: up, up, down, down, left, right, left, right, B, A. */
function listenForKonamiCode(onEntered: () => void): void {
  const code = [
    'ArrowUp',
    'ArrowUp',
    'ArrowDown',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'ArrowLeft',
    'ArrowRight',
    'b',
    'a',
  ];
  let at = 0;
  window.addEventListener('keydown', (e) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    at = key === code[at] ? at + 1 : key === code[0] ? 1 : 0;
    if (at === code.length) {
      at = 0;
      onEntered();
    }
  });
}
