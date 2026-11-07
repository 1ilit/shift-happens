import { hz, noise, tone } from './synth';

/**
 * Background music, played live by a little step sequencer. Each scene has its own band:
 * a pad, a lead instrument, a bass line and some percussion, picked to fit the place
 * (lonely sonar in the vent, cheery hold music at onboarding, lo-fi jazz in the
 * office...). On the night shift the same chords play muffled, with a music box for a
 * lead and no drums.
 */

/** How the lead plays a note. */
type Lead = 'pluck' | 'marimba' | 'rhodes' | 'bell' | 'glide' | 'steel' | 'kalimba';
/** How the bass moves. */
type Bass = 'none' | 'round' | 'bouncy' | 'walking';
/** What keeps time. */
type Perc = 'none' | 'shaker' | 'brush' | 'rim' | 'sonar';

interface Track {
  /** Beats per minute (each step is an eighth note; a chord lasts one bar). */
  bpm: number;
  /** Chord tones, in semitones from A4. The first is the bass note. */
  chords: readonly (readonly number[])[];
  /** The pad under it all: how bright, how loud, and whether it wavers. */
  pad: { cutoff: number; volume: number; type: OscillatorType; waver?: boolean };
  lead: Lead;
  /** Chance per eighth note of a lead note, and how many semitones above the chord. */
  density: number;
  octave: number;
  bass: Bass;
  perc: Perc;
  /** How late the off-beats land (0 straight .. 0.33 heavy swing), as part of a step. */
  swing?: number;
  /** Little rising bubbles now and then (underwater places). */
  bubbles?: boolean;
}

export const TRACKS = {
  /** Scene 1, the deep vent: alone in the dark. Whale-song glides, sonar, bubbles. */
  vent: {
    bpm: 54,
    chords: [
      [-31, -19, -12, -9, -5],
      [-35, -23, -16, -12, -7],
    ],
    pad: { cutoff: 900, volume: 0.04, type: 'sine', waver: true },
    lead: 'glide',
    density: 0.1,
    octave: 12,
    bass: 'none',
    perc: 'sonar',
    bubbles: true,
  },
  /** Scene 2, onboarding: first-day cheer, like corporate hold music. Marimba and shaker. */
  onboarding: {
    bpm: 100,
    chords: [
      [-33, -21, -17, -14, -10],
      [-36, -24, -12, -9, -5],
      [-40, -28, -12, -9, -5],
      [-38, -26, -10, -7, -5],
    ],
    pad: { cutoff: 1400, volume: 0.025, type: 'triangle' },
    lead: 'marimba',
    density: 0.6,
    octave: 12,
    bass: 'bouncy',
    perc: 'shaker',
  },
  /** The microscope ledge: hushed wonder, like a science documentary. Glassy bells. */
  ledge: {
    bpm: 66,
    chords: [
      [-29, -17, -10, -6, -1],
      [-32, -20, -13, -8, -5],
    ],
    pad: { cutoff: 1800, volume: 0.035, type: 'sine', waver: true },
    lead: 'bell',
    density: 0.28,
    octave: 24,
    bass: 'none',
    perc: 'none',
    bubbles: true,
  },
  /** Scene 3, the office floor: lo-fi elevator jazz. Electric piano, walking bass, brushes. */
  office: {
    bpm: 76,
    chords: [
      [-40, -28, -17, -12, -9],
      [-41, -29, -19, -14, -10],
      [-43, -31, -21, -16, -12],
      [-45, -33, -22, -17, -14],
    ],
    pad: { cutoff: 1100, volume: 0.03, type: 'triangle' },
    lead: 'rhodes',
    density: 0.32,
    octave: 12,
    bass: 'walking',
    perc: 'brush',
    swing: 0.22,
  },
  /** The break room: a bossa nova from the vending machine. Nylon pluck and rim clicks. */
  breakroom: {
    bpm: 92,
    chords: [
      [-36, -24, -17, -14, -10],
      [-43, -31, -22, -19, -14],
      [-38, -26, -15, -10, -7],
      [-45, -33, -22, -17, -14],
    ],
    pad: { cutoff: 1000, volume: 0.025, type: 'triangle' },
    lead: 'pluck',
    density: 0.45,
    octave: 12,
    bass: 'round',
    perc: 'rim',
  },
  /** Act 2, the tide pool: sunny beach-shuttle calypso. Steel pan and shaker. */
  tidepool: {
    bpm: 104,
    chords: [
      [-31, -19, -15, -12, -7],
      [-26, -14, -10, -7, -2],
      [-38, -22, -19, -15, -10],
      [-36, -24, -12, -8, -5],
    ],
    pad: { cutoff: 1600, volume: 0.022, type: 'triangle' },
    lead: 'steel',
    density: 0.55,
    octave: 12,
    bass: 'bouncy',
    perc: 'shaker',
    swing: 0.12,
  },
  /** Act 2, inside the leaf: a sunny greenhouse. Kalimba over a warm pad, a gentle shaker. */
  leaf: {
    bpm: 86,
    chords: [
      [-33, -21, -14, -10, -2],
      [-31, -19, -12, -7, -3],
      [-28, -16, -9, -5, 0],
      [-31, -19, -12, -8, -3],
    ],
    pad: { cutoff: 1500, volume: 0.03, type: 'triangle', waver: true },
    lead: 'kalimba',
    density: 0.5,
    octave: 12,
    bass: 'round',
    perc: 'shaker',
  },
  /** Under the cuticle: the sun right there. Slow, hushed, shimmering. */
  /** Scene 6, the bloodstream: a slow heartbeat bass, warm rhodes, rimshots. Moody. */
  blood: {
    bpm: 72,
    chords: [
      [-33, -21, -16, -12, -9],
      [-29, -17, -12, -9, -5],
      [-31, -19, -14, -10, -7],
      [-36, -24, -17, -12, -8],
    ],
    pad: { cutoff: 900, volume: 0.035, type: 'sawtooth', waver: true },
    lead: 'rhodes',
    density: 0.3,
    octave: 12,
    bass: 'round',
    perc: 'rim',
    swing: 0.08,
  },
  /** Scene 7, the beach: breezy marimba and brushes, hopeful, nearly there. */
  beach: {
    bpm: 96,
    chords: [
      [-28, -16, -12, -9, -4],
      [-33, -21, -16, -12, -9],
      [-26, -14, -10, -7, -2],
      [-31, -19, -14, -10, -7],
    ],
    pad: { cutoff: 1800, volume: 0.028, type: 'triangle', waver: true },
    lead: 'marimba',
    density: 0.45,
    octave: 12,
    bass: 'walking',
    perc: 'brush',
    swing: 0.15,
  },
  canopy: {
    bpm: 58,
    chords: [
      [-33, -21, -14, -10, -2],
      [-28, -16, -9, -5, 0],
    ],
    pad: { cutoff: 2200, volume: 0.04, type: 'sine', waver: true },
    lead: 'bell',
    density: 0.25,
    octave: 24,
    bass: 'none',
    perc: 'none',
  },
} satisfies Record<string, Track>;

export type TrackId = keyof typeof TRACKS;

/** How far ahead notes are scheduled, and how often the scheduler wakes. */
const LOOKAHEAD = 0.25;
const WAKE_MS = 60;
/** The bossa clave, over two bars of eighth notes. */
const CLAVE = new Set([0, 3, 6, 10, 12]);

/** Plays one track on a loop until stopped. */
export class MusicPlayer {
  private step = 0;
  private nextTime: number;
  private readonly timer: number;
  private seed = 7;

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
    private readonly track: Track,
    private readonly isNight: () => boolean,
  ) {
    this.nextTime = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), WAKE_MS);
    this.schedule();
  }

  stop(): void {
    window.clearInterval(this.timer);
  }

  private schedule(): void {
    const stepTime = 60 / this.track.bpm / 2;
    while (this.nextTime < this.ctx.currentTime + LOOKAHEAD) {
      const swing = this.step % 2 ? (this.track.swing ?? 0) * stepTime : 0;
      this.playStep(this.step, this.nextTime + swing, stepTime);
      this.step++;
      this.nextTime += stepTime;
    }
  }

  private playStep(step: number, t: number, stepTime: number): void {
    const { track } = this;
    const night = this.isNight();
    const bar = Math.floor(step / 8);
    const beat = step % 8;
    const chord = track.chords[bar % track.chords.length] ?? [];
    const [root = -33, ...tones] = chord;

    if (beat === 0) this.pad(tones, t, stepTime * 8, night);
    this.bass(root, tones, beat, t, stepTime);
    if (!night) this.perc(step, t);
    if (this.rand() < track.density * (night ? 0.6 : 1)) {
      const n = (tones[Math.floor(this.rand() * tones.length)] ?? 0) + track.octave;
      this.lead(night ? 'bell' : track.lead, night ? n + 12 : n, t, stepTime);
    }
    if (track.bubbles && this.rand() < 0.08) {
      const base = 900 + this.rand() * 900;
      tone(this.ctx, this.out, t, { freq: base, to: base * 1.8, duration: 0.09, volume: 0.03 });
    }
  }

  /** The whole chord, slowly swelling (and, in some places, gently wavering). */
  private pad(tones: readonly number[], t: number, barTime: number, night: boolean): void {
    const { pad } = this.track;
    for (const n of tones) {
      tone(this.ctx, this.out, t, {
        freq: hz(n),
        type: pad.type,
        attack: barTime * 0.35,
        duration: barTime * 1.1,
        volume: pad.volume,
        cutoff: night ? pad.cutoff * 0.55 : pad.cutoff,
        detune: 7,
        ...(pad.waver ? { vibrato: [0.4, 1.5] as const } : {}),
      });
    }
  }

  private lead(kind: Lead, n: number, t: number, stepTime: number): void {
    const { ctx, out } = this;
    const f = hz(n);
    switch (kind) {
      case 'pluck':
        tone(ctx, out, t, {
          freq: f,
          type: 'triangle',
          duration: stepTime * 2.2,
          volume: 0.05,
          cutoff: 2400,
        });
        break;
      case 'marimba':
        // A woody knock: the note, plus a bright overtone that dies away fast.
        tone(ctx, out, t, { freq: f, duration: 0.45, volume: 0.06 });
        tone(ctx, out, t, { freq: f * 4, duration: 0.06, volume: 0.025 });
        break;
      case 'rhodes':
        // Electric piano: soft, round, a little tremolo, a hint of the octave.
        tone(ctx, out, t, { freq: f, duration: 1.1, volume: 0.05, vibrato: [5, 2] });
        tone(ctx, out, t, { freq: f * 2, duration: 0.5, volume: 0.012 });
        break;
      case 'bell':
        // Glassy: the note and an inharmonic shimmer, ringing out.
        tone(ctx, out, t, { freq: f, duration: 1.4, volume: 0.035 });
        tone(ctx, out, t, { freq: f * 2.76, duration: 0.6, volume: 0.01 });
        break;
      case 'steel':
        // A steel pan: bright, a quick dip in pitch, and a ringing overtone.
        tone(ctx, out, t, { freq: f * 1.02, to: f, duration: 0.6, volume: 0.05 });
        tone(ctx, out, t, { freq: f * 2.01, duration: 0.35, volume: 0.018 });
        break;
      case 'kalimba':
        // A thumb piano: a soft plink with a quick buzzy overtone.
        tone(ctx, out, t, { freq: f, duration: 0.7, volume: 0.055 });
        tone(ctx, out, t, { freq: f * 3.01, duration: 0.08, volume: 0.02 });
        break;
      case 'glide':
        // Whale song: sliding up into the note, slow to swell, slow to fade.
        tone(ctx, out, t, {
          freq: f * 0.89,
          to: f,
          attack: 0.5,
          duration: 2.6,
          volume: 0.035,
          vibrato: [3, 4],
        });
        break;
    }
  }

  private bass(
    root: number,
    tones: readonly number[],
    beat: number,
    t: number,
    stepTime: number,
  ): void {
    const { ctx, out } = this;
    const play = (n: number, length: number, volume = 0.13): void =>
      tone(ctx, out, t, { freq: hz(n), duration: stepTime * length, volume, cutoff: 600 });
    switch (this.track.bass) {
      case 'round':
        // Root, then the fifth: the bossa way.
        if (beat === 0) play(root, 2.6);
        if (beat === 3) play(root + 7, 2.2, 0.1);
        break;
      case 'bouncy':
        if (beat === 0 || beat === 4) play(root, 0.9);
        if (beat === 3 || beat === 7) play(root + 12, 0.7, 0.08);
        break;
      case 'walking':
        // A note every beat, walking up through the chord.
        if (beat % 2 === 0) {
          const walk = [root, root + 4, root + 7, (tones[0] ?? root + 12) - 12];
          play(walk[beat / 2] ?? root, 1.7, 0.12);
        }
        break;
      case 'none':
        break;
    }
  }

  private perc(step: number, t: number): void {
    const { ctx, out } = this;
    const beat = step % 8;
    switch (this.track.perc) {
      case 'shaker':
        noise(ctx, out, t, { freq: 6500, q: 1.2, duration: 0.05, volume: beat % 2 ? 0.03 : 0.015 });
        break;
      case 'brush':
        // A soft swish on two and four, and a whisper of ride on the off-beats.
        if (beat === 2 || beat === 6) {
          noise(ctx, out, t, {
            freq: 3000,
            to: 1800,
            q: 0.7,
            duration: 0.18,
            attack: 0.03,
            volume: 0.035,
          });
        } else if (beat % 2) {
          noise(ctx, out, t, { freq: 8000, type: 'highpass', duration: 0.03, volume: 0.014 });
        }
        break;
      case 'rim':
        if (CLAVE.has(step % 16)) {
          tone(ctx, out, t, { freq: 1750, type: 'triangle', duration: 0.03, volume: 0.04 });
          noise(ctx, out, t, { freq: 2500, q: 4, duration: 0.02, volume: 0.03 });
        }
        break;
      case 'sonar':
        // A ping every two bars, echoing away into the deep.
        if (step % 16 === 0) {
          for (let echo = 0; echo < 3; echo++) {
            tone(ctx, out, t, {
              freq: 1240,
              duration: 1.2,
              volume: 0.03 / (echo + 1),
              delay: echo * 0.45,
            });
          }
        }
        break;
      case 'none':
        break;
    }
  }

  /** The same pleasant randomness every time the track plays. */
  private rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
}
