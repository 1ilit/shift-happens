import { paint } from './painter';
import { pencilDraw } from './pencil';
import { seeded } from './rng';
import { drawOnboardingLayout } from './scenes/onboarding';
import { drawVentLayout } from './scenes/vent';

/**
 * Background preview (`?paint`, or `?paint&layout` for the unpainted shapes).
 * Draws a scene's background (1 = the Vent, 2 = Onboarding) fitted to the window.
 */
export function showPaintingPreview(scene: number, showLayout: boolean, brush = false): void {
  document.body.replaceChildren();
  document.body.style.margin = '0';
  document.body.style.background = '#06040e';

  const status = document.createElement('div');
  status.textContent = 'Painting…';
  status.style.cssText =
    'position:fixed;inset:0;display:grid;place-items:center;color:#d8cde6;font:16px system-ui';
  document.body.append(status);

  // Let the status message render before the heavy painting work.
  window.setTimeout(() => {
    const started = performance.now();
    const layout = scene === 2 ? drawOnboardingLayout() : drawVentLayout();
    let result: HTMLCanvasElement;
    if (showLayout) {
      // Fills with the line art laid over them.
      result = layout.fill;
      result.getContext('2d')?.drawImage(layout.lines, 0, 0);
    } else {
      result = brush ? paint(layout.fill) : pencilDraw(layout);
    }
    if (!showLayout && brush) addFinish(result);
    const ms = Math.round(performance.now() - started);

    // Fit the height like the game camera will; scroll sideways to explore the scene.
    result.style.cssText = 'display:block;height:100vh;width:auto;';
    document.body.style.overflowX = 'auto';
    const info = document.createElement('div');
    info.textContent = `${showLayout ? 'Layout' : brush ? 'Painted' : 'Pencil'} · ${result.width}×${result.height} · ${ms} ms`;
    info.style.cssText = 'position:fixed;left:12px;bottom:10px;color:#d8cde680;font:12px system-ui';
    document.body.replaceChildren(result, info);
  }, 30);
}

/** Final touches that should stay crisp: specks of marine snow and a paper grain. */
function addFinish(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const rand = seeded(29);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(220, 225, 240, ${0.15 + rand() * 0.35})`;
    ctx.beginPath();
    ctx.arc(rand() * canvas.width, rand() * canvas.height, 1 + rand() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const grain = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = grain.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 14;
    d[i] = (d[i] ?? 0) + n;
    d[i + 1] = (d[i + 1] ?? 0) + n;
    d[i + 2] = (d[i + 2] ?? 0) + n;
  }
  ctx.putImageData(grain, 0, 0);
}
