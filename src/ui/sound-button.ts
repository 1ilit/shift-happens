import { audio } from '../audio/audio';
import { decalCanvas, type Drawing } from '../render/blob/blob-decals';

/**
 * A round crayon button beside the trophy, to turn sound on and off (M does the same).
 * The setting is remembered between visits.
 */
export function installSoundButton(overlay: HTMLElement): void {
  const on = icon(true);
  const off = icon(false);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'sound-button';
  const img = document.createElement('img');
  img.alt = '';
  button.append(img);
  const show = (muted: boolean): void => {
    img.src = muted ? off : on;
    button.setAttribute(
      'aria-label',
      muted ? 'Sound off. Turn sound on' : 'Sound on. Turn sound off',
    );
    button.setAttribute('aria-pressed', String(muted));
  };
  show(audio.muted);
  audio.onMuteChange(show);
  button.addEventListener('click', (e) => {
    e.stopPropagation();
    audio.toggleMute();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'm' || e.key === 'M') audio.toggleMute();
  });
  overlay.append(button);
}

/** A little speaker, with sound waves, or with a cross when muted. */
function icon(sound: boolean): string {
  const draw: Drawing = (pen) => {
    const cone = new Path2D();
    cone.moveTo(-0.3, -0.1);
    cone.lineTo(-0.16, -0.1);
    cone.lineTo(0.02, -0.26);
    cone.lineTo(0.02, 0.26);
    cone.lineTo(-0.16, 0.1);
    cone.lineTo(-0.3, 0.1);
    cone.closePath();
    pen.solid(cone, '#8fbbe3');
    const marks = new Path2D();
    if (sound) {
      marks.arc(0.06, 0, 0.12, -0.8, 0.8);
      marks.moveTo(0.06 + Math.cos(-0.8) * 0.24, Math.sin(-0.8) * 0.24);
      marks.arc(0.06, 0, 0.24, -0.8, 0.8);
    } else {
      marks.moveTo(0.12, -0.12);
      marks.lineTo(0.32, 0.12);
      marks.moveTo(0.12, 0.12);
      marks.lineTo(0.32, -0.12);
    }
    pen.line(marks, 3);
  };
  return decalCanvas(0.8, draw, 'shapes', 90).toDataURL();
}
