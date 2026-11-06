import { audio } from '../audio/audio';

export interface NoteOptions {
  title: string;
  /** A line above the box saying what to write. */
  hint: string;
  placeholder: string;
  maxLength: number;
}

/**
 * A little paper card to write on (a suggestion, say): a text box, and buttons to hand
 * it in or give up. Resolves with what was written (trimmed), or null if nothing was.
 * While it's open, typing doesn't reach the game.
 */
export function writeNote(overlay: HTMLElement, options: NoteOptions): Promise<string | null> {
  const screen = document.createElement('div');
  screen.className = 'note-input';
  const card = document.createElement('form');
  card.className = 'note-card';
  const title = document.createElement('h2');
  title.textContent = options.title;
  const hint = document.createElement('label');
  hint.textContent = options.hint;
  hint.htmlFor = 'note-input-text';
  const box = document.createElement('input');
  box.id = 'note-input-text';
  box.type = 'text';
  box.maxLength = options.maxLength;
  box.placeholder = options.placeholder;
  box.autocomplete = 'off';
  box.spellcheck = false;
  const buttons = document.createElement('div');
  buttons.className = 'note-buttons';
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Never mind';
  const submit = document.createElement('button');
  submit.type = 'submit';
  submit.textContent = 'Drop it in';
  buttons.append(cancel, submit);
  card.append(title, hint, box, buttons);
  screen.append(card);
  overlay.append(screen);
  audio.play('paper');
  // Keep the game's keys (Space, E, M...) out of it while typing.
  // Keys pressed with the box out of focus go nowhere (and put the focus back).
  const keep = (e: KeyboardEvent): void => e.stopPropagation();
  screen.addEventListener('keydown', keep);
  screen.addEventListener('keyup', keep);
  const guard = (e: KeyboardEvent): void => {
    if (e.target instanceof Node && screen.contains(e.target)) return;
    e.stopPropagation();
    e.preventDefault();
    box.focus();
  };
  window.addEventListener('keydown', guard, true);
  window.addEventListener('keyup', guard, true);
  // Clicking anywhere on the card goes back to writing.
  card.addEventListener('click', (e) => {
    if (e.target === card || e.target === title || e.target === hint) box.focus();
  });
  window.setTimeout(() => box.focus(), 50);

  return new Promise((resolve) => {
    const done = (text: string | null): void => {
      window.removeEventListener('keydown', guard, true);
      window.removeEventListener('keyup', guard, true);
      screen.remove();
      audio.play('paper', { pitch: 0.8 });
      resolve(text);
    };
    card.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = box.value.trim();
      done(text ? text : null);
    });
    cancel.addEventListener('click', () => done(null));
    screen.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') done(null);
    });
  });
}
