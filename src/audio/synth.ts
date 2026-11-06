/**
 * Tiny building blocks for synthesized sound: a tone with an envelope (and an optional
 * pitch slide), and a burst of filtered noise. Every sound and instrument in the game is
 * made from these, so there are no audio files to load.
 */

export interface ToneOptions {
  /** Start and (optionally) end frequency in Hz; the pitch slides between them. */
  freq: number;
  to?: number;
  type?: OscillatorType;
  /** Seconds to rise to full volume, and the whole length. */
  attack?: number;
  duration: number;
  volume?: number;
  /** A lowpass filter's cutoff, in Hz (none if unset). */
  cutoff?: number;
  /** Seconds after `when` to start. */
  delay?: number;
  /** A wobble in pitch: [speed in Hz, depth in Hz]. */
  vibrato?: readonly [number, number];
  /** Slightly detuned twin, for a softer, chorused sound (cents). */
  detune?: number;
}

/** Plays one enveloped note into `out` at `when` (context time). */
export function tone(ctx: AudioContext, out: AudioNode, when: number, o: ToneOptions): void {
  const start = when + (o.delay ?? 0);
  const end = start + o.duration;
  const gain = ctx.createGain();
  const peak = o.volume ?? 0.3;
  const attack = Math.min(o.attack ?? 0.005, o.duration * 0.5);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(peak, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  let head: AudioNode = gain;
  if (o.cutoff) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = o.cutoff;
    gain.connect(filter);
    head = filter;
  }
  head.connect(out);
  const voices = o.detune ? [-o.detune, o.detune] : [0];
  for (const cents of voices) {
    const osc = ctx.createOscillator();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.freq, start);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, end);
    osc.detune.value = cents;
    if (o.vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = o.vibrato[0];
      depth.gain.value = o.vibrato[1];
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(start);
      lfo.stop(end);
    }
    osc.connect(gain);
    osc.start(start);
    osc.stop(end + 0.05);
  }
}

export interface NoiseOptions {
  duration: number;
  volume?: number;
  /** Band or lowpass filter: its frequency (and optionally where it sweeps to). */
  freq: number;
  to?: number;
  type?: BiquadFilterType;
  q?: number;
  attack?: number;
  delay?: number;
}

let noiseBuffer: AudioBuffer | null = null;

/** A burst of filtered white noise: whooshes, splashes, scratches, shutters. */
export function noise(ctx: AudioContext, out: AudioNode, when: number, o: NoiseOptions): void {
  noiseBuffer ??= makeNoise(ctx);
  const start = when + (o.delay ?? 0);
  const end = start + o.duration;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = o.type ?? 'bandpass';
  filter.Q.value = o.q ?? 1;
  filter.frequency.setValueAtTime(o.freq, start);
  if (o.to) filter.frequency.exponentialRampToValueAtTime(o.to, end);
  const gain = ctx.createGain();
  const attack = Math.min(o.attack ?? 0.005, o.duration * 0.5);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(o.volume ?? 0.3, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  src.connect(filter).connect(gain).connect(out);
  src.start(start, Math.random());
  src.stop(end + 0.05);
}

function makeNoise(ctx: AudioContext): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A note name's frequency: semitones above A4 (440 Hz). */
export function hz(semitones: number): number {
  return 440 * 2 ** (semitones / 12);
}
