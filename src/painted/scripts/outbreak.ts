/**
 * Act 3's one story, "The Outbreak", shared between the bloodstream's scenes (the vein,
 * the heart, the gills): how far the hunt for the intruder has got.
 *
 * - quiet: before the alarm.
 * - trail: the alarm's gone off; follow the clues through the vein.
 * - heart: the trail leads to the heart; it's hiding in there.
 * - flushed: taken out, in the heart (the infected spot on the ventricle floor).
 */
export type OutbreakStage = 'quiet' | 'trail' | 'heart' | 'flushed';

export const outbreak: { stage: OutbreakStage; clues: Set<string> } = {
  stage: 'quiet',
  clues: new Set(),
};

/** The clues in the vein, all three needed. */
export const CLUES = ['cut', 'card', 'witness'] as const;

/** Act 3's day list. */
export const OUTBREAK_TASKS = [
  { id: 'trail', label: 'Follow the trail' },
  { id: 'flush', label: 'Take it out in the heart' },
] as const;
