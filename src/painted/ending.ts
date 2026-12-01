import { audio } from '../audio/audio';
import { ENDING_IDS, type EndingId, endingBadge, endingPicture, pencilPill } from './ending-art';

/** One of the game's endings: its name, and the closing lines (one per paragraph). */
export interface EndingSpec {
  title: string;
  lines: readonly string[];
}

/** All the endings there are, for the "found" count. */
export const ENDING_COUNT = 3;

/**
 * An ending: the screen fades to warm paper, a snapshot of how it ended drops in like a
 * polaroid, then the ending's name and its last lines appear one by one, the row of
 * endings found so far (this one just stamped in), and a button to start over.
 */
export function showEnding(
  overlay: HTMLElement,
  ending: EndingSpec,
  id: EndingId,
  found: ReadonlySet<EndingId>,
): Promise<'back' | 'restart'> {
  const screen = document.createElement('div');
  screen.className = 'ending';
  const card = document.createElement('div');
  card.className = 'ending-card';

  const photo = document.createElement('figure');
  photo.className = 'ending-photo';
  const picture = document.createElement('img');
  picture.src = endingPicture(id);
  picture.alt = '';
  photo.append(picture);

  const label = document.createElement('small');
  label.className = 'ending-label';
  label.textContent = 'The End';
  const title = document.createElement('h2');
  title.textContent = ending.title;
  const lines = document.createElement('div');
  lines.className = 'ending-lines';
  ending.lines.forEach((text, i) => {
    const p = document.createElement('p');
    p.textContent = text;
    p.style.animationDelay = `${1.4 + i * 1.1}s`;
    lines.append(p);
  });
  const late = `${1.8 + ending.lines.length * 1.1}s`;

  const tally = document.createElement('div');
  tally.className = 'ending-tally';
  tally.style.animationDelay = late;
  const badges = document.createElement('div');
  badges.className = 'ending-badges';
  for (const each of ENDING_IDS) {
    const badge = document.createElement('img');
    badge.src = endingBadge(each, found.has(each));
    badge.alt = '';
    if (each === id) badge.className = 'new';
    badges.append(badge);
  }
  const count = document.createElement('small');
  count.textContent = `${found.size} of ${ENDING_COUNT} endings found`;
  tally.append(badges, count);

  const buttons = document.createElement('div');
  buttons.className = 'ending-buttons';
  buttons.style.animationDelay = late;
  card.append(photo, label, title, lines, tally, buttons);
  screen.append(card);
  overlay.append(screen);
  audio.music(null);
  audio.play('bell');

  return new Promise((resolve) => {
    const button = (text: string, result: 'back' | 'restart', color: string): void => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.style.backgroundImage = `url(${pencilPill(color)})`;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        audio.play('click');
        screen.remove();
        resolve(result);
      });
      buttons.append(b);
    };
    button('Start over', 'restart', '#ffd24a');
  });
}
