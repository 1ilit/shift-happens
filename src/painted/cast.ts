import { anonymousPortrait, portrait } from '../render/blob/portrait';
import {
  DENNIS_LOOK,
  GARY_LOOK,
  HR_LOOK,
  EUGLENA_LOOK,
  CHLO_LOOK,
  GUARD_LOOK,
  BARB_LOOK,
  VELELLA_LOOK,
  LUMI_LOOK,
  LYSO_LOOK,
  MITO_LOOK,
  PAM_LOOK,
  PLAYER_BLINK_LOOK,
  PLAYER_LOOK,
  PRINTER_LOOK,
  RECRUITER_LOOK,
  STEVE_LOOK,
  type CellLook,
} from '../render/blob/cell-look';
import type { Mood } from '../story/cutscene';

/** Everyone who can speak in the dialogue box. */
export type SpeakerId =
  | 'you'
  | 'hr'
  | 'gary'
  | 'recruiter'
  | 'mito'
  | 'pam'
  | 'dennis'
  | 'printer'
  | 'steve'
  | 'lyso'
  | 'barb'
  | 'euglena'
  | 'chlo'
  | 'guards'
  | 'shuttle'
  | 'lumi'
  | 'narrator';

export interface Speaker {
  /** Shown on the name tag; the narrator has none. */
  name: string | null;
  /** Drawn as the portrait; the narrator has none. */
  look: CellLook | null;
  /** Name tag colour. */
  color: string;
}

export const SPEAKERS: Record<SpeakerId, Speaker> = {
  you: { name: 'You', look: PLAYER_LOOK, color: '#8fbbe3' },
  hr: { name: 'HR', look: HR_LOOK, color: '#e58fa6' },
  gary: { name: 'Gary', look: GARY_LOOK, color: '#dcc596' },
  recruiter: { name: 'The Recruiter', look: RECRUITER_LOOK, color: '#a9b8f0' },
  mito: { name: 'Mito', look: MITO_LOOK, color: '#ffb27a' },
  pam: { name: 'Pam', look: PAM_LOOK, color: '#a8dcb6' },
  dennis: { name: 'Dennis', look: DENNIS_LOOK, color: '#c4bcb5' },
  printer: { name: 'The Printer', look: PRINTER_LOOK, color: '#e0d4be' },
  steve: { name: 'Steve', look: STEVE_LOOK, color: '#c9d4b6' },
  chlo: { name: 'Chlo (Green Energy)', look: CHLO_LOOK, color: '#9fd27a' },
  guards: { name: 'Guard cells', look: GUARD_LOOK, color: '#b8e09a' },
  euglena: { name: 'Euglena', look: EUGLENA_LOOK, color: '#9fdc7a' },
  barb: { name: 'Barb (Reception)', look: BARB_LOOK, color: '#f0e6d4' },
  shuttle: { name: 'The Leaf Shuttle', look: VELELLA_LOOK, color: '#8fbbe3' },
  lyso: { name: 'Lyso (Night Janitor)', look: LYSO_LOOK, color: '#dcb0dc' },
  lumi: { name: 'Lumi (Night Security)', look: LUMI_LOOK, color: '#b6f0e4' },
  narrator: { name: null, look: null, color: '#b9ab98' },
};

/**
 * Whether the blob has his ID photo yet. Until then his own lines show the anonymous
 * profile picture; after, the photo (mid-blink, of course).
 */
let hasIdPhoto = false;

export function setIdPhoto(taken: boolean): void {
  hasIdPhoto = taken;
}

/** The portrait shown for a speaker's lines, or none (the narrator). */
export function portraitFor(who: SpeakerId): HTMLCanvasElement | null {
  if (who === 'you') return hasIdPhoto ? portrait(PLAYER_BLINK_LOOK) : anonymousPortrait();
  const { look } = SPEAKERS[who];
  return look ? portrait(look) : null;
}

/** One line of dialogue, and optionally the speaker's face while saying it. */
export interface Line {
  who: SpeakerId;
  text: string;
  mood?: Mood;
}

/**
 * Draws every speaker's portrait ahead of time, one per idle moment, so nobody's first
 * line stalls the game while their picture is pencilled.
 */
export function warmPortraits(): void {
  const queue = (Object.keys(SPEAKERS) as SpeakerId[]).filter((who) => SPEAKERS[who].look);
  const next = (): void => {
    const who = queue.shift();
    if (!who) return;
    portraitFor(who);
    const look = SPEAKERS[who].look;
    if (look) portrait(look);
    idle(next);
  };
  idle(next);
}

function idle(run: () => void): void {
  // Safari has no requestIdleCallback; a short timeout does the same job.
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 2000 });
  } else {
    setTimeout(run, 50);
  }
}
