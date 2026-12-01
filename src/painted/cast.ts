import { millieDrawing, triloDrawing } from '../art/scenes/beach-critters';
import { anonymousPortrait, portrait } from '../render/blob/portrait';
import {
  DENNIS_LOOK,
  GARY_LOOK,
  HR_LOOK,
  EUGLENA_LOOK,
  MAC_LOOK,
  RUBY_LOOK,
  PLATELET_LOOK,
  BACTERIUM_LOOK,
  VIRUS_LOOK,
  SALES_LOOK,
  TIK_LOOK,
  CEO_LOOK,
  CHLO_LOOK,
  GUARD_LOOK,
  GUARD_NIGHT_LOOK,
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
import { decalCanvas, type Drawing } from '../render/blob/blob-decals';
import {
  cucumberDrawing,
  nakedCrabDrawing,
  shellyDrawing,
  shrimpDrawing,
  stellaDrawing,
} from '../art/scenes/tidepool-critters';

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
  | 'nightguards'
  | 'shuttle'
  | 'lumi'
  | 'mac'
  | 'ruby'
  | 'plates'
  | 'bacterium'
  | 'consultant'
  | 'sales'
  | 'tik'
  | 'ceo'
  | 'stella'
  | 'intern'
  | 'gerald'
  | 'snap'
  | 'trilo'
  | 'millie'
  | 'shelly'
  | 'narrator';

export interface Speaker {
  /** Shown on the name tag; the narrator has none. */
  name: string | null;
  /** Drawn as the portrait; the narrator has none. */
  look: CellLook | null;
  /** Name tag colour. */
  color: string;
  /** Not a cell: a plain drawing for the portrait instead (a sea star, a shrimp). */
  art?: Drawing;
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
  nightguards: { name: 'Guard cells (nights)', look: GUARD_NIGHT_LOOK, color: '#a8ccb4' },
  euglena: { name: 'Euglena', look: EUGLENA_LOOK, color: '#9fdc7a' },
  barb: { name: 'Barb (Reception)', look: BARB_LOOK, color: '#f0e6d4' },
  shuttle: { name: 'The Leaf Shuttle', look: VELELLA_LOOK, color: '#8fbbe3' },
  lyso: { name: 'Lyso (Night Janitor)', look: LYSO_LOOK, color: '#dcb0dc' },
  lumi: { name: 'Lumi (Night Security)', look: LUMI_LOOK, color: '#b6f0e4' },
  mac: { name: 'Mac (Security)', look: MAC_LOOK, color: '#c8b4e4' },
  ruby: { name: 'Ruby (Courier)', look: RUBY_LOOK, color: '#f49aa2' },
  plates: { name: 'The Platelets', look: PLATELET_LOOK, color: '#f6e0b0' },
  bacterium: { name: '"Consultant"', look: BACTERIUM_LOOK, color: '#d8e08a' },
  consultant: { name: 'The Consultant', look: VIRUS_LOOK, color: '#c49ae0' },
  sales: { name: 'Sales (Muscle)', look: SALES_LOOK, color: '#f0a8a8' },
  tik: { name: 'Tik (Expansion)', look: TIK_LOOK, color: '#c8d48a' },
  ceo: { name: 'The Founder (CEO)', look: CEO_LOOK, color: '#8fd4c4' },
  stella: {
    name: 'Stella (Middle Management)',
    look: null,
    color: '#f0a070',
    art: stellaDrawing(false),
  },
  intern: { name: 'The Intern', look: null, color: '#c49080', art: cucumberDrawing(false) },
  gerald: {
    name: 'Gerald (between offices)',
    look: null,
    color: '#f4b0b8',
    art: nakedCrabDrawing(1.6),
  },
  snap: { name: 'Snap (Pistol Shrimp)', look: null, color: '#f09a6a', art: shrimpDrawing(false) },
  trilo: { name: 'Trilo (Trilobite)', look: null, color: '#e0a07a', art: triloDrawing(false) },
  millie: { name: 'Millie (Millipede)', look: null, color: '#d8905a', art: millieDrawing },
  shelly: { name: 'Shelly (Realtor)', look: null, color: '#f2b8b0', art: shellyDrawing() },
  narrator: { name: null, look: null, color: '#b9ab98' },
};

/**
 * The blob's ID photo, once taken: a good one, mid-blink, or "soup" (taken through
 * ripples). Until then his own lines show the anonymous profile picture.
 */
export type IdPhoto = 'good' | 'blink' | 'soup';
let idPhoto: IdPhoto | null = null;
let soupPortrait: HTMLCanvasElement | null = null;

/** `true` is the classic: mid-blink. */
export function setIdPhoto(taken: boolean | IdPhoto): void {
  idPhoto = taken === true ? 'blink' : taken === false ? null : taken;
}

export function idPhotoKind(): IdPhoto | null {
  return idPhoto;
}

function playerPhoto(): HTMLCanvasElement {
  if (idPhoto === 'good') return portrait(PLAYER_LOOK);
  if (idPhoto === 'soup') return (soupPortrait ??= wobbled(portrait(PLAYER_LOOK)));
  return portrait(PLAYER_BLINK_LOOK);
}

/** A picture seen through rippling water: each row slid sideways a little. */
export function wobbled(image: HTMLCanvasElement, amount = 1, phase = 0): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = image.width;
  out.height = image.height;
  const ctx = out.getContext('2d');
  if (!ctx) return image;
  const rows = 48;
  const h = image.height / rows;
  for (let k = 0; k < rows; k++) {
    const dx = Math.sin(k * 0.55 + phase) * image.width * 0.07 * amount;
    ctx.drawImage(image, 0, k * h, image.width, h + 1, dx, k * h, image.width, h + 1);
  }
  return out;
}

/** The portrait shown for a speaker's lines, or none (the narrator). */
export function portraitFor(who: SpeakerId): HTMLCanvasElement | null {
  if (who === 'you') return idPhoto ? playerPhoto() : anonymousPortrait();
  const { look, art } = SPEAKERS[who];
  if (art) return drawingPortrait(who, art);
  return look ? portrait(look) : null;
}

const drawn = new Map<SpeakerId, HTMLCanvasElement>();

/** A portrait from a plain drawing, made once. */
function drawingPortrait(who: SpeakerId, art: Drawing): HTMLCanvasElement {
  let canvas = drawn.get(who);
  if (!canvas) {
    canvas = decalCanvas(1.45, art, 'shapes', 150);
    drawn.set(who, canvas);
  }
  return canvas;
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
