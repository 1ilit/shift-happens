import { Color } from 'three';
import type { Scene } from '../core/scene';
import type { CampaignStep } from '../data/campaign';
import type { SaveData } from '../game/save';
import type { GameContext } from '../game-context';
import { Menu, type MenuItem } from '../ui/menu';

const BACKGROUND = 0x120f1c;

export interface TitleActions {
  newGame(): void;
  continueGame(step: number): void;
  playStep(step: number): void;
}

/** Title screen with Continue / New game / Chapters. Chapters list everything reached so far. */
export class TitleScene implements Scene {
  private menu: Menu | null = null;

  constructor(
    private readonly ctx: GameContext,
    private readonly overlay: HTMLElement,
    private readonly campaign: readonly CampaignStep[],
    private readonly save: SaveData | null,
    private readonly actions: TitleActions,
    /** Dev builds unlock every chapter. */
    private readonly unlockAll: boolean,
  ) {}

  enter(): void {
    this.ctx.renderer.scene.background = new Color(BACKGROUND);
    this.showMain();
  }

  exit(): void {
    this.menu?.dispose();
  }

  update(): void {
    this.menu?.handleInput(this.ctx.input);
  }

  render(): void {
    this.ctx.renderer.render();
  }

  private show(menu: Menu): void {
    this.menu?.dispose();
    this.menu = menu;
    this.overlay.append(menu.element);
  }

  private showMain(): void {
    const save = this.save;
    const items: MenuItem[] = [];
    if (save) {
      items.push({
        label: 'Continue',
        detail: this.campaign[save.step]?.label ?? '',
        onSelect: () => this.actions.continueGame(save.step),
      });
    }
    items.push(
      { label: 'New game', onSelect: () => this.actions.newGame() },
      {
        label: 'Chapters',
        disabled: !save && !this.unlockAll,
        onSelect: () => this.showChapters(),
      },
    );
    this.show(
      new Menu(items, {
        title: 'Shift Happens',
        subtitle: 'A shape-shifting microbe climbs the corporate ladder of life.',
        footer: 'GitHub Game Off 2026 · W/S or arrows to choose · Enter or Space to select',
        className: 'menu-title-screen',
      }),
    );
  }

  private showChapters(): void {
    const furthest = this.unlockAll ? this.campaign.length - 1 : (this.save?.furthest ?? 0);
    const items: MenuItem[] = this.campaign.map((step, i) => ({
      label: step.label,
      detail: step.kind === 'chapter' ? 'play' : 'cutscene',
      disabled: i > furthest,
      onSelect: () => this.actions.playStep(i),
    }));
    items.push({ label: 'Back', onSelect: () => this.showMain() });
    this.show(new Menu(items, { title: 'Chapters', className: 'menu-chapters' }));
  }
}
