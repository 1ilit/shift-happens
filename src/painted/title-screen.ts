import { audio } from '../audio/audio';
import { dunkDrawing, spoutDrawing } from '../art/scenes/beach-critters';
import {
  circle,
  decalCanvas,
  ellipse,
  type DecalPen,
  type Drawing,
} from '../render/blob/blob-decals';
import type { Settings } from '../ui/settings';

/**
 * The start screen, all in pencil: a bright sky with clouds drifting across, the sun (with
 * its sleepy smile) rising up out of the sea, little waves rocking, the whale surfacing to
 * spout now and then. On top, the title card drops in on a string, with Start and
 * Settings.
 */

/** The picture is drawn this many units across and tall (it's cropped to fit the screen). */
const W = 16;
const H = 9;
/** Where the horizon is, and where the sand starts (units, y up from the middle). */
const HORIZON = -0.4;
const SHORE = -2.2;

const pngOf = (size: number | readonly [number, number], draw: Drawing, px: number): string =>
  decalCanvas(size, draw, 'shapes', px).toDataURL();

export function showTitleScreen(
  overlay: HTMLElement,
  settings: Settings,
  onStart: () => void,
): void {
  settings.buttonVisible = false;
  const px = Math.min(150, Math.ceil(Math.max(window.innerWidth / W, window.innerHeight / H)));

  const screen = document.createElement('div');
  screen.className = 'title-screen';
  // ?banner: no buttons, for store art.
  if (new URLSearchParams(window.location.search).has('banner')) screen.classList.add('banner');
  const stage = document.createElement('div');
  stage.className = 'title-stage';
  screen.append(stage);
  /** Puts an image on the stage at (x, y) units from the middle (its bottom-centre), w units wide. */
  const place = (
    src: string,
    x: number,
    y: number,
    w: number,
    className: string,
  ): HTMLImageElement => {
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.className = className;
    img.style.left = `${((x - w / 2 + W / 2) / W) * 100}%`;
    img.style.bottom = `${((y + H / 2) / H) * 100}%`;
    img.style.width = `${(w / W) * 100}%`;
    stage.append(img);
    return img;
  };

  // Back to front: sky, clouds, the sun, then the sea and beach over it (so it rises out).
  place(pngOf([W, H], sky, px), 0, -H / 2, W, 'title-layer');
  for (const [x, y, s, speed] of [
    [-5, 2.6, 1.2, 70],
    [1.5, 3.3, 0.8, 95],
    [5.5, 2.2, 1.0, 80],
  ] as const) {
    const cloudImg = place(pngOf([3 * s, 1.4 * s], cloud, px), x, y, 3 * s, 'title-cloud');
    cloudImg.style.animationDuration = `${speed}s`;
  }
  const sunImg = place(pngOf(3.2, sun, px), 0, HORIZON - 1.6, 3.2, 'title-sun');
  sunImg.style.setProperty('--rise', '1');
  place(pngOf([W, H], sea, px), 0, -H / 2, W, 'title-layer');
  for (const [y, delay] of [
    [HORIZON - 0.5, 0],
    [HORIZON - 1.05, -1.2],
    [HORIZON - 1.55, -0.6],
  ] as const) {
    const waves = place(pngOf([W + 2, 0.4], wavelets, px), 0, y, W + 2, 'title-waves');
    waves.style.animationDelay = `${delay}s`;
  }

  // The whale, out at sea: a window cut at the waterline it rises out of and sinks back into.
  const whaleBox = document.createElement('div');
  whaleBox.className = 'title-whale';
  whaleBox.style.left = `${((4.2 - 1.2 + W / 2) / W) * 100}%`;
  whaleBox.style.bottom = `${((HORIZON - 0.75 + H / 2) / H) * 100}%`;
  whaleBox.style.width = `${(2.4 / W) * 100}%`;
  const whale = document.createElement('img');
  whale.src = pngOf([2.4, 1.5], dunkDrawing(false), px);
  whale.alt = '';
  const spout = document.createElement('img');
  spout.src = pngOf([1.2, 1.5], spoutDrawing, px);
  spout.alt = '';
  spout.className = 'spout';
  // Whale and spout move together; the box cuts them off at the water.
  const mover = document.createElement('div');
  mover.className = 'mover';
  mover.append(whale, spout);
  whaleBox.append(mover);
  stage.append(whaleBox);

  // The title card: the arched title, the tagline, and the buttons.
  const card = document.createElement('div');
  card.className = 'start-card';
  // The title, set round a half circle (arching over the sun), still and chunky.
  const title = document.createElement('h1');
  title.className = 'start-title';
  title.setAttribute('aria-label', 'Shift Happens');
  const svg = 'http://www.w3.org/2000/svg';
  const art = document.createElementNS(svg, 'svg');
  art.setAttribute('viewBox', '0 0 1000 330');
  art.setAttribute('aria-hidden', 'true');
  const arc = document.createElementNS(svg, 'path');
  arc.setAttribute('id', 'start-title-arc');
  arc.setAttribute('d', 'M 40 300 A 760 760 0 0 1 960 300');
  arc.setAttribute('fill', 'none');
  art.append(arc);
  // A dark copy a little down and right for depth, then the yellow letters on top.
  for (const kind of ['shadow', 'face']) {
    const text = document.createElementNS(svg, 'text');
    text.setAttribute('class', kind);
    if (kind === 'shadow') text.setAttribute('transform', 'translate(5 8)');
    const along = document.createElementNS(svg, 'textPath');
    along.setAttribute('href', '#start-title-arc');
    along.setAttribute('startOffset', '50%');
    along.setAttribute('text-anchor', 'middle');
    along.textContent = 'Shift Happens';
    text.append(along);
    art.append(text);
  }
  title.append(art);
  const sub = document.createElement('p');
  sub.className = 'start-sub';
  sub.textContent = 'A very long first week at work.';
  const buttons = document.createElement('div');
  buttons.className = 'start-buttons';
  const start = pencilButton('Start', '#ffd24a', px);
  start.classList.add('primary');
  const options = pencilButton('Settings', '#f3eee2', px);
  buttons.append(start, options);
  card.append(title);
  // The tagline floats out on the sea.
  sub.style.top = `${((H / 2 - (HORIZON + SHORE) / 2) / H) * 100}%`;
  stage.append(sub);
  // The buttons sit down on the sand, out of the sun's way.
  screen.append(card, buttons);
  overlay.append(screen);

  start.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.play('pop');
    screen.classList.add('leaving');
    settings.buttonVisible = true;
    window.setTimeout(() => screen.remove(), 600);
    onStart();
  });
  options.addEventListener('click', (e) => {
    e.stopPropagation();
    settings.open();
  });
  screen.addEventListener('pointerdown', (e) => e.stopPropagation());
}

/** A button with a pencil-drawn pill behind its label. */
function pencilButton(label: string, color: string, px: number): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'title-button';
  button.textContent = label;
  const pill = pngOf(
    [2.6, 0.9],
    (pen) => {
      const p = new Path2D();
      p.roundRect(-1.2, -0.36, 2.4, 0.72, 0.36);
      pen.solid(p, color);
    },
    px,
  );
  button.style.backgroundImage = `url(${pill})`;
  return button;
}

// ---- The pictures ----

/** The sky, in soft bands from bright blue down to warm at the horizon. */
function sky(pen: DecalPen): void {
  const bands = ramp(['#5fb2e8', '#92ccf0', '#c8e4f2', '#fde4c4'], 22);
  const top = H / 2;
  const step = (top - HORIZON) / bands.length;
  bands.forEach((color, k) => {
    const p = new Path2D();
    p.rect(-W / 2, top - (k + 1) * step - 0.02, W, step + 0.04);
    pen.solid(p, color, false);
  });
  // Far off: a hazy island and a headland.
  for (const [x0, x1, top2] of [
    [-7.5, -3.2, 0.5],
    [2.8, 5.0, 0.15],
  ] as const) {
    const hill = new Path2D();
    hill.moveTo(x0, HORIZON);
    hill.bezierCurveTo(
      x0 + (x1 - x0) * 0.25,
      HORIZON + top2 + 0.3,
      x0 + (x1 - x0) * 0.6,
      HORIZON + top2,
      x1,
      HORIZON,
    );
    hill.closePath();
    pen.solid(hill, '#b4c0e0');
  }
}

/** The sea (from the horizon down to the beach), a frill of foam, and the sand. */
function sea(pen: DecalPen): void {
  const bands = ramp(['#2c98bc', '#48b8c8', '#86d6d0'], 12);
  const step = (HORIZON - SHORE) / bands.length;
  bands.forEach((color, k) => {
    const p = new Path2D();
    p.rect(-W / 2, HORIZON - (k + 1) * step - 0.02, W, step + 0.04);
    pen.solid(p, color, false);
  });
  const line = new Path2D();
  line.moveTo(-W / 2, HORIZON);
  line.lineTo(W / 2, HORIZON);
  pen.line(line, 2.4);
  // The beach.
  const sand = new Path2D();
  sand.moveTo(-W / 2, SHORE);
  for (let x = -W / 2; x <= W / 2 + 0.01; x += 0.5)
    sand.lineTo(x, SHORE + Math.sin(x * 1.3) * 0.08);
  sand.lineTo(W / 2, -H / 2);
  sand.lineTo(-W / 2, -H / 2);
  sand.closePath();
  pen.solid(sand, '#f6d898');
  const wet = new Path2D();
  wet.moveTo(-W / 2, SHORE);
  for (let x = -W / 2; x <= W / 2 + 0.01; x += 0.5) wet.lineTo(x, SHORE + Math.sin(x * 1.3) * 0.08);
  for (let x = W / 2; x >= -W / 2 - 0.01; x -= 0.5)
    wet.lineTo(x, SHORE - 0.35 + Math.sin(x * 1.1) * 0.06);
  wet.closePath();
  pen.solid(wet, '#e8c084', false);
  // Foam along the edge: a lacy line, and bubbles scattered behind it.
  const edge = (x: number): number =>
    SHORE + 0.03 + Math.sin(x * 1.3) * 0.08 + Math.sin(x * 5) * 0.025;
  const lace = new Path2D();
  lace.moveTo(-W / 2 - 0.1, edge(-W / 2) + 0.05);
  for (let x = -W / 2; x <= W / 2 + 0.01; x += 0.2) lace.lineTo(x, edge(x) + 0.05);
  for (let x = W / 2; x >= -W / 2 - 0.01; x -= 0.2) lace.lineTo(x, edge(x) - 0.06);
  lace.closePath();
  pen.solid(lace, '#ffffff');
  for (let k = 0; k < 40; k++) {
    const x = -W / 2 + ((k * 0.618) % 1) * W;
    const y = SHORE + 0.16 + Math.sin(x * 1.3) * 0.08 + ((k * 0.37) % 1) * 0.12;
    pen.solid(circle(x, y, 0.025 + ((k * 0.29) % 1) * 0.03), '#ffffff', false);
  }
  // A few shells and pebbles.
  for (const [x, y, c] of [
    [-6.4, -3.6, '#ff9a7a'],
    [-1.3, -4.0, '#f6c8a8'],
    [3.4, -3.8, '#c8a8ec'],
    [6.6, -3.5, '#ff9a7a'],
  ] as const) {
    const fan = new Path2D();
    fan.moveTo(x, y);
    fan.arc(x, y, 0.16, Math.PI * 0.15, Math.PI * 0.85);
    fan.closePath();
    pen.solid(fan, c);
  }
  pen.solid(ellipse(-3.4, -3.9, 0.12, 0.07), '#a8c8cc');
  pen.solid(ellipse(5.4, -4.1, 0.1, 0.06), '#e8b890');
}

/** A row of little wavelet curls, to rock gently on the water. */
function wavelets(pen: DecalPen): void {
  for (let x = -W / 2 - 1; x < W / 2 + 1; x += 1.3) {
    const p = new Path2D();
    const off = Math.sin(x * 2.1) * 0.3;
    p.moveTo(x + off, -0.05);
    p.quadraticCurveTo(x + off + 0.2, 0.08, x + off + 0.4, -0.05);
    pen.line(p, 2);
  }
}

/** A puffy cloud: round puffs on a flat bottom, one clean outline round the heap. */
function cloud(pen: DecalPen): void {
  const body = new Path2D();
  for (const [x, y, r] of [
    [-0.8, -0.1, 0.35],
    [-0.35, 0.1, 0.48],
    [0.25, 0.15, 0.52],
    [0.8, -0.05, 0.36],
  ] as const) {
    body.moveTo(x + r, y);
    body.arc(x, y, r, 0, Math.PI * 2);
  }
  body.moveTo(1.1, -0.25);
  body.ellipse(0, -0.25, 1.1, 0.22, 0, 0, Math.PI * 2);
  pen.line(body, 5);
  pen.solid(body, '#ffffff', false);
  pen.solid(ellipse(0, -0.3, 0.9, 0.1), '#e4e6f6', false);
}

/** The sun: big and golden, eyes shut, a sleepy smile, rosy cheeks, soft rays. */
function sun(pen: DecalPen): void {
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const ray = new Path2D();
    ray.moveTo(Math.cos(a - 0.08) * 1.05, Math.sin(a - 0.08) * 1.05);
    ray.lineTo(Math.cos(a) * 1.5, Math.sin(a) * 1.5);
    ray.lineTo(Math.cos(a + 0.08) * 1.05, Math.sin(a + 0.08) * 1.05);
    ray.closePath();
    pen.solid(ray, '#ffd860');
  }
  pen.solid(circle(0, 0, 1.0), '#ffd24a');
  pen.solid(circle(0, 0, 0.82), '#ffe680', false);
  pen.solid(ellipse(-0.3, 0.35, 0.18, 0.1, 0.4), '#fff6c0', false);
  for (const side of [-1, 1]) {
    const eye = new Path2D();
    eye.moveTo(side * 0.32 - 0.12, 0.12);
    eye.quadraticCurveTo(side * 0.32, 0.0, side * 0.32 + 0.12, 0.12);
    pen.line(eye, 4);
    pen.solid(ellipse(side * 0.5, -0.12, 0.15, 0.08), '#ff9a6a', false);
  }
  const smile = new Path2D();
  smile.moveTo(-0.2, -0.2);
  smile.quadraticCurveTo(0, -0.38, 0.2, -0.2);
  pen.line(smile, 4);
}

/** `n` colours shading evenly through the given stops (#rrggbb). */
function ramp(stops: readonly string[], n: number): string[] {
  const rgb = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const out: string[] = [];
  for (let k = 0; k < n; k++) {
    const t = (k / (n - 1)) * (stops.length - 1);
    const i = Math.min(stops.length - 2, Math.floor(t));
    const a = rgb(stops[i] ?? '#000000');
    const b = rgb(stops[i + 1] ?? '#000000');
    const f = t - i;
    const mixed = a.map((v, j) => Math.round(v + ((b[j] ?? v) - v) * f));
    out.push(`#${mixed.map((v) => v.toString(16).padStart(2, '0')).join('')}`);
  }
  return out;
}
