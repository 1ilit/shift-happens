/** Everything that can end up in your inventory. */
export type ItemId = 'stickyNote' | 'glowbug' | 'idPhoto';

export interface ItemInfo {
  name: string;
  /** Chip colour in the inventory bar. */
  color: string;
  description: string;
}

export const ITEMS: Readonly<Record<ItemId, ItemInfo>> = {
  stickyNote: {
    name: 'Sticky note',
    color: '#ffe08a',
    description: 'A blank sticky note from the reception desk. Infinite uses, in theory.',
  },
  glowbug: {
    name: 'Glowbug',
    color: '#c8f56b',
    description: 'A bioluminescent bacterium. Glows when nervous, which is always.',
  },
  idPhoto: {
    name: 'ID photo',
    color: '#f2e6cf',
    description: 'Your staff photo. You look surprised. You were.',
  },
};
