import { decalCanvas, type Drawing } from '../render/blob/blob-decals';
import { cursor } from '../ui/cursors';

/** Something on a close-up you can click. */
export interface CloseUpItem {
  id: string;
  /** Shown beside the cursor when hovering. */
  label: string;
  /** Centre of its clickable ellipse, in the close-up's model units (y up). */
  at: readonly [number, number];
  radius: readonly [number, number];
  use(): Promise<void> | void;
}

/** A close look at something: what's on a desk, a notice board, a fridge... */
export interface CloseUpSpec {
  title: string;
  /** Width and height in model units. */
  size: readonly [number, number];
  /** The whole picture, items included, centred on (0, 0), y up. */
  drawing: Drawing;
  items: readonly CloseUpItem[];
}

/** Drawing resolution: canvas pixels per model unit. */
const PX_PER_UNIT = 360;

/**
 * A close-up: a paper card over the scene, showing a pencil drawing of something up close
 * with things on it to click (each usually says something in the dialogue box). "Back",
 * Esc, or a click outside the card closes it; `closed` resolves then.
 */
export class CloseUpView {
  readonly closed: Promise<void>;
  private readonly element: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly label: HTMLElement;
  private using = false;
  private finish: () => void = () => undefined;

  constructor(
    overlay: HTMLElement,
    private readonly spec: CloseUpSpec,
    private readonly talk: { open: () => boolean; advance: () => void },
  ) {
    this.closed = new Promise((resolve) => (this.finish = resolve));
    this.element = document.createElement('div');
    this.element.className = 'closeup';
    const card = document.createElement('div');
    card.className = 'closeup-card';
    const title = document.createElement('h2');
    title.textContent = spec.title;
    this.canvas = decalCanvas(spec.size, spec.drawing, 'shapes', PX_PER_UNIT);
    this.canvas.className = 'closeup-picture';
    this.canvas.style.aspectRatio = `${spec.size[0]} / ${spec.size[1]}`;
    const back = document.createElement('button');
    back.className = 'closeup-back';
    back.type = 'button';
    back.textContent = 'Back';
    this.label = document.createElement('div');
    this.label.className = 'closeup-label';
    this.label.hidden = true;
    card.append(title, this.canvas, back);
    this.element.append(card, this.label);
    // Under the dialogue box, so lines said about things stay readable.
    overlay.prepend(this.element);

    back.addEventListener('click', () => this.close());
    this.element.addEventListener('click', (e) => {
      if (this.talk.open()) this.talk.advance();
      else if (e.target === this.element) this.close();
    });
    this.canvas.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.talk.open()) {
        this.talk.advance();
        return;
      }
      const item = this.itemAt(e);
      if (item && !this.using) void this.use(item);
    });
    this.canvas.addEventListener('pointermove', (e) => this.hover(e));
    this.canvas.addEventListener('pointerleave', () => (this.label.hidden = true));
    window.addEventListener('keydown', this.onKey);
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !this.talk.open() && !this.using) this.close();
  };

  private async use(item: CloseUpItem): Promise<void> {
    this.using = true;
    this.label.hidden = true;
    try {
      await item.use();
    } finally {
      this.using = false;
    }
  }

  private close(): void {
    if (this.using) return;
    window.removeEventListener('keydown', this.onKey);
    this.element.remove();
    this.finish();
  }

  private hover(e: PointerEvent): void {
    const item = this.talk.open() || this.using ? null : this.itemAt(e);
    this.canvas.style.cursor = cursor(item ? 'use' : 'walk');
    this.label.hidden = !item;
    if (!item) return;
    this.label.textContent = item.label;
    this.label.style.transform = `translate(${e.clientX + 18}px, ${e.clientY + 14}px)`;
  }

  /** The item under a pointer event, if any (last listed wins). */
  private itemAt(e: MouseEvent): CloseUpItem | null {
    const rect = this.canvas.getBoundingClientRect();
    const [w, h] = this.spec.size;
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * w;
    const y = (0.5 - (e.clientY - rect.top) / rect.height) * h;
    for (let i = this.spec.items.length - 1; i >= 0; i--) {
      const item = this.spec.items[i];
      if (!item) continue;
      const [cx, cy] = item.at;
      const [rx, ry] = item.radius;
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) return item;
    }
    return null;
  }
}
