import type { AchievementId } from '../achievements';
import { portraitFor, type SpeakerId } from '../cast';

/** What every app on the computer can do with the machine it's running on. */
export interface PcContext {
  achieve(id: AchievementId): void;
  /** A little notification in the corner of the screen. */
  toast(text: string, from?: string): void;
  /** The game clock: the hour of the day (0..24), and the day of the week. */
  readonly hour: number;
  readonly day: string;
  /** He has signed and sent the time-off form (so it's on his calendar). */
  dayOffRequested(): boolean;
  /** Something modal (a compose box, a popover) is open: Esc closes it, not the computer. */
  setModal(close: (() => void) | null): void;
  /** Opens another app. */
  open(app: string): void;
}

/** An app on the computer: its icon, its unread count, and its window's contents. */
export interface PcApp {
  id: string;
  name: string;
  /** Icon colour, and the letter on it. */
  color: string;
  glyph: string;
  badge(): number;
  render(ctx: PcContext): HTMLElement;
}

type Child = Node | string | null | undefined | false;

/** A new element with a class and children. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = '',
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

export function button(cls: string, label: Child, onClick: () => void): HTMLButtonElement {
  const b = h('button', cls, label);
  b.type = 'button';
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return b;
}

/** Someone who sends mail, posts in chat, or turns up to meetings. */
export interface Person {
  name: string;
  /** Their game character (for a pencil portrait as their avatar). */
  who?: SpeakerId;
  /** Otherwise, a coloured circle with their initial. */
  color?: string;
}

export const PEOPLE = {
  you: { name: 'You', who: 'you' },
  hr: { name: 'HR', who: 'hr' },
  pam: { name: 'Pam', who: 'pam' },
  gary: { name: 'Gary', who: 'gary' },
  recruiter: { name: 'The Recruiter', who: 'recruiter' },
  dennis: { name: 'Dennis', who: 'dennis' },
  steve: { name: 'Steve', who: 'steve' },
  lyso: { name: 'Lyso', who: 'lyso' },
  lumi: { name: 'Lumi', who: 'lumi' },
  printer: { name: 'The Printer', who: 'printer' },
  kevin: { name: 'Kevin', color: '#b8e0c8' },
  kevin2: { name: 'Kevin (the other one)', color: '#c8dca8' },
  founder: { name: 'The Founder', color: '#f6e27a' },
  it: { name: 'IT Department', color: '#a9cbe8' },
  training: { name: 'Mandatory Training', color: '#f4b3c6' },
  weekly: { name: 'Evolution Weekly', color: '#9fe6dc' },
  luca: { name: 'LUCA', color: '#d8c4ec' },
  prince: { name: 'prince.of.the.primordial.soup', color: '#e8d58a' },
  singles: { name: 'HotCellsNearYou', color: '#f2a8b8' },
  pills: { name: 'MitoMax™', color: '#f6a768' },
} as const satisfies Record<string, Person>;

const avatars = new Map<SpeakerId, string>();

/** A small round avatar: their pencil portrait, or their initial on a colour. */
export function avatar(person: Person, cls = 'pc-avatar'): HTMLElement {
  const { who } = person;
  if (who) {
    let url = avatars.get(who);
    if (url === undefined) {
      url = portraitFor(who)?.toDataURL() ?? '';
      avatars.set(who, url);
    }
    if (url) {
      const img = h('img', cls);
      img.src = url;
      img.alt = '';
      return img;
    }
  }
  const dot = h('span', `${cls} pc-avatar-letter`, person.name.replace(/^the /i, '').slice(0, 1));
  dot.style.background = person.color ?? '#d9ccb8';
  return dot;
}

/** "9:00 AM", from an hour of the day. */
export function clockText(hour: number): string {
  const h24 = Math.floor(hour) % 24;
  const minutes = Math.floor((hour - Math.floor(hour)) * 60);
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(minutes).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}
