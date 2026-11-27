import { audio } from '../../audio/audio';
import { circle, type DecalPen } from '../../render/blob/blob-decals';
import type { CloseUpSpec } from '../close-up';
import type { SceneApi } from '../scene-api';
import { plate, rect, write } from './draw';

/** The leaf's minigames: plumbing the xylem through to Green Energy, and catching CO₂. */

const SIZE = [2.0, 1.36] as const;

// ---- Plumbing the xylem ----

/** The pipe grid: columns, rows, and each tile's size (model units). */
const COLS = 7;
const ROWS = 5;
const TILE = 0.17;
/** Pipe sizes were drawn for 0.2 tiles; this scales them. */
const K = TILE / 0.2;
/** The grid's top-left corner: centred in the gap between the xylem (-0.75) and the tank (0.67). */
const GRID_X = (-0.75 + 0.67) / 2 - (COLS * TILE) / 2;
const GRID_Y = 0.41;
/** Openings, as bits: north, east, south, west (row 0 is the top). */
const N = 1;
const E = 2;
const S = 4;
const W = 8;
const DIRS = [
  { bit: N, dc: 0, dr: -1, back: S },
  { bit: E, dc: 1, dr: 0, back: W },
  { bit: S, dc: 0, dr: 1, back: N },
  { bit: W, dc: -1, dr: 0, back: E },
] as const;
/** Water comes in from the xylem on the left of the bottom row; leaves on the right of the top. */
const IN = { c: 0, r: ROWS - 1 } as const;
const OUT = { c: COLS - 1, r: 0 } as const;

interface Pipe {
  /** Its openings, unturned. */
  base: number;
  /** Quarter turns clockwise. */
  turns: number;
  /** Where it's drawn (radians, catching up with `turns`). */
  shown: number;
}

/** Openings after `turns` quarter turns clockwise. */
function turn(mask: number, turns: number): number {
  let m = mask;
  for (let k = 0; k < (turns & 3); k++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
}

/** A path through the grid from the inlet to the outlet, wandering a bit. */
function wander(): { c: number; r: number }[] {
  for (;;) {
    const path: { c: number; r: number }[] = [{ c: IN.c, r: IN.r }];
    const seen = new Set([`${IN.c},${IN.r}`]);
    for (let step = 0; step < 40; step++) {
      const at = path[path.length - 1];
      if (!at) break;
      if (at.c === OUT.c && at.r === OUT.r) break;
      const next = DIRS.map((d) => ({ c: at.c + d.dc, r: at.r + d.dr })).filter(
        (p) => p.c >= 0 && p.c < COLS && p.r >= 0 && p.r < ROWS && !seen.has(`${p.c},${p.r}`),
      );
      const pick = next[Math.floor(Math.random() * next.length)];
      if (!pick) break;
      path.push(pick);
      seen.add(`${pick.c},${pick.r}`);
    }
    const end = path[path.length - 1];
    if (end?.c === OUT.c && end.r === OUT.r && path.length >= 15) return path;
  }
}

/** A grid with one sure way through, the rest filled with odd pipes, all spun at random. */
function layPipes(): { grid: Pipe[]; route: number[] } {
  const grid: Pipe[] = [];
  for (let k = 0; k < COLS * ROWS; k++) {
    const roll = Math.random();
    // Plenty of tees: they leak water off down the wrong ways and make it look closer than it is.
    const base = roll < 0.3 ? N | S : roll < 0.7 ? N | E : N | E | S;
    grid.push({ base, turns: 0, shown: 0 });
  }
  const path = wander();
  path.forEach((p, i) => {
    let mask = 0;
    for (const q of [path[i - 1], path[i + 1]]) {
      if (!q) continue;
      const d = DIRS.find((d) => p.c + d.dc === q.c && p.r + d.dr === q.r);
      if (d) mask |= d.bit;
    }
    if (i === 0) mask |= W;
    if (i === path.length - 1) mask |= E;
    const cell = grid[p.r * COLS + p.c];
    if (cell) cell.base = mask;
  });
  do {
    for (const p of grid) {
      p.turns = Math.floor(Math.random() * 4);
      p.shown = p.turns * (Math.PI / 2);
    }
  } while (flow(grid).has(OUT.r * COLS + OUT.c));
  return { grid, route: path.map((p) => p.r * COLS + p.c) };
}

/** Which tiles the water reaches, from the inlet. */
function flow(grid: readonly Pipe[]): Set<number> {
  const wet = new Set<number>();
  const start = grid[IN.r * COLS + IN.c];
  if (!start || !(turn(start.base, start.turns) & W)) return wet;
  const queue = [IN.r * COLS + IN.c];
  wet.add(queue[0] ?? 0);
  while (queue.length) {
    const i = queue.shift() ?? 0;
    const here = grid[i];
    if (!here) continue;
    const mask = turn(here.base, here.turns);
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    for (const d of DIRS) {
      if (!(mask & d.bit)) continue;
      const [nc, nr] = [c + d.dc, r + d.dr];
      if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
      const j = nr * COLS + nc;
      const there = grid[j];
      if (!there || wet.has(j) || !(turn(there.base, there.turns) & d.back)) continue;
      wet.add(j);
      queue.push(j);
    }
  }
  return wet;
}

const tileAt = (x: number, y: number): number | null => {
  const c = Math.floor((x - GRID_X) / TILE);
  const r = Math.floor((GRID_Y - y) / TILE);
  return c >= 0 && c < COLS && r >= 0 && r < ROWS ? r * COLS + c : null;
};

/**
 * Plumbing the xylem through to Green Energy: a grid of pipe pieces (the xylem's vessel
 * elements, stacked end to end) between the xylem on the left and Green Energy's tank on
 * the right. Click a piece to turn it a quarter; the water runs as far as the pipes join
 * up, and once there's a way all through, Green Energy's tank fills.
 */
export function xylemTapCloseUp(): { spec: CloseUpSpec; opened: () => boolean } {
  const { grid, route } = layPipes();
  let wet = flow(grid);
  let opened = false;
  let turns = 0;
  /** How full Green Energy's tank is, once the water's through (0 to 1). */
  let fill = 0;
  let close: () => void = () => undefined;

  const finish = (): void => {
    opened = true;
    audio.play('solve');
    audio.play('slurp', { pitch: 0.6 });
    window.setTimeout(() => close(), 2400);
  };

  const spec: CloseUpSpec = {
    title: 'The xylem plumbing',
    size: SIZE,
    drawing: drawPlumbing,
    onOpen: (view) => (close = () => view.close()),
    animate: (ctx, dt, t) => {
      grid.forEach((p, i) => {
        const target = p.turns * (Math.PI / 2);
        p.shown += (target - p.shown) * Math.min(1, dt * 16);
        const c = i % COLS;
        const r = Math.floor(i / COLS);
        drawPipe(ctx, GRID_X + (c + 0.5) * TILE, GRID_Y - (r + 0.5) * TILE, p, wet.has(i), t);
      });
      // The inlet from the xylem (always full), and the outlet into Green Energy's tank.
      const inY = GRID_Y - (IN.r + 0.5) * TILE;
      const outY = GRID_Y - (OUT.r + 0.5) * TILE;
      const tankLeft = TANK.x - TANK.w / 2;
      drawStub(ctx, [-0.75, inY], [GRID_X + 0.006, inY], true);
      drawStub(ctx, [GRID_X + COLS * TILE - 0.006, outY], [tankLeft, outY], opened);
      if (opened) fill = Math.min(1, fill + dt / 1.6);
      drawTank(ctx, fill, t);
      drawFlange(ctx, tankLeft - 0.012, outY);
      plate(ctx, 0, -0.6, 1.5, 0.1);
      write(
        ctx,
        opened
          ? "Water's through! Green Energy's back in business."
          : turns === 0
            ? 'click a pipe to turn it: join the xylem up to Green Energy'
            : 'keep going: the water runs as far as the pipes join up',
        0,
        -0.605,
        0.05,
      );
    },
    drag: {
      canGrab: (x, y) => (opened || tileAt(x, y) === null ? null : 'Turn'),
      down: (x, y) => {
        if (opened) return false;
        const i = tileAt(x, y);
        const p = i === null ? undefined : grid[i];
        if (!p) return false;
        p.turns++;
        turns++;
        audio.play('click', { pitch: 0.8 + Math.random() * 0.3, volume: 0.6 });
        const before = wet.size;
        wet = flow(grid);
        if (wet.size > before) audio.play('drip', { pitch: 1 + wet.size * 0.05, volume: 0.5 });
        if (wet.has(OUT.r * COLS + OUT.c) && grid[OUT.r * COLS + OUT.c]) {
          const last = grid[OUT.r * COLS + OUT.c];
          if (last && turn(last.base, last.turns) & E) finish();
        }
        return false;
      },
      move: () => undefined,
      up: () => undefined,
    },
    items: [],
  };
  // Development: the grid and the click handler, so a test can play it.
  if (import.meta.env.DEV) {
    Object.assign(window, {
      __pipes: {
        grid,
        click: (i: number) =>
          spec.drag?.down(
            GRID_X + ((i % COLS) + 0.5) * TILE,
            GRID_Y - (Math.floor(i / COLS) + 0.5) * TILE,
          ),
        wet: () => [...wet],
        opened: () => opened,
        /** Turns the sure route all but its last piece the right way. */
        cheat: () => {
          for (const i of route.slice(0, -1)) {
            const p = grid[i];
            if (p) p.turns = 4;
          }
          return route[route.length - 1];
        },
      },
    });
  }
  return { spec, opened: () => opened };
}

/** Where each opening points, as a unit vector (the canvas is y-up). */
const ARMS = [
  [N, 0, 1],
  [E, 1, 0],
  [S, 0, -1],
  [W, -1, 0],
] as const;

/** The pipe's centre line in one tile, unturned: bends are square corners, tees have a stub. */
function pipeShape(mask: number): Path2D {
  const h = TILE / 2;
  const open = ARMS.filter(([bit]) => mask & bit);
  const path = new Path2D();
  const [a, b] = open;
  if (open.length === 2 && a && b && a[1] !== -b[1] && a[2] !== -b[2]) {
    // A bend: a square corner, just softened at the elbow.
    path.moveTo(a[1] * h, a[2] * h);
    path.arcTo(0, 0, b[1] * h, b[2] * h, 0.012 * K);
    path.lineTo(b[1] * h, b[2] * h);
    return path;
  }
  for (const [, dx, dy] of open) {
    path.moveTo(0, 0);
    path.lineTo(dx * h, dy * h);
  }
  return path;
}

/**
 * One pipe piece on its tile: a little rounded paper tile, a brass pipe with couplings at
 * its ends, and water running through it (bubbles and all) once it's connected.
 */
function drawPipe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  p: Pipe,
  wet: boolean,
  t: number,
): void {
  const h = TILE / 2;
  const g = 0.007;
  ctx.save();
  ctx.translate(x, y);
  // The tile.
  const shade = ctx.createLinearGradient(0, h, 0, -h);
  shade.addColorStop(0, wet ? '#eef9fb' : '#fbf5e6');
  shade.addColorStop(1, wet ? '#cfe9f0' : '#eadfc4');
  ctx.fillStyle = shade;
  ctx.strokeStyle = 'rgba(36, 29, 44, 0.55)';
  ctx.lineWidth = 0.005;
  ctx.beginPath();
  ctx.roundRect(-h + g, -h + g, TILE - g * 2, TILE - g * 2, 0.024);
  ctx.fill();
  ctx.stroke();
  // A pencil glint along its top edge.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 0.006;
  ctx.beginPath();
  ctx.moveTo(-h + 0.035, h - 0.018);
  ctx.lineTo(h - 0.035, h - 0.018);
  ctx.stroke();

  // The pipe (the canvas is y-up, so a clockwise turn is a negative angle).
  ctx.rotate(-p.shown);
  const shape = pipeShape(p.base);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  const stroke = (width: number, color: string): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(shape);
  };
  stroke(0.062 * K, '#241d2c');
  stroke(0.048 * K, '#d9b25e');
  stroke(0.026 * K, wet ? '#4ea6d2' : '#9c7838');
  if (wet) {
    // Bubbles riding along with the water.
    ctx.save();
    ctx.setLineDash([0.008 * K, 0.032 * K]);
    ctx.lineDashOffset = -t * 0.12;
    ctx.lineCap = 'round';
    stroke(0.01 * K, 'rgba(255, 255, 255, 0.85)');
    ctx.restore();
  }
  // Brass couplings where each end meets the next tile.
  for (const [bit, dx, dy] of ARMS) {
    if (!(p.base & bit)) continue;
    ctx.save();
    ctx.translate(dx * (h - 0.016 * K), dy * (h - 0.016 * K));
    ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = '#ecd08a';
    ctx.strokeStyle = '#241d2c';
    ctx.lineWidth = 0.005;
    ctx.beginPath();
    ctx.roundRect(-0.011 * K, -0.04 * K, 0.022 * K, 0.08 * K, 0.006);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // A tee has a hub where its three ends meet.
  if (ARMS.filter(([bit]) => p.base & bit).length > 2) {
    ctx.fillStyle = '#ecd08a';
    ctx.strokeStyle = '#241d2c';
    ctx.lineWidth = 0.005;
    ctx.beginPath();
    ctx.arc(0, 0, 0.03 * K, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = wet ? '#4ea6d2' : '#9c7838';
    ctx.beginPath();
    ctx.arc(0, 0, 0.012 * K, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** A short straight pipe between two points: the inlet and the outlet. */
function drawStub(
  ctx: CanvasRenderingContext2D,
  [x0, y0]: readonly [number, number],
  [x1, y1]: readonly [number, number],
  wet: boolean,
): void {
  ctx.save();
  ctx.lineCap = 'butt';
  for (const [width, color] of [
    [0.062 * K, '#241d2c'],
    [0.048 * K, '#d9b25e'],
    [0.026 * K, wet ? '#4ea6d2' : '#9c7838'],
  ] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/** A brass flange where the pipe meets the tank, across the pipe at (x, y). */
function drawFlange(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#ecd08a';
  ctx.strokeStyle = '#241d2c';
  ctx.lineWidth = 0.005;
  ctx.beginPath();
  ctx.roundRect(-0.012, -0.042 * K, 0.024, 0.084 * K, 0.006);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Green Energy's water tank, on the right: the outlet pipe fills it. */
const TANK = { x: 0.8, top: 0.37, bottom: -0.36, w: 0.26 } as const;

/** The tank: glass between brass bands, with a level gauge, filling (0 to 1) once the water's through. */
function drawTank(ctx: CanvasRenderingContext2D, fill: number, t: number): void {
  const { x, top, bottom, w } = TANK;
  const h = top - bottom;
  ctx.save();
  ctx.strokeStyle = '#241d2c';
  ctx.lineWidth = 0.007;
  const glass = new Path2D();
  glass.roundRect(x - w / 2, bottom, w, h, 0.03);
  ctx.fillStyle = 'rgba(236, 248, 250, 0.85)';
  ctx.fill(glass);
  if (fill > 0) {
    ctx.save();
    ctx.clip(glass);
    const level = bottom + (h - 0.03) * fill;
    ctx.fillStyle = '#7cc4d8';
    ctx.beginPath();
    ctx.moveTo(x - w / 2, bottom);
    for (let k = 0; k <= 10; k++)
      ctx.lineTo(x - w / 2 + (w * k) / 10, level + Math.sin(t * 6 + k) * 0.006 * fill);
    ctx.lineTo(x + w / 2, bottom);
    ctx.fill();
    ctx.restore();
  }
  // A shine down the glass.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 0.01;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 0.03, top - 0.05);
  ctx.lineTo(x - w / 2 + 0.03, bottom + 0.06);
  ctx.stroke();
  ctx.strokeStyle = '#241d2c';
  ctx.lineWidth = 0.007;
  ctx.stroke(glass);
  // Level marks up the right side.
  ctx.lineWidth = 0.004;
  for (let k = 1; k < 5; k++) {
    const my = bottom + (h * k) / 5;
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - 0.035, my);
    ctx.lineTo(x + w / 2 - 0.012, my);
    ctx.stroke();
  }
  // Brass bands, top and bottom.
  ctx.fillStyle = '#d9b25e';
  ctx.lineWidth = 0.006;
  for (const by of [top, bottom]) {
    ctx.beginPath();
    ctx.roundRect(x - w / 2 - 0.012, by - 0.016, w + 0.024, 0.032, 0.01);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  write(ctx, 'H₂O', x - 0.01, (top + bottom) / 2, 0.05, fill > 0.5 ? '#ffffff' : '#6a8aa0');
}

/** The wall behind: the xylem up the left, and a wooden tray for the pipes. */
function drawPlumbing(pen: DecalPen): void {
  pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#cfe5b0', false);
  // The xylem: a tall blue tube up the left.
  pen.solid(rect(-0.85, 0, 0.2, SIZE[1] + 0.1), '#8cc8dc');
  pen.text('XYLEM ↑', -0.85, 0.52, 0.05, 'center', 0.17);
  // The tray the pipe pieces sit in.
  const tray = new Path2D();
  tray.roundRect(
    GRID_X - 0.025,
    GRID_Y - ROWS * TILE - 0.025,
    COLS * TILE + 0.05,
    ROWS * TILE + 0.05,
    0.04,
  );
  pen.solid(tray, '#a8835a');
}

// ---- Catching CO₂ ----

/** CO₂ needed to fill the jar, and the seconds you get to do it in. */
const NEEDED = 10;
const TIME_LIMIT = 15;

/**
 * What's in the air pocket, roughly as it is in real air: mostly nitrogen (78% of the
 * air, and no use to a leaf at all), the O₂ the leaf breathes out, water vapour it
 * sweats out, a little argon, and the CO₂ it's actually after (boosted a bit, or this
 * would take all day: real air is 0.04% CO₂).
 */
const GASES = {
  co2: {
    label: 'CO₂',
    odds: 0.32,
    cost: 0,
    fill: 'rgba(236, 244, 248, 0.85)',
    ink: '#3a5a70',
    name: '',
    why: '',
  },
  n2: {
    label: 'N₂',
    odds: 0.32,
    cost: 1,
    fill: 'rgba(230, 226, 244, 0.8)',
    ink: '#5a4e80',
    name: 'Nitrogen',
    why: 'Most of the air. Shows up, does nothing.',
  },
  o2: {
    label: 'O₂',
    odds: 0.2,
    cost: 2,
    fill: 'rgba(214, 240, 222, 0.75)',
    ink: '#3a7a50',
    name: 'Oxygen',
    why: "The leaf breathes that OUT. It's the exhaust.",
  },
  h2o: {
    label: 'H₂O',
    odds: 0.1,
    cost: 1,
    fill: 'rgba(206, 234, 250, 0.8)',
    ink: '#2a6a9a',
    name: 'Water vapour',
    why: "That's the leaf's own sweat.",
  },
  ar: {
    label: 'Ar',
    odds: 0.06,
    cost: 1,
    fill: 'rgba(250, 236, 214, 0.8)',
    ink: '#8a6a30',
    name: 'Argon',
    why: "A noble gas. Won't react to anything.",
  },
} as const;
type Gas = keyof typeof GASES;

function pickGas(): Gas {
  let roll = Math.random();
  for (const [gas, { odds }] of Object.entries(GASES) as [Gas, (typeof GASES)[Gas]][]) {
    roll -= odds;
    if (roll < 0) return gas;
  }
  return 'n2';
}

interface Bubble {
  x: number;
  y: number;
  r: number;
  gas: Gas;
  speed: number;
  phase: number;
  popped: number;
}

/**
 * Catching CO₂ in the air pocket: bubbles of gas drift up through it, and you click the
 * CO₂ ones to scoop them into the jar. The rest is the rest of the air (see GASES):
 * scoop one of those and it pushes CO₂ back out (two for O₂, the leaf's own exhaust).
 */
export function co2CloseUp(api: SceneApi): { spec: CloseUpSpec; caught: () => boolean } {
  let jar = 0;
  let done = false;
  let oops = 0;
  let oopsGas: Gas = 'n2';
  /** Seconds left; the clock starts on the first click. */
  let left = TIME_LIMIT;
  let started = false;
  /** Counts down after time runs out, then it starts over. */
  let timesUp = 0;
  let close: () => void = () => undefined;
  const bubbles: Bubble[] = [];
  const spawn = (y?: number): Bubble => ({
    x: -0.75 + Math.random() * 1.2,
    y: y ?? -0.75,
    r: 0.045 + Math.random() * 0.03,
    gas: pickGas(),
    speed: 0.2 + Math.random() * 0.2,
    phase: Math.random() * 6,
    popped: 0,
  });
  for (let k = 0; k < 12; k++) bubbles.push(spawn(-0.6 + Math.random() * 1.2));

  const finish = async (): Promise<void> => {
    done = true;
    audio.play('solve');
    await api.say([{ who: 'narrator', text: 'The jar is full. Fizzing. Lid on.' }]);
    close();
  };

  const spec: CloseUpSpec = {
    title: 'The air pocket',
    size: SIZE,
    drawing: drawAirPocket,
    onOpen: (view) => (close = () => view.close()),
    animate: (ctx, dt, t) => {
      oops = Math.max(0, oops - dt);
      // The clock: once it runs out, the stomata shut and the jar's emptied out.
      if (started && !done && timesUp <= 0) {
        left -= dt;
        if (left <= 0) {
          left = 0;
          timesUp = 2.6;
          audio.play('bonk', { pitch: 0.7 });
        }
      }
      if (timesUp > 0) {
        timesUp -= dt;
        if (timesUp <= 0) {
          jar = 0;
          left = TIME_LIMIT;
          started = false;
        }
      }
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        if (!b) continue;
        if (b.popped > 0) {
          b.popped -= dt;
          if (b.popped <= 0) bubbles[i] = spawn();
          continue;
        }
        b.y += b.speed * dt;
        b.x += Math.sin(t * 2.2 + b.phase) * 0.12 * dt;
        if (b.y > 0.75) bubbles[i] = spawn();
      }
      for (const b of bubbles) {
        if (b.popped > 0) {
          const k = b.popped / 0.3;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 255, 255, ${k})`;
          ctx.lineWidth = 3 / 360;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r * (2 - k), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          continue;
        }
        ctx.save();
        const gas = GASES[b.gas];
        ctx.fillStyle = gas.fill;
        ctx.strokeStyle = gas.ink;
        ctx.lineWidth = 2.4 / 360;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.35, b.y + b.r * 0.35, b.r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        write(
          ctx,
          gas.label,
          b.x,
          b.y - b.r * 0.1,
          b.r * (gas.label.length > 2 ? 0.7 : 0.8),
          gas.ink,
        );
      }
      drawJar(ctx, jar);
      if (!done) {
        drawClock(ctx, left, started, t);
        plate(ctx, 0, -0.6, 1.5, 0.1);
        write(
          ctx,
          started
            ? `click only the CO₂ bubbles: ${NEEDED} before the clock runs out`
            : `click only the CO₂ bubbles: ${NEEDED} in ${TIME_LIMIT} seconds`,
          0,
          -0.605,
          0.05,
        );
      }
      if (timesUp > 0)
        drawWarning(
          ctx,
          "Time's up!",
          'Too hot: the stomata shut for the afternoon. Again...',
          Math.min(1, (2.6 - timesUp) * 6),
        );
      else if (oops > 0) {
        const gas = GASES[oopsGas];
        drawWarning(
          ctx,
          `That's ${gas.name} (${gas.label}), not CO₂!  -${gas.cost}`,
          gas.why,
          Math.min(1, (1.8 - oops) * 6),
          oops < 0.25 ? oops / 0.25 : 1,
        );
      }
    },
    drag: {
      canGrab: (x, y) =>
        done || timesUp > 0
          ? null
          : bubbles.some((b) => b.popped <= 0 && Math.hypot(x - b.x, y - b.y) < b.r + 0.02)
            ? 'Bubble'
            : null,
      down: (x, y) => {
        if (done || timesUp > 0) return false;
        const hit = bubbles.find((b) => b.popped <= 0 && Math.hypot(x - b.x, y - b.y) < b.r + 0.02);
        if (!hit) return false;
        hit.popped = 0.3;
        started = true;
        if (hit.gas === 'co2') {
          jar++;
          audio.play('pop', { pitch: 1 + jar * 0.1 });
          if (jar >= NEEDED) void finish();
        } else {
          const gas = GASES[hit.gas];
          jar = Math.max(0, jar - gas.cost);
          oops = 1.8;
          oopsGas = hit.gas;
          audio.play('unpop', { pitch: 0.8 });
        }
        return false;
      },
      move: () => undefined,
      up: () => undefined,
    },
    items: [],
  };
  // Development: where the bubbles are, and the click handler, so a test can play it.
  if (import.meta.env.DEV) {
    Object.assign(window, {
      __co2: { bubbles: () => bubbles, drag: spec.drag, jar: () => jar, left: () => left },
    });
  }
  return { spec, caught: () => done };
}

/** The clock, top left: seconds left, going red for the last five. */
function drawClock(ctx: CanvasRenderingContext2D, left: number, started: boolean, t: number): void {
  const urgent = started && left <= 5;
  const ink = urgent ? '#c84c5a' : '#241d2c';
  plate(ctx, -0.8, 0.6, 0.3, 0.11);
  // Rattling, in the last five seconds.
  const shake = urgent ? Math.sin(t * 50) * 0.12 : 0;
  drawAlarm(ctx, -0.9, 0.6, 0.032, shake, urgent ? '#f6d2d2' : '#ffffff', ink);
  write(ctx, `${Math.ceil(left)}s`, -0.76, 0.597, 0.058, ink);
}

/** A little alarm clock: round face, two bells on top, two feet, hands at ten to two. */
function drawAlarm(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  tilt: number,
  face: string,
  ink: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 0.006;
  ctx.lineCap = 'round';
  // Feet.
  ctx.beginPath();
  ctx.moveTo(-r * 0.6, -r * 0.8);
  ctx.lineTo(-r * 0.95, -r * 1.3);
  ctx.moveTo(r * 0.6, -r * 0.8);
  ctx.lineTo(r * 0.95, -r * 1.3);
  ctx.stroke();
  // Bells.
  ctx.fillStyle = ink;
  for (const side of [-1, 1]) {
    // A half-dome, leaning outwards (the close-up is y-up, so 0 to π is the top half).
    ctx.beginPath();
    ctx.ellipse(side * r * 0.7, r * 0.78, r * 0.45, r * 0.4, -side * 0.6, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  }
  // Face.
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Hands.
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-r * 0.45, r * 0.3);
  ctx.moveTo(0, 0);
  ctx.lineTo(r * 0.5, r * 0.4);
  ctx.stroke();
  ctx.restore();
}

/**
 * A warning card, popping up over the middle: a red-edged paper card with a title and
 * a line under it. `pop` (0 to 1) bounces it in; `fade` (1 to 0) fades it out.
 */
function drawWarning(
  ctx: CanvasRenderingContext2D,
  title: string,
  line: string,
  pop: number,
  fade = 1,
): void {
  const [x, y, w, h] = [-0.1, 0.32, 1.2, 0.26];
  const k = Math.max(0, pop);
  const scale = k < 1 ? 0.6 + k * 0.5 - Math.sin(k * Math.PI) * 0.05 : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.015);
  ctx.fillStyle = 'rgba(36, 29, 44, 0.25)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 0.015, -h / 2 - 0.015, w, h, 0.03);
  ctx.fill();
  ctx.fillStyle = '#fbf3e4';
  ctx.strokeStyle = '#c84c5a';
  ctx.lineWidth = 0.009;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 0.03);
  ctx.fill();
  ctx.stroke();
  // The "!" badge on its corner.
  ctx.fillStyle = '#c84c5a';
  ctx.beginPath();
  ctx.arc(-w / 2 + 0.02, h / 2 - 0.02, 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.015);
  write(ctx, '!', -w / 2 + 0.02, h / 2 - 0.024, 0.06, '#ffffff');
  write(ctx, title, 0, 0.05, 0.058, '#c84c5a');
  write(ctx, line, 0, -0.05, 0.046, '#241d2c');
  ctx.restore();
}

/** The jar on the right, filling with fizz. */
function drawJar(ctx: CanvasRenderingContext2D, jar: number): void {
  const [x, y, w, h] = [0.78, -0.12, 0.26, 0.4];
  ctx.save();
  ctx.lineWidth = 3 / 360;
  ctx.strokeStyle = '#241d2c';
  ctx.fillStyle = 'rgba(250, 252, 250, 0.7)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 0.04);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c8b090';
  ctx.fillRect(x - w / 2 - 0.01, y + h / 2, w + 0.02, 0.05);
  ctx.strokeRect(x - w / 2 - 0.01, y + h / 2, w + 0.02, 0.05);
  ctx.fillStyle = 'rgba(206, 226, 238, 0.95)';
  for (let k = 0; k < jar; k++) {
    ctx.beginPath();
    ctx.arc(
      x + ((k % 3) - 1) * 0.075,
      y - h / 2 + 0.045 + Math.floor(k / 3) * 0.08,
      0.034,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  write(ctx, `CO₂ ${jar}/${NEEDED}`, x, y - h / 2 - 0.08, 0.06);
}

/** The air pocket: a pale gap between big round spongy cells, gas drifting through. */
function drawAirPocket(pen: DecalPen): void {
  pen.solid(rect(0, 0, SIZE[0], SIZE[1]), '#e8eedc', false);
  for (const [x, y, r] of [
    [-0.95, 0.55, 0.32],
    [-0.4, 0.72, 0.28],
    [0.25, 0.7, 0.3],
    [0.9, 0.6, 0.34],
    [-0.98, -0.5, 0.3],
    [0.98, -0.55, 0.28],
    [0.2, -0.78, 0.22],
  ] as const) {
    pen.solid(circle(x, y, r), '#9cc886');
    for (let k = 0; k < 5; k++)
      pen.solid(
        circle(x + Math.cos(k * 1.3) * r * 0.5, y + Math.sin(k * 1.7) * r * 0.5, 0.018),
        '#5aa346',
        false,
      );
  }
}
