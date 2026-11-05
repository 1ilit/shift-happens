import { HR_LOOK, PLAYER_LOOK, type CellLook } from '../render/blob/cell-look';
import type { Mood } from '../story/cutscene';

/** Everyone who can speak in the dialogue box. */
export type SpeakerId = 'you' | 'hr' | 'narrator';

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
  narrator: { name: null, look: null, color: '#b9ab98' },
};

/** One line of dialogue, and optionally the speaker's face while saying it. */
export interface Line {
  who: SpeakerId;
  text: string;
  mood?: Mood;
}
