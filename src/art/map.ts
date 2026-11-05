import { pencilDraw } from './pencil';
import type { Layout } from './scenes/kit';
import {
  CRACK,
  drawOnboardingLayout,
  GARY_ROCK,
  ONBOARDING_ENTRY,
  ONBOARDING_LANES,
  POOLS,
  SEEP,
} from './scenes/onboarding';
import type { Lane, Vec } from './scenes/paths';
import {
  COWORKERS,
  DESK,
  drawOfficeLayout,
  MITO_SPOT,
  OFFICE_ENTRY,
  OFFICE_LANES,
  VENTS,
} from './scenes/office';
import { BIRTH_POINT, CHIMNEYS, drawVentLayout, VENT_LANES } from './scenes/vent';

/**
 * A map of the scenes so far (`?map`): each scene's finished drawing, stacked in story
 * order, with the walkable sand traced and the important spots labelled. Spots marked
 * "planned" aren't in the game yet.
 */

interface Marker {
  at: Vec;
  label: string;
  planned?: boolean;
}

interface MapScene {
  title: string;
  draw: () => Layout;
  lanes: readonly Lane[];
  markers: Marker[];
}

const STILL_POOL = POOLS.find((p) => !p.bubbly);
const BUBBLY_POOL = POOLS.find((p) => p.bubbly);

const SCENES: MapScene[] = [
  {
    title: 'Scene 1 · The Vent',
    draw: drawVentLayout,
    lanes: VENT_LANES,
    markers: [
      { at: BIRTH_POINT, label: 'born here' },
      ...CHIMNEYS.map((c, i) => ({ at: [c.x, c.y + 40] as Vec, label: `chimney ${i + 1}` })),
      { at: [3120, 610], label: 'exit → Scene 2' },
    ],
  },
  {
    title: 'Scene 2 · Onboarding',
    draw: drawOnboardingLayout,
    lanes: ONBOARDING_LANES,
    markers: [
      { at: [ONBOARDING_ENTRY.to[0], ONBOARDING_ENTRY.to[1]], label: 'walks in from the Vent' },
      { at: [560, 765], label: 'HR pops in' },
      ...(BUBBLY_POOL ? [{ at: [BUBBLY_POOL.x, BUBBLY_POOL.y] as Vec, label: 'bubbly pool' }] : []),
      ...(STILL_POOL
        ? [
            { at: [STILL_POOL.x, STILL_POOL.y] as Vec, label: 'still pool (ID photo)' },
            { at: [STILL_POOL.x, STILL_POOL.y - 140] as Vec, label: 'grazer lane' },
          ]
        : []),
      { at: CRACK, label: 'crack → microscope ledge' },
      { at: GARY_ROCK, label: "Gary's rock" },
      { at: [SEEP[0] + 20, SEEP[1] - 170], label: 'seep (drip)' },
      { at: [3700, 730], label: 'exit → "your desk"' },
    ],
  },
  {
    title: 'Scene 3 · First Shift',
    draw: drawOfficeLayout,
    lanes: OFFICE_LANES,
    markers: [
      { at: OFFICE_ENTRY.to, label: 'walks in from Onboarding' },
      { at: DESK, label: 'your desk (HR)' },
      { at: COWORKERS.pam, label: 'Pam' },
      { at: COWORKERS.dennis, label: 'Dennis' },
      ...VENTS.map((v, i) => ({ at: v, label: `vent ${i + 1}` })),
      { at: MITO_SPOT, label: 'Mito (guarded by the Recruiter)' },
      { at: [3600, 770], label: 'exit → Act 2', planned: true },
    ],
  },
];

const FONT = "'Gaegu', 'Comic Sans MS', cursive";

export function showSceneMap(): void {
  document.body.replaceChildren();
  // The game's stylesheet locks scrolling; this page is taller than the window.
  document.documentElement.style.overflow = 'auto';
  document.body.style.cssText = `margin:0;overflow:auto;height:auto;background:#0b0912;color:#efe6f5;font-family:${FONT}`;
  const status = document.createElement('p');
  status.textContent = 'Drawing the map…';
  status.style.cssText = 'padding:24px;font-size:28px';
  document.body.append(status);

  const draw = (): void => {
    const page = document.createElement('div');
    page.style.cssText = 'display:grid;gap:28px;padding:24px';
    for (const scene of SCENES) page.append(renderScene(scene));
    document.body.replaceChildren(page);
  };
  // The labels are drawn on canvas, so wait for the font (and let the message show).
  void document.fonts.load(`700 42px ${FONT}`).finally(() => window.setTimeout(draw, 30));
}

function renderScene(scene: MapScene): HTMLElement {
  const layout = scene.draw();
  const canvas = pencilDraw(layout);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawLanes(ctx, scene.lanes);
    for (const m of scene.markers) drawMarker(ctx, m);
  }
  canvas.style.cssText = 'display:block;width:100%;height:auto;border-radius:6px';
  const section = document.createElement('section');
  const heading = document.createElement('h2');
  heading.textContent = scene.title;
  heading.style.cssText = 'margin:0 0 8px;font-size:34px;font-weight:700';
  section.append(heading, canvas);
  return section;
}

/** The walkable sand, traced as a dashed line along each lane's edges. */
function drawLanes(ctx: CanvasRenderingContext2D, lanes: readonly Lane[]): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.55)';
  ctx.lineWidth = 5;
  ctx.setLineDash([18, 14]);
  ctx.lineCap = 'round';
  for (const lane of lanes) {
    ctx.beginPath();
    lane.points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
  }
  ctx.restore();
}

function drawMarker(ctx: CanvasRenderingContext2D, { at, label, planned }: Marker): void {
  const [x, y] = at;
  ctx.save();
  ctx.font = `700 42px ${FONT}`;
  const w = ctx.measureText(label).width + 36;
  const h = 58;
  const bx = Math.max(10, Math.min(ctx.canvas.width - w - 10, x - w / 2));
  const by = y - 110;
  // Pin.
  ctx.fillStyle = planned ? '#e58fa6' : '#f2d27a';
  ctx.strokeStyle = '#241d2c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 12);
  ctx.lineTo(x, by + h);
  ctx.stroke();
  // Label card.
  ctx.fillStyle = planned ? 'rgba(60, 24, 40, 0.88)' : 'rgba(20, 14, 28, 0.88)';
  ctx.beginPath();
  ctx.roundRect(bx, by, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = planned ? '#e58fa6' : '#f2d27a';
  ctx.lineWidth = 3;
  if (planned) ctx.setLineDash([10, 8]);
  ctx.stroke();
  ctx.fillStyle = '#f6efe2';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, bx + 18, by + h / 2 + 2);
  ctx.restore();
}
