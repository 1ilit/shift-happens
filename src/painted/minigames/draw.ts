/** Small drawing helpers shared by the minigames (close-up model units, y up). */

export const FONT = "'Gaegu', 'Comic Sans MS', cursive";

/** A rectangle centred on (cx, cy). */
export function rect(cx: number, cy: number, w: number, h: number): Path2D {
  const p = new Path2D();
  p.rect(cx - w / 2, cy - h / 2, w, h);
  return p;
}

/** Draws an image (y down) centred at (x, y), `w` by `h` model units, the right way up. */
export function place(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  x: number,
  y: number,
  w: number,
  h = w,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, -1);
  ctx.drawImage(image, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** An ellipse outline (a ripple ring), `width` in canvas pixels at 360 px per unit. */
export function ring(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
  width: number,
): void {
  if (rx <= 0 || ry <= 0) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width / 360;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Handwritten text at (x, y), the right way up. */
export function write(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color = '#241d2c',
  align: CanvasTextAlign = 'center',
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, -1);
  ctx.fillStyle = color;
  ctx.font = `700 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}
