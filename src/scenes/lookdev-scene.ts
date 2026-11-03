import {
  AmbientLight,
  DirectionalLight,
  Group,
  HemisphereLight,
  PointLight,
  type Light,
  type Object3D,
} from 'three';
import type { Scene } from '../core/scene';
import type { GameContext } from '../game-context';
import { createBackdrop } from '../render/organisms/backdrop';
import { createDiatom } from '../render/organisms/diatom';
import { createMotes, type MoteField } from '../render/organisms/motes';
import { Radiolarian } from '../render/organisms/radiolarian';
import { createRock } from '../render/organisms/rocks';
import { PostStack } from '../render/post';
import { CellCharacter } from '../render/style/cell-character';
import { EXPRESSIONS, type Expression } from '../render/style/eyes';
import { ACT_PALETTES, CHARACTER_COLORS } from '../render/style/palettes';

const PALETTE = ACT_PALETTES.vent;

/** Player forms as they look in the final style: colour + morph weights [cube, spindle]. */
const FORM_LOOKS = [
  { name: 'Amoeba', color: CHARACTER_COLORS.amoeba, morph: [0, 0] },
  { name: 'Flagellate', color: CHARACTER_COLORS.flagellate, morph: [0, 1] },
  { name: 'Diatom', color: CHARACTER_COLORS.diatom, morph: [1, 0] },
] as const;

/** Deterministic pseudo-random so the diorama looks the same on every load. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Art-direction test for Act 1 (the Vent): no gameplay, just the style on screen.
 * Open with `?lookdev`. E / Q change expressions, Shift changes form, the mouse is
 * watched by both characters.
 */
export class LookdevScene implements Scene {
  private readonly world = new Group();
  private readonly lights: Light[] = [];
  private readonly player: CellCharacter;
  private readonly mito: CellCharacter;
  private readonly backdrop = createBackdrop(PALETTE);
  private readonly motes: MoteField;
  private readonly drifters: { obj: Object3D; speed: number; phase: number }[] = [];
  private readonly radiolarians: Radiolarian[] = [];
  private readonly caption: HTMLElement;
  private time = 0;
  private formIndex = 0;
  private playerExpression = 0;
  private mitoExpression = EXPRESSIONS.indexOf('annoyed');
  private pointer = { x: 0, y: 0 };

  constructor(
    private readonly ctx: GameContext,
    private readonly hudRoot: HTMLElement,
  ) {
    this.player = new CellCharacter({
      color: CHARACTER_COLORS.amoeba,
      inner: 'rna',
      size: { x: 1.5, y: 1.5, z: 1.5 },
      ink: PALETTE.ink,
      seed: 1,
    });
    this.mito = new CellCharacter({
      color: CHARACTER_COLORS.mito,
      inner: 'cristae',
      size: { x: 1.25, y: 0.8, z: 0.8 },
      ink: PALETTE.ink,
      seed: 4,
    });
    this.motes = createMotes(
      420,
      { minX: -14, maxX: 14, minY: -5, maxY: 9, minZ: -14, maxZ: 3 },
      PALETTE.flora,
    );
    this.caption = document.createElement('div');
    this.caption.className = 'lookdev-caption';
  }

  enter(): void {
    const { renderer } = this.ctx;
    renderer.scene.background = null;
    renderer.scene.fog = null;
    renderer.camera.fov = 34;
    renderer.camera.position.set(0, 0.9, 8.5);
    renderer.camera.lookAt(0, 0.3, 0);
    renderer.camera.updateProjectionMatrix();
    renderer.setPost(
      new PostStack(renderer.webgl, renderer.scene, renderer.camera, {
        bloomStrength: 0.55,
        bloomRadius: 0.7,
        bloomThreshold: 0.72,
      }),
    );

    this.buildBackdrop();
    this.buildBackgroundLife();
    this.buildTerrain();
    this.buildLights();

    this.player.root.position.set(-0.9, -0.55, 0);
    this.mito.root.position.set(1.5, 0.9, 0.3);
    this.mito.setExpression('annoyed');
    this.world.add(this.player.root, this.mito.root, this.motes.points);
    renderer.scene.add(this.world);

    this.hudRoot.replaceChildren(this.caption);
    this.updateCaption();
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('pointermove', this.onPointer);
  }

  exit(): void {
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('pointermove', this.onPointer);
    this.player.dispose();
    this.mito.dispose();
    this.motes.dispose();
    for (const r of this.radiolarians) r.dispose();
    this.world.removeFromParent();
    this.ctx.renderer.setPost(null);
    this.hudRoot.replaceChildren();
  }

  update(): void {
    // Look-dev is purely visual; everything animates in render().
  }

  render(_alpha: number, frameDt: number): void {
    const dt = Math.min(frameDt, 0.1);
    this.time += dt;
    const t = this.time;

    this.player.root.position.y = -0.55 + Math.abs(Math.sin(t * 2.2)) * 0.12;
    this.mito.root.position.y = 0.9 + Math.sin(t * 1.4) * 0.15;
    this.mito.root.rotation.z = Math.sin(t * 0.9) * 0.12;

    // Both characters watch the cursor; Mito rolls her eyes every few seconds.
    this.player.eyes.lookAt(this.pointer.x + 0.3, this.pointer.y);
    const eyeRoll = Math.sin(t * 0.8) > 0.93;
    if (eyeRoll) this.mito.eyes.lookAt(Math.sin(t * 9), 1);
    else this.mito.eyes.lookAt(this.pointer.x - 0.6, this.pointer.y - 0.2);

    this.player.update(dt, t);
    this.mito.update(dt, t);
    this.backdrop.update(t);
    this.motes.update(t);
    for (const d of this.drifters) {
      d.obj.rotation.z += d.speed * dt;
      d.obj.position.y += Math.sin(t * 0.4 + d.phase) * 0.002;
    }
    this.ctx.renderer.render();
  }

  private buildBackdrop(): void {
    // Sized to fill the view at its depth.
    this.backdrop.mesh.position.set(0, 2, -40);
    this.backdrop.mesh.scale.set(120, 60, 1);
    this.world.add(this.backdrop.mesh);
  }

  /** Haeckel-style organisms in three depth layers, fading into the backdrop. */
  private buildBackgroundLife(): void {
    const rand = seeded(7);
    // Few, far and faded: the backdrop frames the characters instead of competing with them.
    const layers = [
      { z: -32, count: 6, fade: 0.78, size: [2, 3.4] },
      { z: -20, count: 5, fade: 0.6, size: [1, 1.9] },
      { z: -11, count: 3, fade: 0.4, size: [0.45, 0.8] },
    ] as const;

    for (const layer of layers) {
      const spread = -layer.z * 0.75;
      for (let i = 0; i < layer.count; i++) {
        const color = PALETTE.flora[Math.floor(rand() * PALETTE.flora.length)] ?? 0xffffff;
        const size = layer.size[0] + rand() * (layer.size[1] - layer.size[0]);
        let obj: Object3D;
        if (rand() < 0.5) {
          const r = new Radiolarian({
            color,
            fadeColor: PALETTE.skyBottom,
            fade: layer.fade,
            density: 3.5 + rand() * 2.5,
            seed: i + layer.z,
          });
          this.radiolarians.push(r);
          obj = r.root;
          obj.rotation.set(rand() * 3, rand() * 3, 0);
        } else {
          obj = createDiatom({
            color,
            fadeColor: PALETTE.skyBottom,
            fade: layer.fade,
            ribs: 18 + Math.floor(rand() * 20),
            elongation: rand() < 0.4 ? 2.4 : 1,
          });
          obj.rotation.z = rand() * Math.PI;
        }
        obj.scale.multiplyScalar(size);
        // Keep the centre clear behind the characters: push organisms toward the edges.
        const side = i % 2 === 0 ? -1 : 1;
        const x = side * (0.38 + rand() * 0.62) * spread;
        obj.position.set(x, -0.5 + rand() * spread * 0.55, layer.z);
        this.drifters.push({ obj, speed: (rand() - 0.5) * 0.15, phase: rand() * 6 });
        this.world.add(obj);
      }
    }
  }

  private buildTerrain(): void {
    const rand = seeded(3);
    // The ledge the player stands on.
    for (let i = 0; i < 9; i++) {
      const r = 0.9 + rand() * 0.7;
      const rock = createRock(r, PALETTE.rock, PALETTE.rockLight, i * 3.1);
      rock.position.set(-6 + i * 1.5, -1.9 - r * 0.45, (rand() - 0.5) * 1.2);
      rock.scale.y *= 0.7;
      this.world.add(rock);
    }
    // A vent chimney: many small overlapping rocks, tapering and leaning, glowing at the top.
    for (let i = 0; i < 14; i++) {
      const t = i / 13;
      const r = 0.95 - t * 0.55 + rand() * 0.15;
      const rock = createRock(r, PALETTE.rock, PALETTE.rockLight, 20 + i);
      const lean = t * t * 0.6;
      rock.position.set(
        4.6 + lean + (rand() - 0.5) * 0.5,
        -2.2 + t * 4.6,
        -2.5 + (rand() - 0.5) * 0.6,
      );
      rock.scale.y *= 0.75;
      this.world.add(rock);
    }
    // Pebbles in the foreground add depth.
    for (let i = 0; i < 4; i++) {
      const rock = createRock(0.35 + rand() * 0.3, PALETTE.rock, PALETTE.rockLight, 40 + i);
      rock.position.set(-4 + i * 2.6, -2.2, 2 + rand());
      this.world.add(rock);
    }
  }

  private buildLights(): void {
    const sky = new HemisphereLight(0xd9ccff, PALETTE.skyBottom, 1.3);
    const key = new DirectionalLight(0xfff1e6, 1.4);
    key.position.set(-5, 8, 7);
    const rim = new DirectionalLight(0xa8f0ff, 1.2);
    rim.position.set(3, 2, -6);
    const vent = new PointLight(PALETTE.glow, 30, 14, 1.6);
    vent.position.set(5.2, 2.8, -1.8);
    const fill = new AmbientLight(0xffffff, 0.15);
    this.lights.push(sky, key, rim, vent, fill);
    this.world.add(...this.lights);
  }

  private updateCaption(): void {
    const form = FORM_LOOKS[this.formIndex]?.name ?? '';
    const expression: Expression = EXPRESSIONS[this.playerExpression] ?? 'neutral';
    const mito: Expression = EXPRESSIONS[this.mitoExpression] ?? 'neutral';
    this.caption.textContent =
      `Look test: Act 1, The Vent · ${form} · you: ${expression} · Mito: ${mito}  ` +
      '(Shift form · E your face · Q Mito · move the mouse)';
  }

  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.formIndex = (this.formIndex + 1) % FORM_LOOKS.length;
      const look = FORM_LOOKS[this.formIndex];
      if (look) {
        this.player.setColor(look.color);
        this.player.setMorph(look.morph[0], look.morph[1]);
        this.player.pop();
      }
    } else if (e.code === 'KeyE') {
      this.playerExpression = (this.playerExpression + 1) % EXPRESSIONS.length;
      this.player.setExpression(EXPRESSIONS[this.playerExpression] ?? 'neutral');
      this.player.pop(0.5);
    } else if (e.code === 'KeyQ') {
      this.mitoExpression = (this.mitoExpression + 1) % EXPRESSIONS.length;
      this.mito.setExpression(EXPRESSIONS[this.mitoExpression] ?? 'neutral');
    } else {
      return;
    }
    this.updateCaption();
  };

  private readonly onPointer = (e: PointerEvent): void => {
    this.pointer = {
      x: (e.clientX / window.innerWidth) * 2 - 1,
      y: -((e.clientY / window.innerHeight) * 2 - 1),
    };
  };
}
