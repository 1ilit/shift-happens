/**
 * Cutscene scripts are plain data: a list of steps played in order. Until the art exists,
 * `beat` steps describe the shot in words, so the script doubles as a storyboard.
 */

export type SpeakerId =
  'you' | 'mito' | 'gary' | 'hr' | 'recruiter' | 'bigmac' | 'ceo' | 'flash' | 'zip' | 'narrator';

/** Facial expression the speaker's clay face shows for a line. */
export type Mood =
  | 'neutral'
  | 'happy'
  | 'surprised'
  | 'annoyed'
  | 'smug'
  | 'sad'
  | 'determined'
  | 'sleepy';

export type CutsceneStep =
  /** A full-screen title card, e.g. an act title or a promotion. */
  | { type: 'card'; title: string; subtitle?: string }
  /** A character speaks. */
  | { type: 'say'; speaker: SpeakerId; text: string; mood?: Mood }
  /** Narration with no speaker (opening crawl, epilogue). */
  | { type: 'narrate'; text: string }
  /** A storyboard beat: what the camera shows here. Becomes an animated shot later. */
  | { type: 'beat'; text: string };

export interface Cutscene {
  id: string;
  steps: readonly CutsceneStep[];
}
