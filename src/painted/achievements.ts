import { audio } from '../audio/audio';
import { circle, decalCanvas } from '../render/blob/blob-decals';

/** One achievement: what it's called, how you get it, and whether it's a secret. */
export interface AchievementDef {
  title: string;
  /** How to get it (shown once unlocked, or always if it isn't hidden). */
  description: string;
  /** Secret ones show as ??? until found. */
  hidden?: boolean;
}

export const ACHIEVEMENTS = {
  reorg: {
    title: 'Vacancy Chain',
    description: 'Get every hermit crab to move up one shell. A reorg!',
    hidden: true,
  },
  burnout: { title: 'Burnout', description: 'Stress out the intern.', hidden: true },
  snap: {
    title: 'Loudest in the Office',
    description: 'Snap the pistol shrimp ten times.',
    hidden: true,
  },
  parking: {
    title: 'Assigned Parking',
    description: 'Bother the limpet about its spot.',
    hidden: true,
  },
  noticed: { title: 'Read the Notices', description: 'Read every flyer on the notice board.' },
  suggest: { title: 'Feedback Loop', description: 'Feed the suggestion box.', hidden: true },
  born: { title: 'Day One', description: 'Be born. Nailed it.' },
  photo: { title: 'Photogenic', description: 'Take your ID photo. Mid-blink, of course.' },
  soup: { title: 'Soup of the Day', description: 'Look into the fizzy pool.' },
  insides: { title: 'Know Thyself', description: 'See your own insides.' },
  mentor: { title: 'Just Add Water', description: 'Revive your mentor.' },
  clockin: { title: 'Punching In', description: 'Clock in for the very first time.' },
  nightowl: { title: 'Graveyard Shift', description: 'Work the night shift.' },
  approved: { title: 'Probationary', description: 'Get through onboarding.' },
  squeak: {
    title: 'Rubber Duck Debugging',
    description: 'Squeak the duck three times.',
    hidden: true,
  },
  legs: {
    title: 'Visionary',
    description: 'Suggest legs. 3.6 billion years early.',
    hidden: true,
  },
  culture: {
    title: 'Not a Culture Fit',
    description: 'Pitch Mito a red flag.',
    hidden: true,
  },
  hotdesk: { title: 'Perfect Pitch', description: 'Win Mito over without a single red flag.' },
  notes: {
    title: 'Ships in the Night',
    description: 'Work your first night shift: clean up with Lyso, and get Dennis his printout.',
  },
  chlo: { title: 'Going Green', description: 'Take on a chloroplast. Mito is thrilled.' },
  bouncer: { title: 'Not On The List', description: 'Spot the intruder in the line-up.' },
  commute: { title: 'The Commute', description: 'Carry oxygen all the way round the fish.' },
  clot: { title: 'Team Building', description: 'Get the platelets to patch a leak.' },
  immune: { title: 'Immune Response', description: 'Show the consultant out.' },
  heartstrings: {
    title: 'Tug the Heartstrings',
    description: 'Pull on the strings that hold the heart valves shut.',
    hidden: true,
  },
  arrhythmia: {
    title: 'Arrhythmia',
    description: "Rush the heart's pacemaker until the whole fish races.",
    hidden: true,
  },
  fishthoughts: {
    title: 'Stream of Consciousness',
    description: 'Listen in on everything the fish is thinking.',
    hidden: true,
  },
  pitch: { title: 'Synergy', description: 'Hear out the whole pitch.', hidden: true },
  smallstep: { title: 'One Small Step', description: 'Get Tik onto dry land.' },
  founder: { title: 'Meet the Founder', description: 'Have your final review.' },
  glassceiling: { title: 'Glass Ceiling', description: 'Press up against it.' },
  powerhouse: { title: 'The Powerhouse of the Cell', description: 'Find your energy department.' },
  hired: { title: 'Signed, Sealed, Engulfed', description: 'Sign your labor contract.' },
  jam: { title: 'PC LOAD LETTER', description: 'Fix the printer jam.' },
  coffee: { title: 'Brewed Awakening', description: 'Refill the ATP brewer.' },
  flagellum: { title: 'Lost & Found', description: "Return Steve's flagellum." },
  sponge: { title: 'Facilities Management', description: 'Water the couch.' },
  intern: { title: 'Intern of the Month', description: 'Finish every intern task.' },
  endgary: {
    title: 'Ending: Wait It Out',
    description: "Take Gary's advice. Literally.",
    hidden: true,
  },
  enddayoff: { title: 'Ending: The Day Off', description: 'See the sun.' },
  endoffice: { title: 'Ending: The Corner Office', description: 'Take the job.' },
  respects: { title: 'F', description: 'Pay your respects to Steve.', hidden: true },
  cake: { title: 'The Cake Is a Lie', description: 'Insist on the cake.', hidden: true },
  konami: { title: '30 Extra Lives', description: 'Enter the old code.', hidden: true },
  poke: { title: 'Stop Hitting Yourself', description: 'Poke yourself ten times.', hidden: true },
  doge: { title: 'Such Queue', description: 'Keep asking Dennis about the queue.', hidden: true },
  phished: {
    title: 'Free Nucleus',
    description: 'Click the link in a spam email.',
    hidden: true,
  },
  inboxzero: {
    title: 'Inbox Zero',
    description: 'Clear out your inbox. A feeling no cell has had before.',
    hidden: true,
  },
  meaning: { title: 'Replicate', description: 'Ask Clade the meaning of life.', hidden: true },
  declined: { title: 'Respectfully, No', description: 'Decline a meeting.', hidden: true },
} as const satisfies Record<string, AchievementDef>;

export type AchievementId = keyof typeof ACHIEVEMENTS;

const STORAGE_KEY = 'shift-happens.achievements';
/** Seconds each "unlocked" badge stays up. */
const TOAST_MS = 3600;

/**
 * Achievements: unlocking shows a little paper badge sliding in, and they're remembered
 * between visits (in this browser). A trophy button opens the list of everything, with
 * secret ones as ??? until found.
 */
export class Achievements {
  private readonly unlocked = new Set<AchievementId>();
  private readonly toasts: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly list: HTMLElement;
  private readonly medal: string;

  constructor(overlay: HTMLElement) {
    this.medal = medalImage();
    for (const id of load()) this.unlocked.add(id);

    this.toasts = document.createElement('div');
    this.toasts.className = 'achievement-toasts';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'achievement-button';
    button.setAttribute('aria-label', 'Achievements');
    const icon = document.createElement('img');
    icon.src = this.medal;
    icon.alt = '';
    button.append(icon);
    button.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggle();
    });

    this.panel = document.createElement('div');
    this.panel.className = 'achievement-panel';
    this.panel.hidden = true;
    const card = document.createElement('div');
    card.className = 'achievement-card';
    const heading = document.createElement('h2');
    heading.textContent = 'Achievements';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'closeup-back';
    close.textContent = 'Close';
    close.addEventListener('click', () => this.toggle(false));
    this.list = document.createElement('ul');
    card.append(heading, close, this.list);
    this.panel.append(card);
    this.panel.addEventListener('click', (e) => {
      if (e.target === this.panel) this.toggle(false);
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !this.panel.hidden) this.toggle(false);
    });
    overlay.append(this.toasts, button, this.panel);
  }

  has(id: AchievementId): boolean {
    return this.unlocked.has(id);
  }

  /** Unlocks an achievement (once), with a badge to show for it. */
  unlock(id: AchievementId): void {
    if (this.unlocked.has(id)) return;
    this.unlocked.add(id);
    save([...this.unlocked]);
    this.toast(ACHIEVEMENTS[id]);
    audio.play('achieve');
  }

  private toast(def: AchievementDef): void {
    const badge = document.createElement('div');
    badge.className = 'achievement-toast';
    const icon = document.createElement('img');
    icon.src = this.medal;
    icon.alt = '';
    const text = document.createElement('div');
    const label = document.createElement('small');
    label.textContent = 'Achievement unlocked';
    const title = document.createElement('strong');
    title.textContent = def.title;
    text.append(label, title);
    badge.append(icon, text);
    this.toasts.append(badge);
    window.setTimeout(() => badge.remove(), TOAST_MS);
  }

  private toggle(open = this.panel.hidden): void {
    this.panel.hidden = !open;
    if (open) this.render();
  }

  private render(): void {
    const entries = Object.entries(ACHIEVEMENTS) as [AchievementId, AchievementDef][];
    const got = entries.filter(([id]) => this.unlocked.has(id)).length;
    this.list.replaceChildren(
      ...entries.map(([id, def]) => {
        const done = this.unlocked.has(id);
        const item = document.createElement('li');
        item.className = done ? 'got' : '';
        const title = document.createElement('strong');
        title.textContent = done || !def.hidden ? def.title : '???';
        const desc = document.createElement('span');
        desc.textContent = done || !def.hidden ? def.description : 'A secret. Keep poking around.';
        item.append(title, desc);
        return item;
      }),
    );
    const heading = this.panel.querySelector('h2');
    if (heading) heading.textContent = `Achievements · ${got} / ${entries.length}`;
  }
}

function load(): AchievementId[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const ids: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(ids) ? ids.filter((id): id is AchievementId => id in ACHIEVEMENTS) : [];
  } catch {
    return [];
  }
}

function save(ids: AchievementId[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Storage unavailable (private window, say): achievements just won't be remembered.
  }
}

/** A little crayon medal on a ribbon, for badges and the trophy button. */
function medalImage(): string {
  return decalCanvas(
    1,
    (pen) => {
      for (const side of [-1, 1]) {
        const ribbon = new Path2D();
        ribbon.moveTo(side * 0.05, 0.05);
        ribbon.lineTo(side * 0.3, 0.45);
        ribbon.lineTo(side * 0.12, 0.45);
        ribbon.lineTo(side * -0.08, 0.1);
        ribbon.closePath();
        pen.solid(ribbon, side < 0 ? '#e58fa6' : '#8fbbe3');
      }
      pen.solid(circle(0, -0.12, 0.3), '#f2c94c');
      pen.solid(circle(0, -0.12, 0.19), '#f8dc7a');
      const star = new Path2D();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k / 10) * Math.PI * 2;
        const r = k % 2 ? 0.07 : 0.15;
        const x = Math.cos(a) * r;
        const y = -0.12 - Math.sin(a) * r;
        if (k === 0) star.moveTo(x, y);
        else star.lineTo(x, y);
      }
      star.closePath();
      pen.solid(star, '#e8a83a');
    },
    'shapes',
    72,
  ).toDataURL();
}
