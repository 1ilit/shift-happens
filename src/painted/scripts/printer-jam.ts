import { audio } from '../../audio/audio';
import { circle, decalCanvas, ellipse, type DecalPen } from '../../render/blob/blob-decals';
import type { CloseUpSpec } from '../close-up';
import type { SceneApi } from '../scene-api';

/**
 * The knots: a 3 × 3 grid of chromosomes, each tied to its neighbours (across, down, and
 * one diagonal per square). That can always be laid out with no strands crossing, but the
 * knots start scrambled round a circle, so everything's tangled.
 */
const GRID = 3;
const EDGES: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  const at = (col: number, row: number): number => row * GRID + col;
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      if (col + 1 < GRID) out.push([at(col, row), at(col + 1, row)]);
      if (row + 1 < GRID) out.push([at(col, row), at(col, row + 1)]);
      if (col + 1 < GRID && row + 1 < GRID) {
        // Alternating diagonals, for a less regular-looking tangle.
        out.push(
          (col + row) % 2
            ? [at(col + 1, row), at(col, row + 1)]
            : [at(col, row), at(col + 1, row + 1)],
        );
      }
    }
  }
  return out;
})();

const COLORS = [
  '#9246d8',
  '#d8589a',
  '#4a8ad8',
  '#3aa878',
  '#e0903a',
  '#c84a4a',
  '#5a9ac8',
  '#a07ad8',
  '#d8b03a',
] as const;
/** How close (model units) a press must be to grab a knot. */
const GRAB = 0.1;
/** Where knots may be dragged: inside the card, clear of its edges. */
const BOUNDS = { x: 1.08, y: 0.58 } as const;
const PX_PER_UNIT = 360;

interface Knot {
  x: number;
  y: number;
  color: string;
}

/**
 * The paper jam, up close: the printer is a cell stuck halfway through dividing, and the
 * "paper" is its chromosomes, knotted together by stretchy strands. Drag the knots around
 * until no two strands cross; then the tangle goes slack and the jam pops loose. Crossed
 * strands show red and wobble. (There's also a power button, for tradition.)
 */
export function printerJamCloseUp(api: SceneApi): { spec: CloseUpSpec; isFixed: () => boolean } {
  const narrate = (...lines: readonly string[]): Promise<void> =>
    api.say(lines.map((text) => ({ who: 'narrator' as const, text })));
  const knots = scrambledKnots();
  const sprites = new Map<string, HTMLCanvasElement>(
    COLORS.map((color) => [color, knotSprite(color)]),
  );
  let held: Knot | null = null;
  let solved = false;
  let powerCycles = 0;
  let close: () => void = () => undefined;

  const knotAt = (x: number, y: number): Knot | null => {
    let best: Knot | null = null;
    let bestD = GRAB;
    for (const k of knots) {
      const d = Math.hypot(k.x - x, k.y - y);
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    return best;
  };

  const finish = async (): Promise<void> => {
    await new Promise((resolve) => window.setTimeout(resolve, 600));
    await narrate('The last strand comes free. The whole knot goes slack.', '*ka-chunk*');
    close();
  };

  const spec: CloseUpSpec = {
    title: 'The printer: PAPER JAM',
    size: [2.4, 1.5],
    drawing: drawPrinter,
    onOpen: (view) => (close = () => view.close()),
    animate: (ctx, _dt, time) => {
      const crossed = crossedEdges(knots);
      EDGES.forEach(([a, b], i) => {
        const ka = knots[a];
        const kb = knots[b];
        if (ka && kb) drawStrand(ctx, ka, kb, !solved && crossed.has(i), time, i);
      });
      for (const k of knots) place(ctx, sprites.get(k.color), k.x, k.y, k === held ? 0.3 : 0.25);
      drawCounter(ctx, crossed.size);
      if (!solved && crossed.size === 0 && !held) {
        solved = true;
        audio.play('solve');
        void finish();
      }
    },
    drag: {
      canGrab: (x, y) => (!solved && knotAt(x, y) ? 'Chromosome knot' : null),
      down: (x, y) => {
        held = solved ? null : knotAt(x, y);
        if (held) audio.play('grab');
        return held !== null;
      },
      move: (x, y) => {
        if (!held) return;
        held.x = Math.max(-BOUNDS.x, Math.min(BOUNDS.x, x));
        held.y = Math.max(-BOUNDS.y, Math.min(BOUNDS.y, y));
      },
      up: () => {
        if (held) audio.play('grab', { pitch: 0.75 });
        held = null;
      },
    },
    items: [
      {
        id: 'power',
        label: 'Power button',
        at: [1.0, 0.62],
        radius: [0.1, 0.1],
        use: () => {
          powerCycles++;
          return narrate(
            ...(powerCycles === 1
              ? [
                  'Have you tried turning it off and on again?',
                  'You turn it off. You turn it on again.',
                  'It is still jammed. It is always chromosomes.',
                ]
              : ['Off. On. Still chromosomes.']),
          );
        },
      },
      {
        id: 'jam-sign',
        label: 'Error light',
        at: [0, 0.66],
        radius: [0.3, 0.06],
        use: () =>
          narrate(
            'PAPER JAM. The "paper" is chromosomes, all knotted up. It is always chromosomes.',
            'Drag the knots around until no two strands cross. The red ones are crossed.',
          ),
      },
    ],
  };
  return { spec, isFixed: () => solved };
}

/** The knots, scrambled round an oval (made sure to start properly tangled). */
function scrambledKnots(): Knot[] {
  let seed = 11;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const count = GRID * GRID;
  let knots: Knot[] = [];
  for (let attempt = 0; attempt < 30; attempt++) {
    const order = Array.from({ length: count }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j] ?? 0, order[i] ?? 0];
    }
    knots = order.map((slot, i) => {
      const a = (slot / count) * Math.PI * 2 + 0.3;
      return { x: Math.cos(a) * 0.82, y: Math.sin(a) * 0.44, color: COLORS[i] ?? '#888' };
    });
    if (crossedEdges(knots).size >= 10) break;
  }
  return knots;
}

/** Which strands cross another (by index); strands that share a knot don't count. */
function crossedEdges(knots: readonly Knot[]): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < EDGES.length; i++) {
    for (let j = i + 1; j < EDGES.length; j++) {
      const e1 = EDGES[i];
      const e2 = EDGES[j];
      if (!e1 || !e2) continue;
      if (e1[0] === e2[0] || e1[0] === e2[1] || e1[1] === e2[0] || e1[1] === e2[1]) continue;
      const a = knots[e1[0]];
      const b = knots[e1[1]];
      const c = knots[e2[0]];
      const d = knots[e2[1]];
      if (a && b && c && d && segmentsCross(a, b, c, d)) {
        out.add(i);
        out.add(j);
      }
    }
  }
  return out;
}

function segmentsCross(a: Knot, b: Knot, c: Knot, d: Knot): boolean {
  const side = (p: Knot, q: Knot, r: Knot): number =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return side(c, d, a) * side(c, d, b) < 0 && side(a, b, c) * side(a, b, d) < 0;
}

/** A strand between two knots: red and wobbling while it's crossed, calm once it's free. */
function drawStrand(
  ctx: CanvasRenderingContext2D,
  a: Knot,
  b: Knot,
  crossed: boolean,
  time: number,
  index: number,
): void {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const wobble = crossed ? Math.sin(time * 5 + index) * 0.025 : 0;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = crossed ? '#d0505a' : '#241d2c';
  ctx.lineWidth = (crossed ? 4 : 3) / PX_PER_UNIT;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(
    (a.x + b.x) / 2 - ((b.y - a.y) / len) * wobble,
    (a.y + b.y) / 2 + ((b.x - a.x) / len) * wobble,
    b.x,
    b.y,
  );
  ctx.stroke();
  ctx.restore();
}

/** How many strands are still tangled, in handwriting in the corner. */
function drawCounter(ctx: CanvasRenderingContext2D, crossings: number): void {
  ctx.save();
  ctx.scale(1, -1);
  ctx.fillStyle = crossings ? '#a03a44' : '#2f7a3a';
  ctx.font = "700 0.075px 'Gaegu', 'Comic Sans MS', cursive";
  ctx.textBaseline = 'middle';
  ctx.fillText(crossings ? `Tangled strands: ${crossings}` : 'Untangled!', -1.12, 0.66);
  ctx.restore();
}

/** Draws a pencilled sprite centred at (x, y), `size` model units across (y up). */
function place(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement | undefined,
  x: number,
  y: number,
  size: number,
): void {
  if (!image) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, -1);
  ctx.drawImage(image, -size / 2, -size / 2, size, size);
  ctx.restore();
}

/** A knot: a chromosome X, drawn in pencil. */
function knotSprite(color: string): HTMLCanvasElement {
  return decalCanvas(
    0.3,
    (pen) => {
      pen.solid(ellipse(0, 0, 0.1, 0.03, 0.6), color);
      pen.solid(ellipse(0, 0, 0.1, 0.03, -0.6), color);
      pen.solid(circle(0, 0, 0.024), '#f3eee2');
    },
    'shapes',
    PX_PER_UNIT,
  );
}

/** The still part: the pinched cell behind the tangle, the error light, the power button. */
function drawPrinter(pen: DecalPen): void {
  pen.solid(rect(0, 0, 2.4, 1.5), '#cfc6b8', false);
  const body = new Path2D();
  body.ellipse(-0.42, 0, 0.66, 0.56, 0, 0, Math.PI * 2);
  // The second lobe on its own (no joining line between the two outlines).
  body.moveTo(1.08, 0);
  body.ellipse(0.42, 0, 0.66, 0.56, 0, 0, Math.PI * 2);
  pen.solid(body, '#e0d4be');
  pen.solid(ellipse(-0.42, 0, 0.59, 0.49), '#ebe1cc', false);
  pen.solid(ellipse(0.42, 0, 0.59, 0.49), '#ebe1cc', false);
  pen.solid(rect(0, 0.66, 0.6, 0.11), '#f08a7a');
  pen.text('PAPER JAM', 0, 0.66, 0.065);
  pen.solid(circle(1.0, 0.62, 0.075), '#8a8478');
  const power = new Path2D();
  power.arc(1.0, 0.62, 0.038, Math.PI * 0.65, Math.PI * 2.35);
  power.moveTo(1.0, 0.665);
  power.lineTo(1.0, 0.62);
  pen.line(power, 2.4);
}

function rect(cx: number, cy: number, w: number, h: number): Path2D {
  const p = new Path2D();
  p.rect(cx - w / 2, cy - h / 2, w, h);
  return p;
}
