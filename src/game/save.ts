/**
 * Progress saved in this browser only (localStorage). Every access is guarded: storage
 * can be blocked (private windows, embedded iframes) and the game must still run.
 */

const KEY = 'shift-happens.save.v1';

export interface SaveData {
  /** Campaign step to resume at. */
  step: number;
  /** Furthest campaign step ever reached; unlocks chapter select. */
  furthest: number;
}

export function loadSave(): SaveData | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<SaveData>;
    if (typeof data.step !== 'number' || typeof data.furthest !== 'number') return null;
    return { step: data.step, furthest: data.furthest };
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Saving is a convenience; ignore blocked storage.
  }
}

export function clearSave(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Ignore blocked storage.
  }
}
