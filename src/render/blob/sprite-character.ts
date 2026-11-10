import {
  CanvasTexture,
  CustomBlending,
  Group,
  Mesh,
  MeshBasicMaterial,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  SRGBColorSpace,
  SrcAlphaFactor,
} from 'three';
import type { Mood } from '../../story/cutscene';
import type { CellState } from './cell-character';
import type { CellLook } from './cell-look';
import { DRAWN_FRAME, DRAWN_GROUND, drawnFrame, type Drawn } from './drawn-cast';

/** Canvas pixels per model unit: the same density as the background painting. */
const PX_PER_MODEL_UNIT = 135;

/** Every drawn frame made so far, shared by all the characters with that drawing. */
const frames = new Map<Drawn, Map<string, CanvasTexture>>();

function frame(drawn: Drawn, mood: Mood, blink: boolean): CanvasTexture {
  let byFace = frames.get(drawn);
  if (!byFace) {
    byFace = new Map<string, CanvasTexture>();
    frames.set(drawn, byFace);
  }
  const key = `${mood}${blink ? ':blink' : ''}`;
  let texture = byFace.get(key);
  if (!texture) {
    const px = Math.round(PX_PER_MODEL_UNIT * drawn.scale);
    texture = new CanvasTexture(drawnFrame(drawn.draw, px, mood, blink));
    texture.colorSpace = SRGBColorSpace;
    byFace.set(key, texture);
  }
  return texture;
}

/**
 * A character that's a pencil drawing (see drawn-cast) rather than a 3D blob: a flat
 * cut-out standing on its feet. It does what the 3D ones do, in its own way: it shows
 * moods and blinks (by swapping to another drawing of itself), squashes with a boing,
 * waddles when it walks, breathes when it doesn't, and turns to face where it's going.
 */
export class SpriteCharacter {
  readonly root = new Group();
  private readonly drawn: Drawn;
  private readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private mood: Mood = 'neutral';
  private shown = '';
  private jiggle = 0;
  private jigglePhase = 0;
  private wasMoving = false;
  private crawl = 0;
  private walkPhase = 0;
  private blinkTimer = 0;
  private nextBlink = 1 + Math.random() * 3;

  constructor(look: CellLook) {
    if (!look.drawn) throw new Error('This look has no drawing');
    this.drawn = look.drawn;
    const { scale } = this.drawn;
    const [w, h] = [DRAWN_FRAME[0] * scale, DRAWN_FRAME[1] * scale];
    const geometry = new PlaneGeometry(w, h);
    // Pivot at the feet (where the ground is in the frame), so it squashes from there.
    geometry.translate(0, h / 2 - DRAWN_GROUND * scale, 0);
    const material = new MeshBasicMaterial({
      map: frame(this.drawn, 'neutral', false),
      toneMapped: false,
      // Blended (for its soft shadow and glow) but not "transparent": drawn in depth
      // order with everything else, like the water.
      transparent: false,
      blending: CustomBlending,
      blendSrc: SrcAlphaFactor,
      blendDst: OneMinusSrcAlphaFactor,
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new Mesh(geometry, material);
    this.root.add(this.mesh);
  }

  setMood(mood: Mood): void {
    this.mood = mood;
  }

  /** A little boing: used when it pops in, stops, or gets poked. */
  boing(amount = 1): void {
    this.jiggle = Math.max(this.jiggle, amount);
    this.jigglePhase = 0;
  }

  /** Blinks right now. */
  blink(seconds = 0.25): void {
    this.blinkTimer = seconds;
    this.nextBlink = 2 + Math.random() * 3;
  }

  update(dt: number, time: number, state: CellState): void {
    if (this.wasMoving && !state.moving) this.boing(0.6);
    this.wasMoving = state.moving;
    this.jiggle = Math.max(0, this.jiggle - dt * 2.2);
    this.jigglePhase += dt * 16;
    this.crawl += ((state.moving ? 1 : 0) - this.crawl) * Math.min(1, dt * 8);
    if (state.moving) this.walkPhase += dt * 10;

    this.blinkTimer -= dt;
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) this.blink(0.14);
    const key = `${this.mood}${this.blinkTimer > 0 ? ':blink' : ''}`;
    if (key !== this.shown) {
      this.shown = key;
      this.mesh.material.map = frame(this.drawn, this.mood, this.blinkTimer > 0);
    }

    // Squash and stretch from the feet: a boing, a step, or just breathing.
    const boing = Math.sin(this.jigglePhase) * this.jiggle * 0.12;
    const step = Math.abs(Math.sin(this.walkPhase)) * this.crawl;
    const breathe = Math.sin(time * 1.7 + this.drawn.scale * 9) * 0.012 * (1 - this.crawl);
    const stretch = 1 + boing + breathe + step * 0.05;
    const turn = this.drawn.flip === false ? 1 : state.facing < 0 ? -1 : 1;
    this.mesh.scale.set(turn / Math.sqrt(stretch), stretch, 1);
    this.mesh.position.y = step * 0.05 * this.drawn.scale;
    this.mesh.rotation.z = Math.sin(this.walkPhase) * 0.05 * this.crawl;
  }

  dispose(): void {
    // The frames are shared (and kept for the next scene); only its own pieces go.
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
