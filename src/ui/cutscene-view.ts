import { SPEAKERS } from '../data/story/speakers';
import type { CutscenePlayer } from '../story/cutscene-player';

/**
 * Graybox cutscene presentation in the DOM: letterbox bars, title cards, storyboard
 * beats and a dialogue box with placeholder portraits. Final art replaces the visuals,
 * not the script or the player.
 */
export class CutsceneView {
  readonly element: HTMLElement;
  private readonly stage: HTMLElement;
  private readonly card: HTMLElement;
  private readonly cardTitle: HTMLElement;
  private readonly cardSubtitle: HTMLElement;
  private readonly beat: HTMLElement;
  private readonly narration: HTMLElement;
  private readonly dialogue: HTMLElement;
  private readonly portrait: HTMLElement;
  private readonly name: HTMLElement;
  private readonly role: HTMLElement;
  private readonly line: HTMLElement;
  private readonly more: HTMLElement;
  private lastKey = '';

  constructor(onClick: () => void) {
    this.element = div('cutscene');
    this.element.addEventListener('click', onClick);

    this.stage = div('cutscene-stage');
    this.card = div('cutscene-card');
    this.cardTitle = div('cutscene-card-title');
    this.cardSubtitle = div('cutscene-card-subtitle');
    this.card.append(this.cardTitle, this.cardSubtitle);
    this.beat = div('cutscene-beat');
    this.narration = div('cutscene-narration');
    this.stage.append(this.card, this.beat, this.narration);

    this.dialogue = div('cutscene-dialogue');
    this.portrait = div('cutscene-tag-dot');
    const body = div('cutscene-dialogue-body');
    const header = div('cutscene-dialogue-header');
    this.name = div('cutscene-name');
    this.role = div('cutscene-role');
    header.append(this.name, this.role);
    this.line = div('cutscene-line');
    body.append(header, this.line);
    this.dialogue.append(body);
    header.prepend(this.portrait);

    this.more = div('cutscene-more', '▼');
    const hint = div('cutscene-hint', 'Space / Enter / click: next · Esc: skip');
    this.element.append(
      div('cutscene-bar top'),
      this.stage,
      this.dialogue,
      this.more,
      hint,
      div('cutscene-bar bottom'),
    );
  }

  render(player: CutscenePlayer): void {
    const step = player.step;
    if (!step) return;
    const key = String(player.stepIndex);
    const changed = key !== this.lastKey;
    this.lastKey = key;

    this.card.hidden = step.type !== 'card';
    this.beat.hidden = step.type !== 'beat';
    this.narration.hidden = step.type !== 'narrate';
    this.dialogue.hidden = step.type !== 'say';
    this.more.classList.toggle('visible', !player.typing);

    switch (step.type) {
      case 'card':
        this.cardTitle.textContent = player.visibleText;
        this.cardSubtitle.textContent = player.typing ? '' : (step.subtitle ?? '');
        break;
      case 'beat':
        this.beat.textContent = player.visibleText;
        break;
      case 'narrate':
        this.narration.textContent = player.visibleText;
        break;
      case 'say': {
        if (changed) {
          const speaker = SPEAKERS[step.speaker];
          this.dialogue.style.setProperty('--speaker', speaker.color);
          this.name.textContent = speaker.name;
          this.role.textContent = speaker.role;
          this.dialogue.classList.remove('pop');
          // Restart the pop animation for each new line.
          void this.dialogue.offsetWidth;
          this.dialogue.classList.add('pop');
        }
        this.line.textContent = player.visibleText;
        break;
      }
    }
  }

  dispose(): void {
    this.element.remove();
  }
}

function div(className: string, text?: string): HTMLElement {
  const node = document.createElement('div');
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
