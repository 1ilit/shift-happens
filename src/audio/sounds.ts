import { hz, noise, tone } from './synth';

/** Options for one play of a sound: higher or lower, louder or softer. */
export interface PlayOptions {
  /** Pitch multiplier (1 = as designed). */
  pitch?: number;
  /** Volume multiplier (1 = as designed). */
  volume?: number;
}

type SoundFn = (ctx: AudioContext, out: AudioNode, t: number, o: Required<PlayOptions>) => void;

/**
 * Every sound effect, synthesized: squishy, soft and a little toy-like, to match the
 * crayon look. Each plays once at time `t` into `out`.
 */
export const SOUNDS = {
  /** A footstep, for a blob: a soft wet squelch. */
  step: (ctx, out, t, o) => {
    noise(ctx, out, t, {
      freq: 420 * o.pitch,
      to: 180,
      type: 'lowpass',
      duration: 0.09,
      volume: 0.1 * o.volume,
    });
    tone(ctx, out, t, { freq: 170 * o.pitch, to: 110, duration: 0.07, volume: 0.06 * o.volume });
  },
  /** One letter of someone talking (pitched per speaker). */
  blip: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 520 * o.pitch,
      type: 'triangle',
      duration: 0.055,
      volume: 0.11 * o.volume,
      cutoff: 2600,
    });
  },
  /** One letter of the narrator: a soft pencil tap. */
  tap: (ctx, out, t, o) => {
    noise(ctx, out, t, { freq: 3200 * o.pitch, q: 2, duration: 0.025, volume: 0.065 * o.volume });
  },
  /** Moving on to the next line. */
  click: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 1300 * o.pitch,
      type: 'triangle',
      duration: 0.035,
      volume: 0.04 * o.volume,
    });
  },
  /** Popping into being. */
  pop: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 320 * o.pitch,
      to: 920 * o.pitch,
      duration: 0.13,
      volume: 0.13 * o.volume,
    });
  },
  /** Popping out of it. */
  unpop: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 820 * o.pitch,
      to: 260 * o.pitch,
      duration: 0.13,
      volume: 0.1 * o.volume,
    });
  },
  /** A squishy spring. */
  boing: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 210 * o.pitch,
      to: 420 * o.pitch,
      duration: 0.32,
      volume: 0.12 * o.volume,
      vibrato: [16, 35],
    });
  },
  /** A hop through the air. */
  hop: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 300 * o.pitch,
      to: 700 * o.pitch,
      duration: 0.14,
      volume: 0.08 * o.volume,
      type: 'triangle',
      cutoff: 2000,
    });
  },
  /** Getting bonked. */
  bonk: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 190 * o.pitch,
      to: 80,
      duration: 0.18,
      volume: 0.2 * o.volume,
      type: 'triangle',
    });
    noise(ctx, out, t, { freq: 900, duration: 0.06, volume: 0.12 * o.volume });
  },
  /** Ticking something off the checklist: a pencil scratch and a little chime. */
  tick: (ctx, out, t, o) => {
    noise(ctx, out, t, { freq: 2800, to: 4200, q: 1.5, duration: 0.14, volume: 0.1 * o.volume });
    tone(ctx, out, t, { freq: hz(15), duration: 0.35, volume: 0.07 * o.volume, delay: 0.1 });
    tone(ctx, out, t, { freq: hz(22), duration: 0.5, volume: 0.06 * o.volume, delay: 0.18 });
  },
  /** An achievement: a bright little arpeggio. */
  achieve: (ctx, out, t, o) => {
    [15, 19, 22, 27].forEach((n, i) =>
      tone(ctx, out, t, {
        freq: hz(n),
        type: 'triangle',
        duration: 0.5 - i * 0.05,
        volume: 0.07 * o.volume,
        delay: i * 0.08,
        cutoff: 4000,
      }),
    );
  },
  /** Picking something up. */
  pickup: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 620 * o.pitch,
      to: 1240 * o.pitch,
      duration: 0.12,
      volume: 0.09 * o.volume,
    });
    tone(ctx, out, t, { freq: 930 * o.pitch, duration: 0.2, volume: 0.06 * o.volume, delay: 0.09 });
  },
  /** A camera shutter. */
  shutter: (ctx, out, t, o) => {
    noise(ctx, out, t, { freq: 5000, type: 'highpass', duration: 0.04, volume: 0.18 * o.volume });
    noise(ctx, out, t, { freq: 2200, duration: 0.07, volume: 0.14 * o.volume, delay: 0.06 });
  },
  /** The time clock: ka-CHUNK. */
  punch: (ctx, out, t, o) => {
    noise(ctx, out, t, { freq: 1800, duration: 0.05, volume: 0.15 * o.volume });
    noise(ctx, out, t, {
      freq: 600,
      type: 'lowpass',
      duration: 0.16,
      volume: 0.25 * o.volume,
      delay: 0.12,
    });
    tone(ctx, out, t, { freq: 140, to: 60, duration: 0.18, volume: 0.2 * o.volume, delay: 0.12 });
  },
  /** The end-of-shift bell (and the day crew clocking in). */
  bell: (ctx, out, t, o) => {
    for (const [n, v] of [
      [15, 0.12],
      [27, 0.05],
      [34, 0.03],
    ] as const) {
      tone(ctx, out, t, { freq: hz(n), duration: 1.6, volume: v * o.volume });
    }
  },
  /** The night crew clocking in: a low, soft two-note chime. */
  night: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: hz(-2),
      duration: 1.4,
      attack: 0.08,
      volume: 0.1 * o.volume,
      type: 'triangle',
      cutoff: 1500,
    });
    tone(ctx, out, t, {
      freq: hz(-9),
      duration: 1.8,
      attack: 0.08,
      volume: 0.1 * o.volume,
      type: 'triangle',
      cutoff: 1500,
      delay: 0.32,
    });
  },
  /** An alarm: a two-tone siren, WEE-OO WEE-OO WEE-OO. */
  siren: (ctx, out, t, o) => {
    for (let k = 0; k < 3; k++) {
      const at = k * 0.8;
      for (const [from, to, delay] of [
        [640, 980, at],
        [980, 620, at + 0.4],
      ] as const) {
        tone(ctx, out, t, {
          freq: from * o.pitch,
          to: to * o.pitch,
          duration: 0.42,
          attack: 0.18,
          delay,
          volume: 0.09 * o.volume,
          type: 'sawtooth',
          cutoff: 2200,
          detune: 8,
        });
      }
    }
  },
  /** A vent erupting: a rising whoosh. */
  erupt: (ctx, out, t, o) => {
    noise(ctx, out, t, {
      freq: 180,
      to: 1400,
      type: 'lowpass',
      duration: 1.1,
      attack: 0.25,
      volume: 0.22 * o.volume,
    });
  },
  /** A soft drum, for the couch's groove. */
  thump: (ctx, out, t, o) => {
    tone(ctx, out, t, { freq: 150 * o.pitch, to: 48, duration: 0.22, volume: 0.32 * o.volume });
    noise(ctx, out, t, {
      freq: 600,
      to: 200,
      type: 'lowpass',
      duration: 0.05,
      volume: 0.06 * o.volume,
    });
  },
  /** The couch's band: a hi-hat... */
  hat: (ctx, out, t, o) => {
    noise(ctx, out, t, { freq: 7500 * o.pitch, q: 1, duration: 0.035, volume: 0.035 * o.volume });
  },
  /** A crash cymbal: a long bright wash of noise. */
  crash: (ctx, out, t, o) => {
    noise(ctx, out, t, {
      freq: 9000 * o.pitch,
      to: 5000,
      type: 'highpass',
      q: 0.5,
      duration: 1.1,
      volume: 0.07 * o.volume,
    });
    noise(ctx, out, t, { freq: 4200 * o.pitch, q: 0.7, duration: 0.25, volume: 0.05 * o.volume });
  },
  /** ...a snare... */
  snare: (ctx, out, t, o) => {
    noise(ctx, out, t, { freq: 1800 * o.pitch, q: 0.8, duration: 0.13, volume: 0.13 * o.volume });
    tone(ctx, out, t, { freq: 230 * o.pitch, to: 170, duration: 0.06, volume: 0.06 * o.volume });
  },
  /** ...a round little bass (C3, pitched)... */
  bass: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: hz(-21) * o.pitch,
      type: 'triangle',
      duration: 0.24,
      volume: 0.2 * o.volume,
      cutoff: 900,
    });
  },
  /** ...and one note of a soft electric piano (C4, pitched). */
  keys: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: hz(-9) * o.pitch,
      type: 'triangle',
      duration: 0.16,
      volume: 0.04 * o.volume,
      cutoff: 2200,
    });
  },
  /** A drop gulped on the beat: a bubbly little note (pitched to the tune). */
  gulp: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: hz(3) * o.pitch,
      to: hz(7) * o.pitch,
      type: 'triangle',
      duration: 0.18,
      volume: 0.17 * o.volume,
      cutoff: 3000,
    });
    tone(ctx, out, t, {
      freq: hz(15) * o.pitch,
      duration: 0.08,
      volume: 0.05 * o.volume,
      delay: 0.03,
    });
  },
  /** Being swallowed (or swallowing). */
  slurp: (ctx, out, t, o) => {
    noise(ctx, out, t, { freq: 350, to: 1600, q: 3, duration: 0.45, volume: 0.2 * o.volume });
    tone(ctx, out, t, {
      freq: 180,
      to: 520,
      duration: 0.4,
      volume: 0.1 * o.volume,
      vibrato: [22, 30],
    });
  },
  /** The rubber duck. */
  squeak: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 1350 * o.pitch,
      to: 1750 * o.pitch,
      type: 'square',
      duration: 0.2,
      volume: 0.05 * o.volume,
      cutoff: 3200,
      vibrato: [30, 60],
    });
  },
  /** Paper: a close-up opening or closing. */
  paper: (ctx, out, t, o) => {
    noise(ctx, out, t, {
      freq: 2400 * o.pitch,
      to: 1400,
      q: 0.8,
      duration: 0.2,
      attack: 0.04,
      volume: 0.1 * o.volume,
    });
  },
  /** Grabbing a knot in a puzzle (pitch up to let go). */
  grab: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 640 * o.pitch,
      type: 'triangle',
      duration: 0.06,
      volume: 0.07 * o.volume,
    });
  },
  /** A puzzle solved: up a scale to a bell. */
  solve: (ctx, out, t, o) => {
    [3, 7, 10, 15, 19].forEach((n, i) =>
      tone(ctx, out, t, {
        freq: hz(n),
        type: 'triangle',
        duration: 0.3,
        volume: 0.07 * o.volume,
        delay: i * 0.07,
        cutoff: 3500,
      }),
    );
    tone(ctx, out, t, { freq: hz(22), duration: 1.2, volume: 0.08 * o.volume, delay: 0.4 });
  },
  /** A snore: a fluttery breath in, then a soft whistly puff out. */
  snore: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 74 * o.pitch,
      to: 92 * o.pitch,
      type: 'sawtooth',
      attack: 0.5,
      duration: 1.1,
      volume: 0.09 * o.volume,
      cutoff: 420,
      vibrato: [26, 9],
    });
    noise(ctx, out, t, {
      freq: 320,
      to: 620,
      q: 1.5,
      attack: 0.5,
      duration: 1.1,
      volume: 0.05 * o.volume,
    });
    noise(ctx, out, t, {
      freq: 1400,
      to: 700,
      q: 0.8,
      attack: 0.15,
      duration: 0.9,
      volume: 0.035 * o.volume,
      delay: 1.35,
    });
    tone(ctx, out, t, {
      freq: 980 * o.pitch,
      to: 1350 * o.pitch,
      attack: 0.1,
      duration: 0.5,
      volume: 0.025 * o.volume,
      delay: 1.45,
    });
  },
  /** A drip of water. */
  drip: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 1500 * o.pitch,
      to: 500 * o.pitch,
      duration: 0.1,
      volume: 0.1 * o.volume,
    });
  },
  /** The pistol shrimp: a sharp crack and a fizz of bubbles. */
  snap: (ctx, out, t, o) => {
    noise(ctx, out, t, { freq: 3000 * o.pitch, q: 0.7, duration: 0.05, volume: 0.32 * o.volume });
    tone(ctx, out, t, { freq: 1800 * o.pitch, to: 300, duration: 0.05, volume: 0.12 * o.volume });
    noise(ctx, out, t, {
      freq: 5000,
      to: 2000,
      q: 1,
      duration: 0.3,
      volume: 0.05 * o.volume,
      delay: 0.04,
    });
  },
  /** Something soft shutting tight (an anemone, poked): a quick wet thup. */
  squelch: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 420 * o.pitch,
      to: 160 * o.pitch,
      duration: 0.12,
      volume: 0.12 * o.volume,
    });
    noise(ctx, out, t, {
      freq: 700,
      to: 250,
      type: 'lowpass',
      duration: 0.1,
      volume: 0.07 * o.volume,
    });
  },
  /** Something poked into water: a round little bloop. */
  plop: (ctx, out, t, o) => {
    tone(ctx, out, t, {
      freq: 380 * o.pitch,
      to: 900 * o.pitch,
      duration: 0.09,
      volume: 0.12 * o.volume,
    });
    tone(ctx, out, t, {
      freq: 700 * o.pitch,
      to: 1250 * o.pitch,
      duration: 0.06,
      volume: 0.05 * o.volume,
      delay: 0.07,
    });
    noise(ctx, out, t, { freq: 900, to: 400, q: 1.2, duration: 0.12, volume: 0.04 * o.volume });
  },
  /** One letter of the opening crawl: a typewriter-ish tick. */
  type: (ctx, out, t, o) => {
    noise(ctx, out, t, { freq: 2600 * o.pitch, q: 3, duration: 0.03, volume: 0.06 * o.volume });
  },
} satisfies Record<string, SoundFn>;

export type SoundId = keyof typeof SOUNDS;
