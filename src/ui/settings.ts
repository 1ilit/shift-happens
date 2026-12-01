import { audio } from '../audio/audio';
import type { Achievements } from '../painted/achievements';
import { decalCanvas, type Drawing } from '../render/blob/blob-decals';

/**
 * Settings: one round crayon gear button in the corner (it replaced the trophy and the
 * speaker). It opens a paper card with the sound (music, and sound effects, each on or
 * off, remembered between visits) and the achievements found so far.
 */
export class Settings {
  private readonly button: HTMLButtonElement;
  private readonly panel: HTMLElement;
  private readonly music: HTMLButtonElement;
  private readonly sfx: HTMLButtonElement;
  private readonly heading: HTMLElement;
  private readonly list: HTMLElement;

  constructor(
    overlay: HTMLElement,
    private readonly achievements: Achievements,
  ) {
    // The old all-or-nothing mute has no switch any more: carry it over as both off.
    if (audio.muted) {
      audio.toggleMute();
      audio.musicOn = false;
      audio.sfxOn = false;
    }

    this.button = document.createElement('button');
    this.button.type = 'button';
    this.button.className = 'settings-button';
    this.button.setAttribute('aria-label', 'Settings');
    const icon = document.createElement('img');
    icon.src = gearImage();
    icon.alt = '';
    this.button.append(icon);
    this.button.addEventListener('click', (e) => {
      e.stopPropagation();
      this.open();
    });

    this.panel = document.createElement('div');
    this.panel.className = 'settings-panel';
    this.panel.hidden = true;
    const card = document.createElement('div');
    card.className = 'settings-card';
    const title = document.createElement('h2');
    title.textContent = 'Settings';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'closeup-back';
    close.textContent = 'Close';
    close.addEventListener('click', () => this.close());

    const sound = document.createElement('section');
    sound.className = 'settings-sound';
    this.music = toggleRow(sound, 'Music', () => {
      audio.musicOn = !audio.musicOn;
      this.refresh();
    });
    this.sfx = toggleRow(sound, 'Sound effects', () => {
      audio.sfxOn = !audio.sfxOn;
      this.refresh();
      audio.play('click');
    });

    const trophies = document.createElement('section');
    trophies.className = 'settings-achievements';
    this.heading = document.createElement('h3');
    const medal = document.createElement('img');
    medal.src = achievements.medalSrc;
    medal.alt = '';
    const label = document.createElement('span');
    this.heading.append(medal, label);
    this.list = document.createElement('ul');
    trophies.append(this.heading, this.list);

    card.append(title, close, sound, trophies);
    this.panel.append(card);
    this.panel.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target === this.panel) this.close();
    });
    this.panel.addEventListener('pointerdown', (e) => e.stopPropagation());
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.panel.hidden) this.close();
    });
    overlay.append(this.button, this.panel);
  }

  /** Shows or hides the gear (the title screen has its own Settings button). */
  set buttonVisible(on: boolean) {
    this.button.hidden = !on;
  }

  open(): void {
    this.refresh();
    this.panel.hidden = false;
  }

  close(): void {
    this.panel.hidden = true;
  }

  private refresh(): void {
    setToggle(this.music, audio.musicOn);
    setToggle(this.sfx, audio.sfxOn);
    const entries = this.achievements.listing();
    const got = entries.filter((e) => e.got).length;
    const label = this.heading.querySelector('span');
    if (label) label.textContent = `Achievements · ${got} / ${entries.length}`;
    this.list.replaceChildren(
      ...entries.map((entry) => {
        const item = document.createElement('li');
        item.className = entry.got ? 'got' : '';
        const name = document.createElement('strong');
        name.textContent = entry.title;
        const desc = document.createElement('span');
        desc.textContent = entry.description;
        item.append(name, desc);
        return item;
      }),
    );
  }
}

/** A row with a name and an on/off switch; returns the switch. */
function toggleRow(parent: HTMLElement, name: string, onToggle: () => void): HTMLButtonElement {
  const row = document.createElement('div');
  row.className = 'settings-row';
  const label = document.createElement('span');
  label.textContent = name;
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'settings-toggle';
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-label', name);
  const knob = document.createElement('span');
  knob.className = 'knob';
  const state = document.createElement('span');
  state.className = 'state';
  toggle.append(knob, state);
  toggle.addEventListener('click', onToggle);
  row.append(label, toggle);
  parent.append(row);
  return toggle;
}

function setToggle(toggle: HTMLButtonElement, on: boolean): void {
  toggle.setAttribute('aria-checked', String(on));
  toggle.classList.toggle('on', on);
  const state = toggle.querySelector('.state');
  if (state) state.textContent = on ? 'On' : 'Off';
}

/** A little crayon cog. */
function gearImage(): string {
  const draw: Drawing = (pen) => {
    const cog = new Path2D();
    const teeth = 8;
    for (let k = 0; k <= teeth * 4; k++) {
      const a = (k / (teeth * 4)) * Math.PI * 2;
      const r = k % 4 < 2 ? 0.3 : 0.22;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (k === 0) cog.moveTo(x, y);
      else cog.lineTo(x, y);
    }
    cog.closePath();
    pen.solid(cog, '#8fbbe3');
    const hole = new Path2D();
    hole.arc(0, 0, 0.1, 0, Math.PI * 2);
    pen.solid(hole, '#f6efe2');
  };
  return decalCanvas(0.8, draw, 'shapes', 90).toDataURL();
}
