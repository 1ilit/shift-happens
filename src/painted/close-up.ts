import { decalCanvas, type Drawing } from '../render/blob/blob-decals';
import { cursor } from '../ui/cursors';

/** Something on a close-up you can click. */
export interface CloseUpItem {
  id: string;
  /** Shown beside the cursor when hovering. */
  label: string;
  /** Centre of its clickable ellipse, in the close-up's model units (y up); may move. */
  at: readonly [number, number] | (() => readonly [number, number]);
  radius: readonly [number, number];
  /** Unclickable while this returns false. */
  active?: () => boolean;
  /** What happens; the view can be redrawn (if the picture changed) or closed. */
  use(view: CloseUpHandle): Promise<void> | void;
}

/** What an item can do to the close-up it's in. */
export interface CloseUpHandle {
  /** Draws the picture again (it reads whatever state it depends on). */
  redraw(): void;
  close(): void;
}

/** A close look at something: what's on a desk, a notice board, a fridge... */
export interface CloseUpSpec {
  title: string;
  /** Width and height in model units. */
  size: readonly [number, number];
  /** The whole picture, items included, centred on (0, 0), y up. */
  drawing: Drawing;
  items: readonly CloseUpItem[];
  /**
   * For close-ups with moving parts: called every frame to draw on a clear layer over the
   * picture, in model units (y up). `dt` and `time` are in seconds.
   */
  animate?: (ctx: CanvasRenderingContext2D, dt: number, time: number) => void;
  /**
   * For close-ups you drag things around in. `down` gets a press (model units) and says
   * whether it grabbed something; if so, `move` and `up` follow until it's let go.
   */
  /** Called once it's open, with a handle (to close it from a puzzle, say). */
  onOpen?: (view: CloseUpHandle) => void;
  /** Called once it's closed (however that happened). */
  onClose?: () => void;
  /** Keys pressed while it's open (Escape still closes it). */
  key?: (e: KeyboardEvent) => void;
  /** Hide the pointer (the minigame draws its own, like a mallet). */
  hideCursor?: boolean;
  drag?: {
    /** Something grabbable here? (For the hover cursor and label.) */
    canGrab?(x: number, y: number): string | null;
    down(x: number, y: number): boolean;
    move(x: number, y: number): void;
    up(): void;
  };
}

/**
 * Drawing resolution: canvas pixels per model unit. A close-up card shows at around 360
 * CSS pixels per unit, so on a sharp (high-DPI) screen it's drawn at twice that, or the
 * pencil grain and lettering get stretched and soft.
 */
const PX_PER_UNIT = Math.round(360 * Math.min(2, Math.max(1, window.devicePixelRatio || 1)));

/**
 * A close-up: a paper card over the scene, showing a pencil drawing of something up close
 * with things on it to click (each usually says something in the dialogue box). "Back",
 * Esc, or a click outside the card closes it; `closed` resolves then.
 */
export class CloseUpView {
  readonly closed: Promise<void>;
  private readonly element: HTMLElement;
  private canvas: HTMLCanvasElement;
  private readonly stage: HTMLElement;
  private readonly label: HTMLElement;
  private frame = 0;
  /** True while something is being dragged (or was just let go), so it isn't also a click. */
  private dragging = false;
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
    // The picture, and (for moving parts) a clear layer over it; clicks land on the stage.
    this.stage = document.createElement('div');
    this.stage.className = 'closeup-stage';
    this.stage.append(this.canvas);
    if (spec.animate) this.startAnimating(spec.animate);
    const back = document.createElement('button');
    back.className = 'closeup-back';
    back.type = 'button';
    back.textContent = 'Back';
    this.label = document.createElement('div');
    this.label.className = 'closeup-label';
    this.label.hidden = true;
    card.append(title, this.stage, back);
    this.element.append(card, this.label);
    // Under the dialogue box, so lines said about things stay readable.
    overlay.prepend(this.element);

    back.addEventListener('click', () => this.close());
    this.element.addEventListener('click', (e) => {
      if (this.talk.open()) this.talk.advance();
      else if (e.target === this.element) this.close();
    });
    if (spec.drag) this.enableDragging(spec.drag);
    this.stage.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.dragging) {
        this.dragging = false;
        return;
      }
      if (this.talk.open()) {
        this.talk.advance();
        return;
      }
      const item = this.itemAt(e);
      if (item && !this.using) void this.use(item);
    });
    this.stage.addEventListener('pointermove', (e) => this.hover(e));
    this.stage.addEventListener('pointerleave', () => (this.label.hidden = true));
    window.addEventListener('keydown', this.onKey);
    spec.onOpen?.({ redraw: () => this.redraw(), close: () => this.close() });
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && !this.talk.open() && !this.using) this.close();
    else this.spec.key?.(e);
  };

  private async use(item: CloseUpItem): Promise<void> {
    this.using = true;
    this.label.hidden = true;
    try {
      await item.use({
        redraw: () => this.redraw(),
        close: () => {
          this.using = false;
          this.close();
        },
      });
    } finally {
      this.using = false;
    }
  }

  private redraw(): void {
    const next = decalCanvas(this.spec.size, this.spec.drawing, 'shapes', PX_PER_UNIT);
    const ctx = this.canvas.getContext('2d');
    ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx?.drawImage(next, 0, 0);
  }

  /** Presses that grab something turn into drags; everything else stays a click. */
  private enableDragging(drag: NonNullable<CloseUpSpec['drag']>): void {
    this.stage.style.touchAction = 'none';
    this.stage.addEventListener('pointerdown', (e) => {
      if (this.talk.open() || this.using) return;
      const [x, y] = this.toModel(e);
      if (!drag.down(x, y)) return;
      this.dragging = true;
      try {
        this.stage.setPointerCapture(e.pointerId);
      } catch {
        // Some pointers can't be captured; the drag still works while over the picture.
      }
      const move = (ev: PointerEvent): void => {
        const [mx, my] = this.toModel(ev);
        drag.move(mx, my);
      };
      const up = (): void => {
        drag.up();
        this.stage.removeEventListener('pointermove', move);
        this.stage.removeEventListener('pointerup', up);
        this.stage.removeEventListener('pointercancel', up);
        // The click that follows the release is part of the drag; let it through after.
        window.setTimeout(() => (this.dragging = false), 0);
      };
      this.stage.addEventListener('pointermove', move);
      this.stage.addEventListener('pointerup', up);
      this.stage.addEventListener('pointercancel', up);
    });
  }

  /** A pointer position in the close-up's model units (y up). */
  private toModel(e: MouseEvent): [number, number] {
    const rect = this.canvas.getBoundingClientRect();
    const [w, h] = this.spec.size;
    return [
      ((e.clientX - rect.left) / rect.width - 0.5) * w,
      (0.5 - (e.clientY - rect.top) / rect.height) * h,
    ];
  }

  /** Runs the moving parts on a layer over the picture until the close-up closes. */
  private startAnimating(
    animate: (ctx: CanvasRenderingContext2D, dt: number, time: number) => void,
  ): void {
    const layer = document.createElement('canvas');
    layer.className = 'closeup-anim';
    layer.width = this.canvas.width;
    layer.height = this.canvas.height;
    this.stage.append(layer);
    const ctx = layer.getContext('2d');
    if (!ctx) return;
    let last = performance.now();
    const start = last;
    const tick = (now: number): void => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, layer.width, layer.height);
      ctx.setTransform(PX_PER_UNIT, 0, 0, -PX_PER_UNIT, layer.width / 2, layer.height / 2);
      animate(ctx, dt, (now - start) / 1000);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  }

  private close(): void {
    if (this.using) return;
    cancelAnimationFrame(this.frame);
    window.removeEventListener('keydown', this.onKey);
    this.element.remove();
    this.spec.onClose?.();
    this.finish();
  }

  private hover(e: PointerEvent): void {
    const busy = this.talk.open() || this.using;
    const item = busy ? null : this.itemAt(e);
    const grab =
      busy || this.dragging ? null : (this.spec.drag?.canGrab?.(...this.toModel(e)) ?? null);
    const label = item?.label ?? grab;
    this.stage.style.cursor =
      this.spec.hideCursor && !busy ? 'none' : cursor(label ? 'use' : 'walk');
    this.label.hidden = !label;
    if (!label) return;
    this.label.textContent = label;
    this.label.style.transform = `translate(${e.clientX + 18}px, ${e.clientY + 14}px)`;
  }

  /** The item under a pointer event, if any (last listed wins). */
  private itemAt(e: MouseEvent): CloseUpItem | null {
    const [x, y] = this.toModel(e);
    for (let i = this.spec.items.length - 1; i >= 0; i--) {
      const item = this.spec.items[i];
      if (!item || (item.active && !item.active())) continue;
      const [cx, cy] = typeof item.at === 'function' ? item.at() : item.at;
      const [rx, ry] = item.radius;
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) return item;
    }
    return null;
  }
}
