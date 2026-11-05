import type { Cutscene } from '../story/cutscene';
import type { ChapterDef } from '../adventure/types';
import { ACT1_VENT } from './chapters/act1-vent';
import {
  ACT2_TIDE_POOL,
  ACT3_LEAF,
  ACT4_UNDERGROUND,
  ACT5_BLOODSTREAM,
  ACT6_REEF,
  ACT7_SURFACE,
} from './chapters/placeholders';
import {
  AFTER_ACT1,
  AFTER_ACT2,
  AFTER_ACT3,
  AFTER_ACT4,
  AFTER_ACT5,
  AFTER_ACT6,
  CREDITS,
  ENDING,
  INTRO,
} from './story/cutscenes';

export type CampaignStep =
  | { kind: 'cutscene'; label: string; cutscene: Cutscene }
  | { kind: 'chapter'; label: string; chapter: ChapterDef };

const level = (label: string, chapter: ChapterDef): CampaignStep => ({
  kind: 'chapter',
  label,
  chapter,
});
const scene = (label: string, cutscene: Cutscene): CampaignStep => ({
  kind: 'cutscene',
  label,
  cutscene,
});

/** The whole game, start to finish. Progress is saved as an index into this list. */
export const CAMPAIGN: readonly CampaignStep[] = [
  scene('Intro', INTRO),
  level('Act 1 · Onboarding', ACT1_VENT),
  scene('Mito', AFTER_ACT1),
  level('Act 2 · Probation', ACT2_TIDE_POOL),
  scene('Transfer', AFTER_ACT2),
  level('Act 3 · Facilities', ACT3_LEAF),
  scene('Restructuring', AFTER_ACT3),
  level('Act 4 · IT & Networking', ACT4_UNDERGROUND),
  scene('Downsized', AFTER_ACT4),
  level('Act 5 · Security', ACT5_BLOODSTREAM),
  scene('Gesundheit', AFTER_ACT5),
  level('Act 6 · Partnerships', ACT6_REEF),
  scene('Promotion', AFTER_ACT6),
  level('Act 7 · The Corner Office', ACT7_SURFACE),
  scene('Ending', ENDING),
  scene('Credits', CREDITS),
];
