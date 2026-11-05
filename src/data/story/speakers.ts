import type { SpeakerId } from '../../story/cutscene';

export interface SpeakerInfo {
  name: string;
  /** Placeholder portrait colour (CSS). */
  color: string;
  /** What they are, shown under the name. */
  role: string;
}

export const SPEAKERS: Readonly<Record<SpeakerId, SpeakerInfo>> = {
  you: { name: 'You', color: '#9ff0cf', role: 'New hire' },
  mito: { name: 'Mito', color: '#ffb38f', role: 'Mitochondrion · Powerhouse' },
  gary: { name: 'Gary', color: '#c9b8ff', role: 'Tardigrade · Senior Associate (500 Myr)' },
  hr: { name: 'HR', color: '#ffe08a', role: 'Horizontal-gene Resources' },
  recruiter: { name: 'The Recruiter', color: '#a8d8ff', role: 'Giant amoeba · Talent acquisition' },
  bigmac: { name: 'Big Mac', color: '#ff9ec7', role: 'Macrophage · Security' },
  ceo: { name: 'The CEO', color: '#e9e1ff', role: 'Bacterium · Founder' },
  flash: { name: 'Flash', color: '#f7a6c4', role: 'Protist · Staff photographer' },
  zip: { name: 'Zip', color: '#8fc3e8', role: 'Flagellate · Extremely tired' },
  narrator: { name: '', color: 'transparent', role: '' },
};
