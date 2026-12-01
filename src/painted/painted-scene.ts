import { audio } from '../audio/audio';
import type { Texture } from 'three';
import {
  CanvasTexture,
  Color,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene as ThreeScene,
  SRGBColorSpace,
} from 'three';
import { cutDepthSprites } from '../art/layers';
import { pencilDraw } from '../art/pencil';
import type { Scene } from '../core/scene';
import { damp, lerp } from '../core/math';
import type { GameContext } from '../game-context';
import { decalCanvas, type Drawing } from '../render/blob/blob-decals';
import { PLAYER_LOOK, type CellLook } from '../render/blob/cell-look';
import type { Pointer } from '../systems/pointer';
import { cursor } from '../ui/cursors';
import { Actor } from './actor';
import { Atmosphere } from './atmosphere';
import type { Line } from './cast';
import type { Achievements } from './achievements';
import type { Checklist } from './checklist';
import type { Holding } from './holding';
import { CloseUpView } from './close-up';
import { DepthLayers } from './depth-layers';
import { DialogueBox } from './dialogue';
import type { Hotspot, Poke, Puppet, SceneApi, Spot } from './scene-api';
import type { Shift, ShiftClock } from './shift';
import type { Career } from './career';
import { showEnding } from './ending';
import { writeNote } from './note-input';
import { Snooze } from './snooze';
import type { PaintedSceneSpec } from './scene-spec';
import { clampToWalkable, type Px } from './walk';
import { Waters } from './water';

/** Character size in pixels per model unit at the back and front of the scene (depth cue). */
const SCALE_BACK = 120;
const SCALE_FRONT = 150;
/** How much of the scene is visible top to bottom, in painting pixels. */
const VIEW_HEIGHT = 1080;
/** Seconds of being born (popping into being, then a moment to take it in). */
const BIRTH_TIME = 2.2;
/** How far before the exit the blob is turned back while he can't leave yet. */
const EXIT_GUARD_ZONE = 160;
/** The night shift's look, unless a scene has its own. */
const DEFAULT_NIGHT = { tint: 0x6070b0, sky: 0x5a64a8, ground: 0x141428 };
/** Seconds the light takes to change over at a shift change. */
const SHIFT_FADE = 0.7;

export interface PaintedSceneOptions {
  spec: PaintedSceneSpec;
  pointer: Pointer;
  /** Where the dialogue box and labels go. */
  overlay: HTMLElement;
  /** The checklist note, shared by every scene. */
  checklist: Checklist;
  /** Achievements, shared by every scene. */
  achievements: Achievements;
  /** What the blob is carrying, shared by every scene. */
  holding: Holding;
  /** Day shift or night shift, shared by every scene. */
  shift: ShiftClock;
  /** The blob's goal, his day-off request, and who he's helped. */
  career: Career;
  /** Development only: where in the scene to skip ahead to (`?at=`). */
  checkpoint?: string | null;
  /** Called once when the blob walks off through the scene's exit. */
  onExit: () => void;
  /** Called when the script ends the act (from here, or from a side area). */
  onFinishAct?: () => void;
  /** Called when the script sends the blob somewhere else (a side area). */
  travel?: (to: string) => void;
}

/**
 * A painted scene: a pencilled backdrop with 3D cells standing on it. Point and click to
 * walk, or click something to go and use it; the camera follows sideways. Coordinates are
 * painting pixels (y down), mapped to world space as (x, -y) under an orthographic camera.
 * What's in it comes from the spec, and what happens from the spec's script.
 */
export class PaintedScene implements Scene {
  private readonly world = new ThreeScene();
  // Deep enough for characters, who stand nearer the camera the further forward they are.
  private readonly camera = new OrthographicCamera(0, 1, 0, -1, -20000, 20000);
  private readonly spec: PaintedSceneSpec;
  private readonly player: Actor;
  private readonly actors: Actor[] = [];
  private readonly hotspots: Hotspot[] = [];
  private readonly pokes: Poke[] = [];
  private readonly depth: DepthLayers;
  private readonly atmosphere: Atmosphere;
  private readonly waters: Waters;
  private readonly dialogue: DialogueBox;
  private readonly checklist: Checklist;
  private readonly hoverLabel: HTMLElement;
  private readonly flashElement: HTMLElement;
  private readonly waiters: { test: () => boolean; resolve: () => void }[] = [];
  private readonly stepHooks = new Set<(dt: number) => void>();
  private readonly cleanups: (() => void)[] = [];
  private readonly disposables: { dispose(): void }[] = [];
  /** Everything drawn that the night darkens (the backdrop, cut-outs, props). */
  private readonly tinted: MeshBasicMaterial[] = [];
  /** 0 = full day light, 1 = full night; glides toward the shift that's on. */
  private nightness = 0;
  /** Sleepers, snoring. */
  private readonly snoozes: Snooze[] = [];
  /** A colour wash over the whole scene (autumn, say): its colour, and how strong (0..1). */
  private readonly moodColor = new Color(0xffffff);
  private mood = 0;
  private moodTarget = 0;
  /** Distance walked since the last footstep. */
  private stride = 0;
  private readonly arrived: Promise<void>;
  private resolveArrived: () => void = () => undefined;
  private arriving = true;
  /** Scripted moments and hotspot uses in progress; clicks wait while any are running. */
  private busy = 0;
  private exitGuard: { canLeave: () => boolean; onBlocked: () => Promise<void> } | null = null;
  private walkingBack = false;
  private cameraX = 0;
  /** Top of the view, in painting pixels (0 unless the scene is taller than the view). */
  private cameraY = 0;
  /** False until the camera has been placed once (then it glides). */
  private cameraSettled = false;
  private time = 0;
  private stepTime = 0;
  private birth = 0;
  private exited = false;
  private started = false;

  constructor(
    private readonly ctx: GameContext,
    private readonly options: PaintedSceneOptions,
  ) {
    const { spec } = options;
    this.spec = spec;

    // Draw the backdrop in coloured pencil up front (about a second), so it's ready when shown.
    const layout = spec.drawLayout();
    const painting = pencilDraw(layout);
    const texture = new CanvasTexture(painting);
    texture.colorSpace = SRGBColorSpace;
    const { width, height } = spec.size;
    const geometry = new PlaneGeometry(width, height);
    const material = new MeshBasicMaterial({ map: texture, toneMapped: false });
    const backdrop = new Mesh(geometry, material);
    backdrop.position.set(width / 2, -height / 2, -1000);
    backdrop.renderOrder = -1e6;
    this.world.add(backdrop);
    this.disposables.push(texture, geometry, material);
    this.tinted.push(material);
    this.depth = new DepthLayers(this.world, cutDepthSprites(painting, layout));
    this.atmosphere = new Atmosphere(this.world, spec);
    this.waters = new Waters(this.world, spec.waters ?? [], spec.drips ?? []);

    // The player arrives: born on the spot, or walking in from off-screen.
    const { arrival } = spec;
    this.player = this.addActor(PLAYER_LOOK, 'born' in arrival ? arrival.born : arrival.from);
    this.player.lookAt = () => this.cursorPoint();
    this.addSelfPoke();
    this.arrived = new Promise((resolve) => (this.resolveArrived = resolve));
    if ('born' in arrival) {
      this.player.hide();
    } else {
      void this.player.walkTo(arrival.to, false).then(() => this.finishArriving());
    }

    const { overlay } = options;
    this.dialogue = new DialogueBox(overlay, (line) => this.onLine(line));
    this.checklist = options.checklist;
    this.hoverLabel = document.createElement('div');
    this.hoverLabel.className = 'hotspot-label';
    this.hoverLabel.hidden = true;
    this.flashElement = document.createElement('div');
    this.flashElement.className = 'camera-flash';
    overlay.append(this.hoverLabel, this.flashElement);
    this.cameraX = this.clampCamera(this.player.pos[0]);
    this.cameraY = this.clampCameraY(this.player.pos[1]);
    // Start in whatever shift it is (coming into a side room at night, say).
    this.nightness = options.shift.now === 'night' ? 1 : 0;
  }

  enter(): void {
    this.ctx.renderer.setPost(null);
    this.warmUp();
    audio.music(this.spec.music ?? null);
    audio.setNight(this.options.shift.now === 'night');
    if ('born' in this.spec.arrival) {
      this.player.character.setMood('surprised');
      void this.player.pop(true);
    }
    if (!this.started) {
      this.started = true;
      void this.spec.script?.(this.api());
    }
  }

  /**
   * Sends every texture and shader to the GPU now, while the screen is still faded out,
   * so the first frames don't stall uploading them one by one.
   */
  private warmUp(): void {
    const { webgl } = this.ctx.renderer;
    this.world.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      for (const material of materials) {
        const { map } = material as { map?: Texture | null };
        if (map) webgl.initTexture(map);
      }
    });
    webgl.compile(this.world, this.camera);
  }

  /** Leaving for now: the scene keeps its state, in case the blob comes back. */
  exit(): void {
    this.ctx.renderer.webgl.domElement.style.cursor = '';
    this.hoverLabel.hidden = true;
  }

  /**
   * Coming back from a side area: the blob walks in from `from` to `to` (both painting
   * pixels), and everything else is as he left it.
   */
  returnAt(from: Px, to: Px): void {
    this.exited = false;
    this.arriving = true;
    this.player.pos = [...from];
    this.cameraSettled = false;
    void this.player.walkTo(to, false).then(() => this.finishArriving());
  }

  /** Gone for good: frees everything. */
  dispose(): void {
    for (const cleanup of this.cleanups) cleanup();
    for (const a of this.actors) a.dispose();
    this.dialogue.dispose();
    this.hoverLabel.remove();
    this.flashElement.remove();
    this.depth.dispose();
    this.atmosphere.dispose();
    this.waters.dispose();
    for (const d of this.disposables) d.dispose();
  }

  update(dt: number): void {
    this.stepTime += dt;
    const { pointer } = this.options;
    const { input } = this.ctx;
    if ('born' in this.spec.arrival && this.arriving) {
      this.birth += dt;
      if (this.birth >= BIRTH_TIME) {
        this.player.character.setMood('neutral');
        this.finishArriving();
      }
    }

    for (const actor of this.actors) {
      actor.onDuty = actor.shift === null || actor.shift === this.options.shift.now;
    }

    const clicked = pointer.wasClicked();
    if (this.dialogue.open) {
      if (clicked || input.wasPressed('confirm')) this.dialogue.advance();
    } else if (clicked && !this.arriving && this.busy === 0) {
      this.onClick(this.screenToPainting(pointer.x, pointer.y));
    }

    const [wasX, wasY] = this.player.pos;
    for (const actor of this.actors) actor.step(dt, this.scaleAt, SCALE_FRONT);
    this.footsteps(Math.hypot(this.player.pos[0] - wasX, this.player.pos[1] - wasY));
    for (const hook of this.stepHooks) hook(dt);
    this.guardTheExit();
    for (let i = this.waiters.length - 1; i >= 0; i--) {
      const waiter = this.waiters[i];
      if (waiter?.test()) {
        this.waiters.splice(i, 1);
        waiter.resolve();
      }
    }

    const canLeave = this.exitGuard?.canLeave() ?? true;
    if (!this.exited && canLeave && !this.arriving && this.pastExit(this.player.pos[0])) {
      this.exited = true;
      this.options.onExit();
    }
  }

  render(alpha: number, frameDt: number): void {
    const dt = Math.min(frameDt, 0.1);
    this.time += dt;
    const { webgl } = this.ctx.renderer;
    const canvas = webgl.domElement;
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);

    // Orthographic view, a fixed height of the painting tall; it follows the blob sideways,
    // and up and down too in scenes taller than the view.
    const viewH = VIEW_HEIGHT;
    const viewW = viewH * aspect;
    // Glide after the blob; on the first frame (or after a jump), start in the right place.
    const settled = this.cameraSettled;
    this.cameraSettled = true;
    const [followX, followY] = this.player.drawPos(alpha);
    this.cameraX = lerp(this.cameraX, this.clampCamera(followX, viewW), settled ? damp(4, dt) : 1);
    this.cameraY = lerp(this.cameraY, this.clampCameraY(followY), settled ? damp(3, dt) : 1);
    this.camera.left = this.cameraX - viewW / 2;
    this.camera.right = this.cameraX + viewW / 2;
    this.camera.top = -this.cameraY;
    this.camera.bottom = -this.cameraY - viewH;
    this.camera.updateProjectionMatrix();

    this.updateNight(dt);
    for (const snooze of this.snoozes) snooze.update(dt, this.player.pos);
    for (const actor of this.actors) actor.render(dt, this.time, this.scaleAt, alpha);
    this.dialogue.update(dt);
    this.updateHover();
    this.atmosphere.update(this.time);
    this.waters.update(
      dt,
      webgl,
      this.actors,
      { left: this.camera.left, right: this.camera.right },
      this.cameraX,
    );
    webgl.render(this.world, this.camera);
  }

  // ---- Script API ----

  /** Opens a close-up over the scene, as a script would (for dev shortcuts). */
  openCloseUp(make: (api: SceneApi) => Parameters<SceneApi['closeUp']>[0]): Promise<void> {
    const api = this.api();
    return api.closeUp(make(api));
  }

  private api(): SceneApi {
    const { career } = this.options;
    return {
      player: this.player,
      checklist: this.checklist,
      arrived: this.arrived,
      addActor: (look, at, seed) => this.addActor(look, at, seed),
      addHotspot: (hotspot) => this.hotspots.push(hotspot),
      say: async (lines) => {
        await this.dialogue.say(lines);
        this.player.character.setMood(this.player.restMood);
      },
      wait: (seconds) => {
        const until = this.stepTime + seconds;
        return this.until(() => this.stepTime >= until);
      },
      until: (test) => this.until(test),
      cutscene: (run) => this.cutscene(run),
      flash: () => this.flash(),
      onStep: (hook) => {
        this.stepHooks.add(hook);
        return () => this.stepHooks.delete(hook);
      },
      travel: (to) => this.options.travel?.(to),
      isBusy: () => this.busy > 0 || this.dialogue.open,
      holding: this.options.holding,
      achieve: (id) => this.options.achievements.unlock(id),
      achieved: (id) => this.options.achievements.has(id),
      addGlow: (at, size, color) => this.atmosphere.addControlledGlow(at, size, color),
      card: (title, subtitle) => this.card(title, subtitle),
      closeUp: (spec) =>
        this.cutscene(async () => {
          audio.play('paper');
          await new CloseUpView(this.options.overlay, spec, {
            open: () => this.dialogue.open,
            advance: () => this.dialogue.advance(),
          }).closed;
          audio.play('paper', { pitch: 0.8 });
        }),
      overlay: this.options.overlay,
      addPuppet: (frames, at, size, sortY) => this.addPuppet(frames, at, size, sortY),
      addPoke: (poke) => this.pokes.push(poke),
      water: {
        splash: (at, strength) => this.waters.splash(at, strength),
        drip: (index) => this.waters.drip(index),
      },
      shift: this.shiftApi(),
      checkpoint: this.options.checkpoint ?? null,
      choose: (line, options) => this.dialogue.choose(line, options),
      write: (options) => writeNote(this.options.overlay, options),
      tint: (color) => {
        if (color !== null) this.moodColor.set(color);
        this.moodTarget = color === null ? 0 : 1;
      },
      finishAct: () => this.options.onFinishAct?.(),
      snooze: (at, asleep) => {
        const snooze = new Snooze(this.world, () => resolve(at), asleep);
        this.snoozes.push(snooze);
        this.disposables.push(snooze);
      },
      career: {
        get request() {
          return career.request;
        },
        stamp: (stage) => career.stamp(stage),
        helped: (who) => career.helped(who),
        get helpedWho() {
          return career.helpedWho;
        },
      },
      ending: async (spec, achievement) => {
        const { achievements } = this.options;
        achievements.unlock(achievement);
        const found = new Set(
          (['endgary', 'enddayoff', 'endoffice'] as const).filter((id) => achievements.has(id)),
        );
        const picked = await showEnding(this.options.overlay, spec, achievement, found);
        if (picked === 'restart') {
          window.location.href = window.location.pathname;
          return new Promise<'back'>(() => undefined);
        }
        audio.music(this.spec.music ?? null);
        return 'back';
      },
      addProp: (drawing, at, size) => this.addProp(drawing, at, size),
      onDispose: (cleanup) => this.cleanups.push(cleanup),
      guardExit: (canLeave, onBlocked) => (this.exitGuard = { canLeave, onBlocked }),
    };
  }

  private shiftApi(): SceneApi['shift'] {
    const clock = this.options.shift;
    return {
      get now() {
        return clock.now;
      },
      get hour() {
        return clock.hour;
      },
      get clockedIn() {
        return clock.clockedIn;
      },
      clockIn: () => clock.clockIn(),
      advance: (hours) => clock.advance(hours),
      change: (shift, hour) => this.changeShift(shift, hour),
      onChange: (listener) => {
        this.cleanups.push(clock.onChange(listener));
      },
    };
  }

  /**
   * The crews change over (at the time clock): the light shifts, a stamp goes across the
   * top, and a bell or a chime. Resolves once the light has settled.
   */
  private changeShift(shift: Shift, hour: number): Promise<void> {
    return this.cutscene(async () => {
      this.player.stop();
      const clock = this.options.shift;
      clock.set(shift, hour);
      audio.play(shift === 'night' ? 'night' : 'bell');
      audio.setNight(shift === 'night');
      if (shift === 'night') this.options.achievements.unlock('nightowl');
      this.shiftToast(shift);
      await this.until(() => Math.abs(this.nightness - (shift === 'night' ? 1 : 0)) < 0.02);
    });
  }

  /** "NIGHT SHIFT" / "DAY SHIFT", stamped across the top for a moment. */
  private shiftToast(shift: Shift): void {
    const toast = document.createElement('div');
    toast.className = `shift-toast ${shift}`;
    const title = document.createElement('strong');
    title.textContent = shift === 'night' ? 'Night shift' : 'Day shift';
    const sub = document.createElement('span');
    sub.textContent = shift === 'night' ? 'The night crew clocks in.' : 'The day crew clocks in.';
    toast.append(title, sub);
    this.options.overlay.append(toast);
    window.setTimeout(() => toast.remove(), 1800);
  }

  /** The light glides toward the shift that's on: the drawing darkens, the cells cool. */
  private updateNight(dt: number): void {
    const target = this.options.shift.now === 'night' ? 1 : 0;
    const step = dt / SHIFT_FADE;
    this.nightness =
      target > this.nightness
        ? Math.min(1, this.nightness + step)
        : Math.max(0, this.nightness - step);
    const night = this.spec.night ?? DEFAULT_NIGHT;
    const tint = TINT.set(0xffffff).lerp(NIGHT_TINT.set(night.tint), this.nightness);
    // A slow colour wash on top, if a script asked for one.
    const moodStep = dt / MOOD_FADE;
    this.mood =
      this.moodTarget > this.mood
        ? Math.min(1, this.mood + moodStep)
        : Math.max(0, this.mood - moodStep);
    if (this.mood > 0) tint.multiply(MOOD.set(0xffffff).lerp(this.moodColor, this.mood));
    for (const m of this.tinted) m.color.copy(tint);
    this.waters.tint(tint);
    this.depth.tint(tint);
    this.atmosphere.setNight(this.nightness, night);
  }

  /** A drawn object standing on the ground, sorted with the characters by its base. */
  private addProp(drawing: Drawing, at: Px, [w, h]: readonly [number, number]): void {
    const canvas = decalCanvas([w / PROP_PX, h / PROP_PX], drawing, 'shapes', PROP_PX);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    const geometry = new PlaneGeometry(w, h);
    const material = new MeshBasicMaterial({
      map: texture,
      toneMapped: false,
      alphaTest: 0.5,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new Mesh(geometry, material);
    mesh.position.set(at[0], -at[1] + h / 2, 2000);
    mesh.renderOrder = at[1];
    this.world.add(mesh);
    this.disposables.push(texture, geometry, material);
    this.tinted.push(material);
  }

  /** A drawing with frames, standing on its base; the script animates it. */
  private addPuppet(
    frames: readonly Drawing[],
    at: Px,
    [w, h]: readonly [number, number],
    sortY?: number,
  ): Puppet {
    const textures = frames.map((drawing) => {
      const canvas = decalCanvas([w / PROP_PX, h / PROP_PX], drawing, 'shapes', PROP_PX);
      const texture = new CanvasTexture(canvas);
      texture.colorSpace = SRGBColorSpace;
      this.disposables.push(texture);
      return texture;
    });
    const geometry = new PlaneGeometry(w, h);
    // Pivot at the base, so it squashes and leans from where it stands.
    geometry.translate(0, h / 2, 0);
    const material = new MeshBasicMaterial({
      map: textures[0] ?? null,
      toneMapped: false,
      alphaTest: 0.5,
      depthTest: false,
      depthWrite: false,
    });
    const mesh = new Mesh(geometry, material);
    const place = ([x, y]: Px): void => {
      mesh.position.set(x, -y, 2000);
      mesh.renderOrder = sortY ?? y;
    };
    place(at);
    this.world.add(mesh);
    this.disposables.push(geometry, material);
    this.tinted.push(material);
    let [sx, sy, sunk] = [1, 1, 0];
    const resize = (): void => {
      mesh.scale.set(sx, sy * Math.max(0.001, 1 - sunk), 1);
    };
    return {
      show: (frame) => {
        const map = textures[frame];
        if (map && material.map !== map) {
          material.map = map;
          material.needsUpdate = true;
        }
      },
      scale: (x, y) => {
        [sx, sy] = [x, y];
        resize();
      },
      sink: (fraction) => {
        sunk = Math.min(1, Math.max(0, fraction));
        // Only the top of the drawing shows, on a plane that much shorter: it slides down
        // behind the base line rather than getting squashed.
        for (const t of textures) {
          t.repeat.set(1, 1 - sunk);
          t.offset.set(0, sunk);
        }
        resize();
      },
      tilt: (angle) => (mesh.rotation.z = angle),
      moveTo: place,
      get visible() {
        return mesh.visible;
      },
      set visible(v: boolean) {
        mesh.visible = v;
      },
    };
  }

  private addActor(look: CellLook, at: Px, seed = this.actors.length + 1): Actor {
    const actor = new Actor(look, at, this.spec.lanes, seed);
    this.world.add(actor.rig);
    this.actors.push(actor);
    return actor;
  }

  /** Clicking the blob himself: a squish, and, eventually, an achievement. */
  private addSelfPoke(): void {
    const lines = [
      'You poke yourself. Squish.',
      'Squish.',
      'Still squishy.',
      'You are very squishy. Good to know.',
      'Squiiiish.',
    ];
    let pokes = 0;
    this.hotspots.push({
      id: 'self',
      label: 'You',
      // His body only, not his feet: clicking just by him should still take a step.
      at: () => [this.player.pos[0], this.player.pos[1] - 75 - this.player.lift],
      radius: [45, 42],
      standAt: () => this.player.pos,
      use: async () => {
        pokes++;
        this.player.character.boing(0.8);
        audio.play('boing', { pitch: 1 + (pokes % 4) * 0.08 });
        if (pokes >= 10) {
          this.options.achievements.unlock('poke');
          await this.dialogue.say([
            { who: 'narrator', text: 'Stop hitting yourself. Stop hitting yourself.' },
          ]);
          return;
        }
        await this.dialogue.say([
          { who: 'narrator', text: lines[(pokes - 1) % lines.length] ?? 'Squish.' },
        ]);
      },
    });
  }

  private until(test: () => boolean): Promise<void> {
    return new Promise((resolve) => this.waiters.push({ test, resolve }));
  }

  private async cutscene(run: () => Promise<void>): Promise<void> {
    this.busy++;
    try {
      await run();
    } finally {
      this.busy--;
    }
  }

  /** A squelch every so often while the blob walks (not while he's carried or hopping). */
  private footsteps(moved: number): void {
    if (moved > 30 || this.player.lift > 0) return;
    this.stride += moved;
    if (this.stride < STRIDE) return;
    this.stride = 0;
    audio.play('step', { pitch: 0.9 + Math.random() * 0.25, volume: 0.8 + Math.random() * 0.3 });
  }

  private flash(): void {
    audio.play('shutter');
    this.flashElement.classList.remove('on');
    void this.flashElement.offsetWidth;
    this.flashElement.classList.add('on');
  }

  /** A title card that fades in and out over a couple of seconds. */
  private card(title: string, subtitle?: string): Promise<void> {
    const card = document.createElement('div');
    card.className = 'title-card';
    const heading = document.createElement('h2');
    heading.textContent = title;
    card.append(heading);
    if (subtitle) {
      const sub = document.createElement('p');
      sub.textContent = subtitle;
      card.append(sub);
    }
    this.options.overlay.append(card);
    return new Promise((resolve) =>
      window.setTimeout(() => {
        card.remove();
        resolve();
      }, 2800),
    );
  }

  private finishArriving(): void {
    if (!this.arriving) return;
    this.arriving = false;
    this.resolveArrived();
  }

  /** Faces follow the dialogue: the player shows the mood of his own lines. */
  private onLine(line: Line): void {
    if (line.who === 'you' && line.mood) this.player.character.setMood(line.mood);
  }

  // ---- Clicking and walking ----

  /** Walk where clicked, or go over to whatever was clicked and use it. */
  private onClick(point: Px): void {
    // Water and pokeable things react straight away, wherever the blob is.
    this.waters.poke(point);
    this.pokeAt(point)?.poke();
    const hotspot = this.hotspotAt(point);
    if (!hotspot) {
      void this.player.walkTo(clampToWalkable(this.spec.lanes, point));
      return;
    }
    const stand = clampToWalkable(this.spec.lanes, resolve(hotspot.standAt));
    void this.player.walkTo(stand).then((reached) => {
      // Not if he was stopped on the way, or something else took over (a bonk, a cutscene).
      if (!reached || this.busy > 0) return;
      this.player.face(resolve(hotspot.at)[0]);
      void this.cutscene(async () => {
        await hotspot.use();
      });
    });
  }

  private pokeAt([x, y]: Px): Poke | null {
    for (let i = this.pokes.length - 1; i >= 0; i--) {
      const p = this.pokes[i];
      if (!p || (p.active && !p.active())) continue;
      const [cx, cy] = resolve(p.at);
      const [rx, ry] = p.radius;
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) return p;
    }
    return null;
  }

  private hotspotAt([x, y]: Px): Hotspot | null {
    // Last added wins, so things added later (like characters) sit on top.
    for (let i = this.hotspots.length - 1; i >= 0; i--) {
      const h = this.hotspots[i];
      if (!h || (h.active && !h.active())) continue;
      if (h.shift && h.shift !== this.options.shift.now) continue;
      const [cx, cy] = resolve(h.at);
      const [rx, ry] = h.radius;
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) return h;
    }
    return null;
  }

  /** While the blob can't leave yet, turn him back before the exit. */
  private guardTheExit(): void {
    const guard = this.exitGuard;
    if (!guard || guard.canLeave()) return;
    if (this.player.pos[0] < this.spec.exitX - EXIT_GUARD_ZONE) return;
    // Mid-cutscene, just hold him there; otherwise walk him back and say why.
    if (this.busy > 0) {
      if (this.player.walking && !this.walkingBack) this.player.stop();
      return;
    }
    this.player.stop();
    this.walkingBack = true;
    void this.cutscene(async () => {
      await this.player.walkTo([this.spec.exitX - EXIT_GUARD_ZONE * 2.5, this.player.pos[1]]);
      this.walkingBack = false;
      await guard.onBlocked();
    });
  }

  /** Hovering something: its cursor (use, talk, go) and its name beside it. */
  private updateHover(): void {
    const { pointer } = this.options;
    const canvas = this.ctx.renderer.webgl.domElement;
    const hotspot =
      pointer.active && !this.dialogue.open && this.busy === 0
        ? this.hotspotAt(this.screenToPainting(pointer.x, pointer.y))
        : null;
    const poke =
      !hotspot &&
      pointer.active &&
      !this.dialogue.open &&
      (this.waters.pokeable(this.screenToPainting(pointer.x, pointer.y)) ||
        this.pokeAt(this.screenToPainting(pointer.x, pointer.y)) !== null);
    canvas.style.cursor = cursor(hotspot ? (hotspot.cursor ?? 'use') : poke ? 'use' : 'walk');
    this.hoverLabel.hidden = !hotspot;
    if (!hotspot) return;
    this.hoverLabel.textContent = hotspot.label;
    const rect = canvas.getBoundingClientRect();
    const x = ((pointer.x + 1) / 2) * rect.width;
    const y = ((1 - pointer.y) / 2) * rect.height;
    this.hoverLabel.style.transform = `translate(${x + 18}px, ${y + 14}px)`;
  }

  // ---- Helpers ----

  /** True once x is through the scene's exit (on its right edge, or its left). */
  private pastExit(x: number): boolean {
    return this.spec.exitSide === 'left' ? x < this.spec.exitX : x > this.spec.exitX;
  }

  /** Character size by depth: smaller further back up the screen. */
  private readonly scaleAt = (y: number): number => {
    const { backY, frontY } = this.spec.depth;
    const t = Math.max(0, Math.min(1, (y - backY) / (frontY - backY)));
    return lerp(SCALE_BACK, SCALE_FRONT, t);
  };

  /** The top of the view (painting pixels) for a blob at height y: him a bit below centre. */
  private clampCameraY(y: number): number {
    const extra = this.spec.size.height - VIEW_HEIGHT;
    if (extra <= 0) return 0;
    return Math.max(0, Math.min(extra, y - VIEW_HEIGHT * (this.spec.cameraAnchor ?? 0.6)));
  }

  private clampCamera(x: number, viewW = VIEW_HEIGHT * (16 / 9)): number {
    const { width } = this.spec.size;
    const half = viewW / 2;
    if (width <= viewW) return width / 2;
    return Math.max(half, Math.min(width - half, x));
  }

  /** The cursor in painting pixels, if it's over the game. */
  private cursorPoint(): Px | null {
    const { pointer } = this.options;
    return pointer.active ? this.screenToPainting(pointer.x, pointer.y) : null;
  }

  /** Where a painting point is on screen, as fractions of the canvas (for dev tools). */
  screenFraction([x, y]: Px): [number, number] {
    const fx = (x - this.camera.left) / (this.camera.right - this.camera.left);
    return [fx, (y - this.cameraY) / VIEW_HEIGHT];
  }

  /** Where the player is (for dev tools). */
  get playerPos(): Px {
    return [...this.player.pos];
  }

  /** Pointer (normalized device coordinates) to painting pixels. */
  private screenToPainting(nx: number, ny: number): Px {
    const x = this.camera.left + ((nx + 1) / 2) * (this.camera.right - this.camera.left);
    const y = this.camera.bottom + ((ny + 1) / 2) * (this.camera.top - this.camera.bottom);
    return [x, -y];
  }
}

/** Painting pixels walked between footstep sounds. */
const STRIDE = 70;

/** Props are drawn in units of this many painting pixels. */
const PROP_PX = 100;
const TINT = new Color();
const MOOD = new Color();
/** Seconds for a colour wash to come over the scene. */
const MOOD_FADE = 3;
const NIGHT_TINT = new Color();

function resolve(spot: Spot): Px {
  return typeof spot === 'function' ? spot() : spot;
}
