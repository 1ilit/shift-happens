import { audio } from '../audio/audio';

/** One of the game's endings: its name, and the closing lines (one per paragraph). */
export interface EndingSpec {
  title: string;
  lines: readonly string[];
  /** Offer a way back into the game (for the secret ending, which ends it early). */
  canGoBack?: boolean;
}

/** All the endings there are, for the "found" count. */
export const ENDING_COUNT = 3;

/**
 * An ending: the screen fades to warm paper, the ending's name and its last lines appear
 * one by one, then a way to start over (or, for an early ending, to go back to work).
 * Resolves with what the player picked.
 */
export function showEnding(
  overlay: HTMLElement,
  ending: EndingSpec,
  found: number,
): Promise<'back' | 'restart'> {
  const screen = document.createElement('div');
  screen.className = 'ending';
  const card = document.createElement('div');
  card.className = 'ending-card';
  const label = document.createElement('small');
  label.textContent = 'Ending';
  const title = document.createElement('h2');
  title.textContent = ending.title;
  card.append(label, title);
  ending.lines.forEach((text, i) => {
    const p = document.createElement('p');
    p.textContent = text;
    p.style.animationDelay = `${0.8 + i * 1.1}s`;
    card.append(p);
  });
  const count = document.createElement('small');
  count.className = 'ending-count';
  count.textContent = `Endings found: ${found} / ${ENDING_COUNT}`;
  const buttons = document.createElement('div');
  buttons.className = 'ending-buttons';
  buttons.style.animationDelay = `${1.2 + ending.lines.length * 1.1}s`;
  count.style.animationDelay = buttons.style.animationDelay;
  card.append(count, buttons);
  screen.append(card);
  overlay.append(screen);
  audio.music(null);
  audio.play('bell');

  return new Promise((resolve) => {
    const button = (text: string, result: 'back' | 'restart'): void => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        screen.remove();
        resolve(result);
      });
      buttons.append(b);
    };
    if (ending.canGoBack) button('Wake up (back to work)', 'back');
    button('Start over', 'restart');
  });
}
