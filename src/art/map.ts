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
import {
  DEEP_END,
  DEN,
  DESCENT_TOP,
  drawTidepoolLayout,
  OLD_SHELL,
  RECEPTION,
  SHALLOWS,
  SHUTTLE_STOP,
  SUN_ROCK,
  TIDEPOOL_CLOCK,
  TIDEPOOL_ENTRY,
  TIDEPOOL_LANES,
} from './scenes/tidepool';
import {
  AIR_POCKET,
  DEWDROP,
  drawLeafLayout,
  drawLobbyLayout,
  GREEN_ENERGY,
  LEAF_ENTRY,
  LEAF_LANES,
  LOBBY_ENTRY,
  LOBBY_LANES,
  LOBBY_STOMA,
  LOOKOUT,
  STOMA,
  WAITING,
  XYLEM,
} from './scenes/leaf';
import {
  BLOOD_CLOCK,
  BLOOD_ENTRY,
  BLOOD_LANES,
  BUNKS,
  CHECKPOINT,
  drawBloodLayout,
  GILLS,
  HEART,
  SALES,
  WOUND,
} from './scenes/blood';
import {
  BEACH_CLOCK,
  BEACH_ENTRY,
  BEACH_LANES,
  drawBeachLayout,
  GARY_ROCK as BEACH_GARY,
  HR_DESK,
  STROMATOLITE,
  SUNRISE_SPOT,
  TIK_SPOT,
  WRACK,
} from './scenes/beach';
import { BREAK, BREAKROOM_ENTRY, BREAKROOM_LANES, drawBreakroomLayout } from './scenes/breakroom';
import { drawLedgeLayout, LEDGE_ENTRY, LEDGE_LANES, MICROSCOPE, STAGE_FOOT } from './scenes/ledge';
import { CANOPY_ENTRY, CANOPY_LANES, CEILING_SPOT, drawCanopyLayout } from './scenes/canopy';
import {
  drawRealtyLayout,
  LISTINGS,
  REALTY_ENTRY,
  REALTY_LANES,
  REALTY_SLOTS,
  SHELLY,
} from './scenes/realty';

/**
 * A map of every scene (`?map`): each scene's finished drawing, stacked in story order
 * (side areas right after the scene they branch off), with the walkable sand traced and the important spots labelled. Spots marked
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
        ? [{ at: [STILL_POOL.x, STILL_POOL.y] as Vec, label: 'still pool (ID photo)' }]
        : []),
      { at: CRACK, label: 'crack → microscope ledge' },
      { at: GARY_ROCK, label: "Gary's rock" },
      { at: [SEEP[0] + 20, SEEP[1] - 170], label: 'seep (drip)' },
      { at: [3700, 730], label: 'exit → "your desk"' },
    ],
  },
  {
    title: 'Side area · Microscope Ledge (from Onboarding)',
    draw: drawLedgeLayout,
    lanes: LEDGE_LANES,
    markers: [
      { at: LEDGE_ENTRY.to, label: 'in from the crack' },
      { at: STAGE_FOOT, label: 'climb to the stage' },
      { at: MICROSCOPE.stage, label: 'microscope stage' },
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
      { at: [1960, 600], label: 'door → break room' },
      { at: [3600, 770], label: 'exit → Act 2' },
    ],
  },
  {
    title: 'Side area · Break Room (from First Shift)',
    draw: drawBreakroomLayout,
    lanes: BREAKROOM_LANES,
    markers: [
      { at: BREAKROOM_ENTRY.to, label: 'in from the office' },
      { at: BREAK.vending, label: 'vending' },
      { at: BREAK.fridge, label: 'fridge' },
      { at: BREAK.board, label: 'notice board' },
      { at: BREAK.coffee, label: 'coffee' },
      { at: BREAK.cake, label: 'cake' },
      { at: BREAK.cooler, label: 'water cooler' },
      { at: BREAK.steve, label: 'Steve' },
      { at: BREAK.couch, label: 'couch' },
    ],
  },
  {
    title: 'Scene 4 · Tide Pool (Act 2, Tuesday)',
    draw: drawTidepoolLayout,
    lanes: TIDEPOOL_LANES,
    markers: [
      { at: TIDEPOOL_ENTRY.to, label: 'arrives' },
      { at: TIDEPOOL_CLOCK, label: 'time clock' },
      { at: SHALLOWS, label: 'shallows' },
      { at: RECEPTION, label: 'reception' },
      { at: SUN_ROCK, label: 'sun rock' },
      { at: SHUTTLE_STOP, label: 'shuttle → Scene 5' },
      { at: DEN, label: 'door → Shell Realty (behind the lettuce)' },
      { at: DESCENT_TOP, label: 'down to the Archives' },
      { at: DEEP_END, label: 'the Deep End' },
      { at: OLD_SHELL, label: 'the pretty shell' },
    ],
  },
  {
    title: 'Side area · Shell Realty (from the Tide Pool)',
    draw: drawRealtyLayout,
    lanes: REALTY_LANES,
    markers: [
      { at: REALTY_ENTRY.to, label: 'in through the lettuce' },
      { at: LISTINGS, label: 'listings' },
      { at: SHELLY, label: 'Shelly (realtor)' },
      ...(REALTY_SLOTS[0] ? [{ at: REALTY_SLOTS[0].at, label: 'the corner unit' }] : []),
    ],
  },
  {
    title: 'Scene 5 · The Leaf: lobby (Act 2)',
    draw: drawLobbyLayout,
    lanes: LOBBY_LANES,
    markers: [
      { at: LOBBY_ENTRY.to, label: 'arrives (shuttle)' },
      { at: LOOKOUT, label: 'lookout' },
      { at: DEWDROP, label: 'dewdrop (water)' },
      { at: WAITING, label: 'Euglena (waiting)' },
      { at: LOBBY_STOMA, label: 'guard cells (stoma) → inside' },
    ],
  },
  {
    title: 'Scene 6 · The Leaf: inside (Act 2)',
    draw: drawLeafLayout,
    lanes: LEAF_LANES,
    markers: [
      { at: LEAF_ENTRY.to, label: 'arrives' },
      { at: STOMA, label: 'guard cells (open)' },
      { at: GREEN_ENERGY, label: 'Green Energy' },
      { at: AIR_POCKET, label: 'air pocket' },
      { at: XYLEM, label: 'xylem tap' },
      { at: [2940, 680], label: 'elevator → canopy (Act 2 ends up there)' },
    ],
  },
  {
    title: 'Side area · The Canopy (from the Leaf)',
    draw: drawCanopyLayout,
    lanes: CANOPY_LANES,
    markers: [
      { at: CANOPY_ENTRY.to, label: 'out of the elevator' },
      { at: CEILING_SPOT, label: 'the glass ceiling → Act 3' },
    ],
  },
  {
    title: 'Scene 7 · The Bloodstream (Act 3, Wednesday)',
    draw: drawBloodLayout,
    lanes: BLOOD_LANES,
    markers: [
      { at: BLOOD_ENTRY.to, label: 'drops in from the capillary' },
      { at: HEART, label: 'heart' },
      { at: GILLS, label: 'gills (O₂)' },
      { at: BLOOD_CLOCK, label: 'time clock' },
      { at: CHECKPOINT, label: 'Security line-up' },
      { at: SALES, label: 'Sales (muscle)' },
      { at: WOUND, label: 'wall tear (night)' },
      { at: BUNKS, label: 'platelet bunks' },
    ],
  },
  {
    title: 'Scene 8 · The Beach (Act 4, Thursday)',
    draw: drawBeachLayout,
    lanes: BEACH_LANES,
    markers: [
      { at: BEACH_ENTRY.to, label: 'washes up' },
      { at: BEACH_GARY, label: "Gary's rock" },
      { at: WRACK, label: 'wrack (lost mail)' },
      { at: BEACH_CLOCK, label: 'time clock' },
      { at: HR_DESK, label: "HR's temp desk" },
      { at: TIK_SPOT, label: 'Tik' },
      { at: STROMATOLITE, label: 'corner office (Founder)' },
      { at: SUNRISE_SPOT, label: 'sunrise (Day Off)' },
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
