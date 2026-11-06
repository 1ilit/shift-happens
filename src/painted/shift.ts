/** Which crew is on: the same rooms, two different workplaces. */
export type Shift = 'day' | 'night';

/**
 * The working week, which is also the whole history of life: each act is one day of it,
 * and each day is a few hundred million years (or a few billion) after the last. Friday
 * is the day off.
 */
export const WEEK = [
  { day: 'Monday', era: '4,000,000,000 BC' },
  { day: 'Tuesday', era: '1,000,000,000 BC' },
  { day: 'Wednesday', era: '540,000,000 BC' },
  { day: 'Thursday', era: '375,000,000 BC' },
  { day: 'Friday', era: 'The first sunny day' },
] as const;

/** The title card for the start of a day: its name, and when it is. */
export function dayCard(day: number, act: string): [string, string] {
  const when = WEEK[day] ?? WEEK[0];
  return [when.day, `${when.era} · ${act}`];
}

/**
 * The workday clock, shared by every scene: the day of the week, the hour, and which
 * shift is on. Time doesn't tick by itself: it moves forward as the blob gets his work
 * done (see `advance`), and shifts only change when he punches the time clock. A
 * punch-card badge in the corner shows it all once he has clocked in.
 */
export class ShiftClock {
  private shift: Shift = 'day';
  private hours = 9;
  private day = 0;
  private open = false;
  private readonly badge: HTMLElement;
  private readonly when: HTMLElement;
  private readonly time: HTMLElement;
  private readonly listeners = new Set<(shift: Shift) => void>();

  constructor(overlay: HTMLElement) {
    this.badge = document.createElement('div');
    this.badge.className = 'shift-badge';
    this.badge.hidden = true;
    this.badge.setAttribute('role', 'status');
    const icon = document.createElement('span');
    icon.className = 'shift-icon';
    icon.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.className = 'shift-text';
    this.when = document.createElement('span');
    this.when.className = 'shift-label';
    this.time = document.createElement('span');
    this.time.className = 'shift-time';
    text.append(this.when, this.time);
    this.badge.append(icon, text);
    overlay.append(this.badge);
    this.render();
  }

  get now(): Shift {
    return this.shift;
  }

  /** The hour of the day, 0..24 (with fractions: 13.5 is half past one). */
  get hour(): number {
    return this.hours;
  }

  get clockedIn(): boolean {
    return this.open;
  }

  /** Clocked in: the badge shows the day and time from now on. */
  clockIn(): void {
    this.open = true;
    this.badge.hidden = false;
    this.render();
  }

  /** Time passes (work got done). */
  advance(hours: number): void {
    const total = this.hours + hours;
    this.day += Math.floor(total / 24);
    this.hours = total % 24;
    this.render();
    this.badge.classList.remove('tick');
    void this.badge.offsetWidth;
    this.badge.classList.add('tick');
  }

  /** A new shift starts, at an hour (rolling over to the next day if it's earlier). */
  set(shift: Shift, hour = this.hours): void {
    if (hour < this.hours) this.day++;
    this.hours = hour;
    const changed = shift !== this.shift;
    this.shift = shift;
    this.render();
    if (changed) for (const listener of this.listeners) listener(shift);
  }

  /** Straight to a day of the week, 9 AM, day shift (for jumping ahead). */
  startDay(day: number): void {
    this.day = day;
    this.hours = 9;
    this.set('day', 9);
    this.render();
  }

  /** Calls `listener` on every change of shift; returns a function that stops it. */
  onChange(listener: (shift: Shift) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private render(): void {
    const dayName = WEEK[this.day % WEEK.length]?.day ?? 'Monday';
    this.badge.dataset.shift = this.shift;
    this.when.textContent = `${dayName} · ${this.shift === 'day' ? 'Day shift' : 'Night shift'}`;
    this.time.textContent = clockFace(this.hours);
  }
}

/** 13.5 → "1:30 PM". */
function clockFace(hours: number): string {
  const whole = Math.floor(hours);
  const minutes = Math.round((hours - whole) * 60);
  const h12 = whole % 12 === 0 ? 12 : whole % 12;
  return `${h12}:${String(minutes).padStart(2, '0')} ${whole < 12 ? 'AM' : 'PM'}`;
}
