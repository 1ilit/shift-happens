import { audio } from '../../audio/audio';
import type { AchievementId } from '../achievements';
import { idPhotoKind, portraitFor } from '../cast';
import { cellendarApp } from './cellendar';
import { cladeApp } from './clade';
import { cmailApp } from './cmail';
import { button, clockText, h, type PcApp, type PcContext } from './dom';
import { slimeApp } from './slime';

/**
 * The computer on the blob's desk: a little office PC in a stone monitor, running Life
 * OS. Four apps (Cmail, Slime, Clade, Cellendar), a pictures folder and a recycling
 * bin, all clickable, all full of jokes. Everything is plain page elements over the
 * scene; Esc or the button under the monitor goes back to the desk.
 *
 * The apps keep their state (read mail, sent messages, declined meetings) for as long
 * as the game is running, so coming back to the desk finds them as they were left.
 */

export interface ComputerOptions {
  achieve(id: AchievementId): void;
  hour: number;
  day: string;
  /** Whether the day-off request has been sent up yet. */
  dayOffRequested(): boolean;
}

/** The apps, made once and kept (so the state lasts between visits). */
let apps: PcApp[] | null = null;

function picturesApp(): PcApp {
  return {
    id: 'pictures',
    name: 'Pictures',
    color: '#e0b84a',
    glyph: '▣',
    badge: () => 0,
    render: (ctx) => {
      const grid = h('div', 'pc-app pc-pics');
      const add = (label: string, art: HTMLElement, note: string): void => {
        const tile = button('pc-pic', h('span', '', art, h('i', '', label)), () => ctx.toast(note));
        grid.append(tile);
      };
      const id = portraitFor('you');
      const photo = h('span', 'pc-pic-art');
      if (id) {
        const img = h('img');
        img.src = id.toDataURL();
        img.alt = '';
        photo.append(img);
      }
      const kind = idPhotoKind();
      add(
        kind === 'soup' ? 'ID_photo_blurry_FINAL.png' : 'ID_photo_FINAL_final2.png',
        photo,
        kind === 'good'
          ? 'Your ID photo. HR says it’s “very employable”.'
          : kind === 'soup'
            ? 'Your ID photo. Barb filed it under “you”. Probably.'
            : 'Your ID photo. Mid-blink. HR says it’s “very restful”.',
      );
      add(
        'the_sun.jpg',
        h('span', 'pc-pic-art pc-sun'),
        'Downloaded from the internet. Might not be real.',
      );
      add(
        'vent_selfie.jpg',
        h('span', 'pc-pic-art pc-vent'),
        'Day 0. You look so young. You were nine seconds old.',
      );
      add(
        'org_chart.png',
        h('span', 'pc-pic-art pc-tree'),
        'The tree of life, as a hierarchy. Someone has drawn a little crown on LUCA.',
      );
      return grid;
    },
  };
}

export function openComputer(overlay: HTMLElement, options: ComputerOptions): Promise<void> {
  apps ??= [cmailApp(), slimeApp(), cladeApp(), cellendarApp(), picturesApp()];
  const all = apps;
  const screen = h('div', 'pc');
  const display = h('div', 'pc-screen');
  const toasts = h('div', 'pc-toasts');
  const monitor = h(
    'div',
    'pc-monitor',
    display,
    h('div', 'pc-chin', h('span', 'pc-brand', 'LIFE, INC.'), h('span', 'pc-led')),
  );
  screen.append(monitor);
  overlay.append(screen);
  audio.play('click');

  let modal: (() => void) | null = null;
  let current: string | null = null;
  const windows = new Map<string, HTMLElement>();
  let on = true;
  let finish: () => void = () => undefined;

  const ctx: PcContext = {
    achieve: (id) => options.achieve(id),
    hour: options.hour,
    day: options.day,
    dayOffRequested: () => options.dayOffRequested(),
    toast: (text, from) => {
      const t = h('div', 'pc-toast', from ? h('b', '', from) : null, h('span', '', text));
      toasts.append(t);
      audio.play('blip', { volume: 0.4 });
      window.setTimeout(() => t.classList.add('gone'), 3800);
      window.setTimeout(() => t.remove(), 4300);
    },
    setModal: (close) => (modal = close),
    open: (id) => openApp(id),
  };

  // ---- The desktop ----

  const desk = h('div', 'pc-desktop');
  const icons = h('div', 'pc-icons');
  const area = h('div', 'pc-area');
  const taskbar = h('div', 'pc-taskbar');
  const tray = h(
    'div',
    'pc-tray',
    h('span', 'pc-clock', `${options.day.slice(0, 3)} ${clockText(options.hour)}`),
  );
  const startMenu = h('div', 'pc-start-menu');
  startMenu.hidden = true;

  const appIcon = (app: PcApp, cls: string, withBadge = true): HTMLElement => {
    const tile = h('span', `pc-app-icon ${cls}`, app.glyph);
    tile.style.background = app.color;
    const count = withBadge ? app.badge() : 0;
    if (count) tile.append(h('b', 'pc-badge', String(count)));
    return tile;
  };

  const drawChrome = (): void => {
    icons.replaceChildren();
    for (const app of all) {
      icons.append(
        button('pc-desk-icon', h('span', '', appIcon(app, ''), h('i', '', app.name)), () =>
          openApp(app.id),
        ),
      );
    }
    icons.append(
      button(
        'pc-desk-icon',
        h('span', '', h('span', 'pc-app-icon pc-bin', '♻'), h('i', '', 'Lysosome')),
        () =>
          ctx.toast(
            'The recycling bin. It has already digested everything you put in it. And some things you didn’t.',
          ),
      ),
      button(
        'pc-desk-icon',
        h('span', '', h('span', 'pc-app-icon pc-folder', '▤'), h('i', '', 'definitely_work')),
        () => ctx.toast('It’s 4,000 pictures of the bean. Somebody here really likes the bean.'),
      ),
    );
    taskbar.replaceChildren(
      button('pc-start', '◐ Start', () => {
        startMenu.hidden = !startMenu.hidden;
      }),
      ...all.map((app) =>
        button(`pc-task${current === app.id ? ' active' : ''}`, appIcon(app, 'small'), () =>
          openApp(app.id),
        ),
      ),
      tray,
    );
  };

  startMenu.append(
    h('div', 'pc-start-head', 'Life OS', h('i', '', 'Build 3,800,000,000')),
    button('pc-start-item', 'About Life OS', () => {
      startMenu.hidden = true;
      ctx.toast('Life OS 1.0. Now with a nucleus (sold separately).', 'About');
    }),
    button('pc-start-item', 'Settings', () => {
      startMenu.hidden = true;
      ctx.toast(
        'Settings: Temperature: boiling. Pressure: crushing. Brightness: none.',
        'Settings',
      );
    }),
    button('pc-start-item', 'Turn off and on again', () => {
      startMenu.hidden = true;
      power();
      window.setTimeout(power, 700);
    }),
    button('pc-start-item', 'Log off (back to desk)', () => close()),
  );

  desk.append(icons, area, startMenu, taskbar, toasts);

  const openApp = (id: string): void => {
    const app = all.find((a) => a.id === id);
    if (!app) return;
    modal?.();
    modal = null;
    startMenu.hidden = true;
    current = id;
    let win = windows.get(id);
    if (!win) {
      win = h(
        'div',
        'pc-window',
        h(
          'div',
          'pc-titlebar',
          appIcon(app, 'small', false),
          h('b', '', app.name),
          button('pc-win-close', '✕', () => closeApp()),
        ),
        app.render(ctx),
      );
      windows.set(id, win);
    }
    area.replaceChildren(win);
    audio.play('click', { pitch: 1.2 });
    drawChrome();
  };

  const closeApp = (): void => {
    modal?.();
    modal = null;
    current = null;
    area.replaceChildren();
    drawChrome();
  };

  // ---- Booting, and the power button ----

  const boot = (): void => {
    const splash = h(
      'div',
      'pc-boot',
      h('div', 'pc-boot-cell', h('span'), h('span')),
      h('b', '', 'Life OS'),
      h('i', '', 'Dividing…'),
    );
    display.replaceChildren(splash);
    window.setTimeout(() => {
      if (!on) return;
      display.replaceChildren(desk);
      drawChrome();
      window.setTimeout(() => ctx.toast('Don’t forget to clock in! ⏰', 'Slime · HR'), 700);
      window.setTimeout(() => ctx.toast('U HAVE WON A FREE NUCLEUS!!!', 'Cmail · Spam'), 2600);
    }, 1300);
  };

  const power = (): void => {
    on = !on;
    audio.play('click', { pitch: on ? 1 : 0.7 });
    monitor.classList.toggle('off', !on);
    if (on) {
      windows.clear();
      current = null;
      area.replaceChildren();
      boot();
    } else {
      display.replaceChildren(h('div', 'pc-off', 'Have you tried turning it on again?'));
    }
  };
  const powerButton = button('pc-power', '⏻', power);
  monitor.querySelector('.pc-chin')?.append(powerButton);

  // ---- Leaving, and keeping the game's keys out of it ----

  const close = (): void => {
    window.removeEventListener('keydown', guard, true);
    window.removeEventListener('keyup', guard, true);
    screen.remove();
    audio.play('click', { pitch: 0.8 });
    finish();
  };
  const leave = button('pc-leave', '← Back to the desk', close);
  screen.append(leave);

  const escape = (): void => {
    if (modal) {
      modal();
      modal = null;
    } else if (!startMenu.hidden) startMenu.hidden = true;
    else close();
  };
  // Typing in the apps mustn't walk the blob around or open menus.
  const keep = (e: KeyboardEvent): void => {
    e.stopPropagation();
    if (e.type === 'keydown' && e.key === 'Escape') escape();
  };
  screen.addEventListener('keydown', keep);
  screen.addEventListener('keyup', keep);
  const guard = (e: KeyboardEvent): void => {
    if (e.target instanceof Node && screen.contains(e.target)) return;
    e.stopPropagation();
    e.preventDefault();
    if (e.type === 'keydown' && e.key === 'Escape') escape();
  };
  window.addEventListener('keydown', guard, true);
  window.addEventListener('keyup', guard, true);
  // Clicking the empty desktop closes the start menu.
  // Reading mail or chat changes the unread counts on the icons: redraw them after.
  area.addEventListener('click', () => window.setTimeout(drawChrome, 0));
  desk.addEventListener('click', (e) => {
    if (e.target === desk || e.target === icons) startMenu.hidden = true;
  });

  boot();
  return new Promise((resolve) => (finish = resolve));
}
