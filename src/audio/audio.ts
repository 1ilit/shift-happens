import { MusicPlayer, TRACKS, type TrackId } from './music';
import { SOUNDS, type PlayOptions, type SoundId } from './sounds';

const MUTED_KEY = 'shift-happens.muted';
const MUSIC_OFF_KEY = 'shift-happens.music-off';
const SFX_OFF_KEY = 'shift-happens.sfx-off';
/** Overall mix: effects and music, relative to each other. */
const SFX_LEVEL = 0.9;
const MUSIC_LEVEL = 0.55;
/** Seconds for music to fade between tracks, and for the night muffle to sweep. */
const FADE = 0.8;
const DAY_CUTOFF = 9000;
const NIGHT_CUTOFF = 1300;

/**
 * The game's sound: one Web Audio context, an effects bus and a music bus (the music
 * runs through a filter that muffles it on the night shift). Browsers only allow sound
 * after the player interacts, so it starts on the first click or key press; until then,
 * sounds are skipped and the music waits.
 */
class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private player: { music: MusicPlayer; gain: GainNode } | null = null;
  private track: TrackId | null = null;
  private night = false;
  private mutedState = loadFlag(MUTED_KEY);
  private musicOff = loadFlag(MUSIC_OFF_KEY);
  private sfxOff = loadFlag(SFX_OFF_KEY);
  private readonly listeners = new Set<(muted: boolean) => void>();

  constructor() {
    const start = (): void => {
      this.unlock();
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
    };
    window.addEventListener('pointerdown', start);
    window.addEventListener('keydown', start);
  }

  get muted(): boolean {
    return this.mutedState;
  }

  /** Music on or off (settings), separately from the sound effects. */
  get musicOn(): boolean {
    return !this.musicOff;
  }

  set musicOn(on: boolean) {
    this.musicOff = !on;
    saveFlag(MUSIC_OFF_KEY, this.musicOff);
    const { ctx, musicBus } = this;
    if (ctx && musicBus)
      musicBus.gain.setTargetAtTime(on ? MUSIC_LEVEL : 0, ctx.currentTime, 0.05);
  }

  /** Sound effects on or off (settings). */
  get sfxOn(): boolean {
    return !this.sfxOff;
  }

  set sfxOn(on: boolean) {
    this.sfxOff = !on;
    saveFlag(SFX_OFF_KEY, this.sfxOff);
  }

  /** Plays a sound effect now (if sound has started). */
  play(id: SoundId, options: PlayOptions = {}): void {
    const { ctx, sfx } = this;
    if (!ctx || !sfx || this.mutedState || this.sfxOff) return;
    SOUNDS[id](ctx, sfx, ctx.currentTime, { pitch: 1, volume: 1, ...options });
  }

  /** The background music playing now (or waiting to start). */
  get current(): TrackId | null {
    return this.track;
  }

  /** Switches the background music (null for silence), fading between tracks. */
  music(id: TrackId | null): void {
    if (id === this.track) return;
    this.track = id;
    this.startTrack();
  }

  /** Night shift: the music goes muffled and music-boxy; day: back to bright. */
  setNight(night: boolean): void {
    this.night = night;
    const { ctx, musicFilter } = this;
    if (!ctx || !musicFilter) return;
    musicFilter.frequency.setTargetAtTime(
      night ? NIGHT_CUTOFF : DAY_CUTOFF,
      ctx.currentTime,
      FADE / 3,
    );
  }

  toggleMute(): void {
    this.mutedState = !this.mutedState;
    saveFlag(MUTED_KEY, this.mutedState);
    const { ctx, master } = this;
    if (ctx && master) master.gain.setTargetAtTime(this.mutedState ? 0 : 1, ctx.currentTime, 0.05);
    for (const listener of this.listeners) listener(this.mutedState);
  }

  onMuteChange(listener: (muted: boolean) => void): void {
    this.listeners.add(listener);
  }

  /** Creates the audio context (on the first interaction) and starts any waiting music. */
  private unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.mutedState ? 0 : 1;
    this.master.connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = SFX_LEVEL;
    this.sfx.connect(this.master);
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = this.night ? NIGHT_CUTOFF : DAY_CUTOFF;
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.musicOff ? 0 : MUSIC_LEVEL;
    this.musicFilter.connect(this.musicBus).connect(this.master);
    this.startTrack();
  }

  private startTrack(): void {
    const { ctx, musicFilter } = this;
    if (!ctx || !musicFilter) return;
    const old = this.player;
    if (old) {
      old.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 3);
      window.setTimeout(() => {
        old.music.stop();
        old.gain.disconnect();
      }, FADE * 1500);
    }
    this.player = null;
    if (!this.track) return;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, ctx.currentTime, FADE / 3);
    gain.connect(musicFilter);
    const music = new MusicPlayer(ctx, gain, TRACKS[this.track], () => this.night);
    this.player = { music, gain };
  }
}

function loadFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function saveFlag(key: string, on: boolean): void {
  try {
    localStorage.setItem(key, on ? '1' : '0');
  } catch {
    // Storage unavailable: the setting just won't be remembered.
  }
}

/** The one sound system everything plays through. */
export const audio = new AudioEngine();
