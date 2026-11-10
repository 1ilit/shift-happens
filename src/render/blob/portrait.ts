import { circle, decalCanvas, ellipse, type DecalPen } from './blob-decals';
import { antennaDrawing, blushDrawing, css, glintDrawing, type CellLook } from './cell-look';
import { drawnPortrait } from './drawn-cast';

/** Portrait framing: model units shown, and canvas pixels per unit. */
const FRAME = 1.3;
const PX_PER_UNIT = 170;

const cache = new Map<CellLook, HTMLCanvasElement>();

/**
 * A pencil portrait of a cell for the dialogue box: the whole character seen straight on,
 * drawn by the same renderer as everything else. Made once per look, then reused.
 */
export function portrait(look: CellLook): HTMLCanvasElement {
  let canvas = cache.get(look);
  if (!canvas) {
    canvas = look.drawn
      ? drawnPortrait(look.drawn, FRAME, PX_PER_UNIT)
      : decalCanvas(FRAME, (pen) => drawCell(pen, look), 'shapes', PX_PER_UNIT);
    cache.set(look, canvas);
  }
  return canvas;
}

function drawCell(pen: DecalPen, look: CellLook): void {
  const { width: w, height: h } = look;
  const top = 1.6 * h;
  // Fit big characters into the frame, and centre them (a little lower with an antenna).
  const tall = top + (look.antenna ? 0.2 : 0);
  const fit = Math.min(1, (FRAME * 0.86) / (w * 2.6), (FRAME * 0.86) / tall);
  pen.at(
    0,
    (-tall / 2 - 0.02) * fit,
    () => {
      const stalk = antennaDrawing(look);
      if (stalk) pen.at(0, h * 1.4 + 0.16, () => stalk(pen));
      pen.solid(silhouette(look), css(look.light));

      const cheeks = blushDrawing(look);
      if (cheeks) {
        for (const side of [-1, 1]) pen.at(side * w * 0.56, h * 0.7, () => cheeks(pen));
      }
      const { eyes } = look;
      const shine = glintDrawing(look);
      for (const [x, y] of eyes.spots) {
        pen.at(x, h * eyes.y + y, () => eyes.drawing(pen));
        pen.at(x + eyes.glint.at[0], h * eyes.y + y + eyes.glint.at[1], () => shine(pen));
      }
      for (const extra of look.extras) {
        pen.at(extra.at[0], h * extra.at[1], () => extra.drawing(pen), extra.rotation ?? 0);
      }
    },
    0,
    fit,
  );
}

/** The body seen from the front: a round dome flaring into a skirt of round flaps. */
function silhouette({ width: w, height: h, flaps }: CellLook): Path2D {
  const top = 1.6 * h;
  const r = w * 0.95;
  const hemY = 0.24 * h;
  const flare = w * 1.25;
  const p = new Path2D();
  p.moveTo(-flare, hemY);
  p.quadraticCurveTo(-r * 1.02, h * 0.6, -r, top - r);
  p.arc(0, top - r, r, Math.PI, 0, true);
  p.quadraticCurveTo(r * 1.02, h * 0.6, flare, hemY);
  // Three round flaps along the hem, right to left.
  const dip = 0.24 * h * flaps + 0.02;
  for (let k = 0; k < 3; k++) {
    const x0 = flare - (k * 2 * flare) / 3;
    const x1 = flare - ((k + 1) * 2 * flare) / 3;
    p.quadraticCurveTo((x0 + x1) / 2, hemY - dip * 2, x1, hemY);
  }
  p.closePath();
  return p;
}

let anonymous: HTMLCanvasElement | null = null;

/**
 * The anonymous profile picture: the grey head-and-shoulders everyone has before they
 * upload a photo. Pencilled like everything else.
 */
export function anonymousPortrait(): HTMLCanvasElement {
  anonymous ??= decalCanvas(
    FRAME,
    (pen) => {
      pen.solid(ellipse(0, -0.5, 0.44, 0.34), '#a6a2b0');
      pen.solid(circle(0, 0.08, 0.22), '#a6a2b0');
    },
    'shapes',
    PX_PER_UNIT,
  );
  return anonymous;
}
