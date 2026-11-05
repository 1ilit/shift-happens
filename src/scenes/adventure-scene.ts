import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import { distance, inRect } from '../adventure/geometry';
import { ScriptRunner } from '../adventure/script-runner';
import { ChapterState } from '../adventure/state';
import type { ChapterDef, ExitDef, HotspotDef, Point, ScreenDef } from '../adventure/types';
import { WorldSim, type WorldEvent } from '../adventure/world-sim';
import type { Scene } from '../core/scene';
import { FORM_ORDER, FORMS, PLAYER, type FormId } from '../data/forms';
import { ITEMS, type ItemId } from '../data/items';
import type { GameContext } from '../game-context';
import { ScreenView } from '../render/clay/screen-view';
import { PostStack } from '../render/post';
import type { Pointer } from '../systems/pointer';
import { AdventureHud } from '../ui/adventure-hud';
import { DialogueBox } from '../ui/dialogue-box';
import { Menu } from '../ui/menu';

const SCREEN_FADE_MS = 220;
/** How far (px) from a hotspot's centre the cursor still picks it. */
const PICK_RADIUS_PX = 70;
/** Seconds without progress before giving up on a walk target. */
const STUCK_TIME = 0.6;

export interface AdventureOptions {
  overlay: HTMLElement;
  fade: HTMLElement;
  pointer: Pointer;
  onComplete: () => void;
  onQuit: () => void;
}

interface WalkTarget {
  point: Point;
  /** Interact with this hotspot on arrival. */
  hotspot: HotspotDef | null;
  stuck: number;
  lastDistance: number;
}

/**
 * A playable chapter: screens you walk around, characters to talk to, items to use,
 * forms to shift between, mobs to avoid. Owns the chapter state and wires the
 * simulation, script runner, views and HUD together.
 */
export class AdventureScene implements Scene {
  private readonly state: ChapterState;
  private readonly runner: ScriptRunner;
  private readonly hud: AdventureHud;
  private readonly dialogue: DialogueBox;
  private screen!: ScreenDef;
  private sim!: WorldSim;
  private view!: ScreenView;
  private entry: Point = { x: 0, z: 0 };
  private target: WalkTarget | null = null;
  private hovered: HotspotDef | null = null;
  private pauseMenu: Menu | null = null;
  private dialogueClicked = false;
  private switching = false;
  private completing = false;
  private blockedExit: string | null = null;
  private clock = 0;
  private time = 0;
  private readonly raycaster = new Raycaster();
  private readonly floor = new Plane(new Vector3(0, 1, 0), 0);

  constructor(
    private readonly ctx: GameContext,
    private readonly chapter: ChapterDef,
    private readonly options: AdventureOptions,
  ) {
    this.state = new ChapterState(chapter.startForms);
    this.runner = new ScriptRunner(this.state, {
      gave: (item) => this.hud.flash(`Got: ${ITEMS[item].name}`),
      took: () => undefined,
      unlockedForm: (form) => {
        this.setForm(form);
        this.hud.flash(`New form: ${FORMS[form].name}! (Shift to switch)`, 3200);
      },
      completeChapter: () => (this.completing = true),
    });
    this.hud = new AdventureHud((item) => this.toggleItem(item));
    this.dialogue = new DialogueBox(() => (this.dialogueClicked = true));
  }

  /** Live state and a screen jump for the dev console (`__shift.chapter()`). */
  debug(): { state: ChapterState; sim: WorldSim; screen: string; goto: (id: string) => void } {
    return {
      state: this.state,
      sim: this.sim,
      screen: this.screen.id,
      goto: (id) => this.loadScreen(id, { x: -4.5, z: 1 }),
    };
  }

  enter(): void {
    const { renderer } = this.ctx;
    renderer.scene.background = null;
    renderer.camera.fov = 32;
    renderer.setPost(new PostStack(renderer.webgl, renderer.scene, renderer.camera));
    this.options.overlay.append(this.hud.element, this.dialogue.element);
    this.loadScreen(this.chapter.start.screen, this.chapter.start.at);
    this.hud.showTitle(this.chapter.title);
  }

  exit(): void {
    this.view.dispose();
    this.hud.dispose();
    this.dialogue.dispose();
    this.pauseMenu?.dispose();
    this.ctx.renderer.setPost(null);
    this.ctx.renderer.camera.fov = 40;
    this.ctx.renderer.camera.updateProjectionMatrix();
  }

  update(dt: number): void {
    const { input } = this.ctx;
    const pointer = this.options.pointer;
    if (this.pauseMenu) {
      if (input.wasPressed('pause')) this.resume();
      else this.pauseMenu.handleInput(input);
      return;
    }
    if (input.wasPressed('pause')) {
      this.pause();
      return;
    }
    if (this.switching) return;

    // Dialogue takes over input until it's done.
    if (this.runner.line || this.runner.busy) {
      const advance =
        this.dialogueClicked ||
        pointer.wasClicked() ||
        input.wasPressed('confirm') ||
        input.wasPressed('ability') ||
        input.wasPressed('interact');
      this.dialogueClicked = false;
      if (advance && !this.dialogue.skipTyping()) this.runner.advance();
      this.syncDialogue();
      this.dialogue.update(dt);
      return;
    }
    this.dialogue.hide();
    if (this.completing) {
      this.completing = false;
      this.options.onComplete();
      return;
    }

    this.clock += dt;
    this.handleForms();
    if (pointer.wasCancelled()) this.state.selected = null;
    this.hovered = this.pick();
    if (pointer.wasClicked()) this.onClick();
    if (input.wasPressed('interact')) this.interactNearest();

    this.move(dt);
    for (const event of this.sim.update(dt, this.clock)) this.onWorldEvent(event);
    this.checkExits();
    this.runTriggers();
  }

  render(_alpha: number, frameDt: number): void {
    const dt = Math.min(frameDt, 0.1);
    this.time += dt;
    this.view.update(
      dt,
      this.time,
      this.clock,
      this.sim,
      this.state,
      this.runner.line?.speaker ?? null,
    );
    this.dialogue.update(0);
    this.updateLabel();
    this.hud.setHearts(this.state.hearts);
    this.hud.setInventory(this.state.inventory, this.state.selected);
    this.ctx.renderer.render();
  }

  // ---- Screens ----

  private loadScreen(id: string, at: Point): void {
    const screen = this.chapter.screens.find((s) => s.id === id);
    if (!screen) throw new Error(`Chapter ${this.chapter.id} has no screen "${id}"`);
    this.view?.dispose();
    this.screen = screen;
    this.entry = { ...at };
    this.sim = new WorldSim(screen, this.state, at);
    this.view = new ScreenView(screen, this.state);
    this.ctx.renderer.scene.add(this.view.root);
    this.target = null;
    this.blockedExit = null;

    const camera = this.ctx.renderer.camera;
    camera.position.set(0, 3.6, 12);
    camera.lookAt(0, 0.6, -0.4);
    this.hud.setForms(this.state.forms, this.state.form);
    this.runTriggers();
  }

  private goTo(exit: ExitDef): void {
    if (exit.to === '@complete') {
      this.switching = true;
      this.options.onComplete();
      return;
    }
    this.switching = true;
    this.options.fade.classList.add('on');
    window.setTimeout(() => {
      this.loadScreen(exit.to, exit.spawn);
      this.options.fade.classList.remove('on');
      this.switching = false;
    }, SCREEN_FADE_MS);
  }

  private checkExits(): void {
    const exit = this.screen.exits.find((e) => inRect(this.sim.player, e.rect));
    if (!exit) {
      this.blockedExit = null;
      return;
    }
    if (this.state.check(exit.when)) {
      this.goTo(exit);
      return;
    }
    if (this.blockedExit !== exit.id && exit.blockedText) {
      this.blockedExit = exit.id;
      this.hud.flash(exit.blockedText, 2800);
    }
  }

  private runTriggers(): void {
    if (this.runner.busy) return;
    const trigger = this.screen.triggers?.find((t) => this.state.check(t.when));
    if (trigger) this.runner.run(trigger.actions);
    this.syncDialogue();
  }

  // ---- Input ----

  private handleForms(): void {
    const { input } = this.ctx;
    let next: FormId | null = null;
    if (input.wasPressed('shift')) next = this.state.nextForm();
    FORM_ORDER.forEach((form, i) => {
      if (input.wasPressed(`form${i + 1}` as 'form1')) next = form;
    });
    if (!next || next === this.state.form) return;
    if (!this.state.forms.includes(next)) {
      this.hud.flash(`${FORMS[next].name} isn't in your job description yet`);
      return;
    }
    const previous = this.state.form;
    this.state.form = next;
    if (!this.sim.canStand(this.sim.player, this.solids())) {
      this.state.form = previous;
      this.hud.flash('No room to change shape here');
      return;
    }
    this.setForm(next);
  }

  private setForm(form: FormId): void {
    this.state.form = form;
    this.view.player.setForm(form);
    this.hud.setForms(this.state.forms, form);
  }

  private toggleItem(item: ItemId): void {
    this.state.selected = this.state.selected === item ? null : item;
  }

  private onClick(): void {
    if (this.hovered) {
      this.walkTo(this.approachPoint(this.hovered), this.hovered);
      return;
    }
    const ground = this.groundPoint();
    if (ground) this.walkTo(ground, null);
  }

  private interactNearest(): void {
    const reachable = this.visibleHotspots()
      .map((h) => ({ h, d: distance(h.pos, this.sim.player) - (h.solid ?? 0) }))
      .filter(({ d }) => d < PLAYER.radius + PLAYER.reach + 0.8)
      .sort((a, b) => a.d - b.d)[0];
    if (reachable) this.interact(reachable.h);
  }

  private walkTo(point: Point, hotspot: HotspotDef | null): void {
    this.target = { point, hotspot, stuck: 0, lastDistance: Infinity };
  }

  private move(dt: number): void {
    const { input } = this.ctx;
    const kx = input.axis('left', 'right');
    const kz = input.axis('up', 'down');
    if (kx !== 0 || kz !== 0) {
      this.target = null;
      const len = Math.hypot(kx, kz);
      this.sim.movePlayer({ x: kx / len, z: kz / len }, dt, this.solids());
      return;
    }
    const target = this.target;
    if (!target) {
      this.sim.movePlayer({ x: 0, z: 0 }, dt, this.solids());
      return;
    }
    const d = distance(this.sim.player, target.point);
    const nearHotspot =
      target.hotspot &&
      distance(this.sim.player, target.hotspot.pos) <
        (target.hotspot.solid ?? 0) + PLAYER.radius + PLAYER.reach;
    if (d < 0.12 || nearHotspot) {
      this.target = null;
      this.sim.movePlayer({ x: 0, z: 0 }, dt, this.solids());
      if (target.hotspot) this.interact(target.hotspot);
      return;
    }
    // Give up if we stop making progress (walking into a wall or a crack we can't fit).
    target.stuck = d < target.lastDistance - 0.01 ? 0 : target.stuck + dt;
    target.lastDistance = Math.min(target.lastDistance, d);
    if (target.stuck > STUCK_TIME) {
      this.target = null;
      return;
    }
    const dx = target.point.x - this.sim.player.x;
    const dz = target.point.z - this.sim.player.z;
    this.sim.movePlayer({ x: dx / d, z: dz / d }, dt, this.solids());
  }

  private interact(hotspot: HotspotDef): void {
    if (dxFacing(this.sim.player, hotspot.pos) !== 0)
      this.sim.facing = dxFacing(this.sim.player, hotspot.pos);
    const item = this.state.selected;
    const interaction = this.runner.pick(hotspot.interactions, item);
    if (interaction) {
      this.runner.run(interaction.actions);
      this.syncDialogue();
    } else if (item) {
      this.hud.flash(`The ${ITEMS[item].name.toLowerCase()} doesn't work on that.`);
    } else {
      this.hud.flash('Nothing happens.');
    }
    this.state.selected = null;
  }

  // ---- World events ----

  private onWorldEvent(event: WorldEvent): void {
    switch (event.type) {
      case 'hurt':
        this.target = null;
        if (this.state.hearts <= 0) {
          this.state.hearts = PLAYER.maxHearts;
          this.sim.respawn(this.entry);
          this.hud.flash('Membrane review: back to the start of this area');
        } else {
          this.hud.flash('Ow!', 800);
        }
        break;
      case 'bossHit':
        this.hud.flash('Direct hit! It’s steaming.', 1600);
        break;
      case 'bossDefeated':
        if (event.mob.def.kind === 'recruiter') this.state.flags.add(event.mob.def.defeatFlag);
        break;
    }
  }

  // ---- Dialogue and pause ----

  private syncDialogue(): void {
    const line = this.runner.line;
    if (!line) {
      this.dialogue.hide();
      return;
    }
    if (line !== this.shownLine) {
      this.shownLine = line;
      this.dialogue.show(line.speaker, line.text);
      if (line.speaker === 'you') this.view.player.setMood(line.mood ?? 'neutral');
      else this.view.figureFor(line.speaker)?.setMood(line.mood ?? 'neutral');
    }
  }

  private shownLine: unknown = null;

  private pause(): void {
    this.pauseMenu = new Menu(
      [
        { label: 'Resume', onSelect: () => this.resume() },
        { label: 'Quit to title', onSelect: () => this.options.onQuit() },
      ],
      { title: 'Paused', subtitle: this.chapter.title, className: 'menu-pause' },
    );
    this.options.overlay.append(this.pauseMenu.element);
  }

  private resume(): void {
    this.pauseMenu?.dispose();
    this.pauseMenu = null;
  }

  // ---- Picking ----

  private visibleHotspots(): HotspotDef[] {
    return this.screen.hotspots.filter((h) => this.state.check(h.showWhen));
  }

  private solids(): { pos: Point; radius: number }[] {
    return this.visibleHotspots()
      .filter((h) => h.solid)
      .map((h) => ({ pos: h.pos, radius: h.solid ?? 0 }));
  }

  /** Where to stand to use a hotspot: just in front of it, on the player's side. */
  private approachPoint(h: HotspotDef): Point {
    const gap = (h.solid ?? 0) + PLAYER.radius + 0.2;
    const dx = this.sim.player.x - h.pos.x;
    const dz = this.sim.player.z - h.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    return { x: h.pos.x + (dx / len) * gap, z: h.pos.z + (dz / len) * gap };
  }

  /** The hotspot nearest the cursor on screen, if close enough. */
  private pick(): HotspotDef | null {
    const pointer = this.options.pointer;
    if (!pointer.active) return null;
    const { camera, webgl } = this.ctx.renderer;
    const size = webgl.domElement.getBoundingClientRect();
    let best: HotspotDef | null = null;
    let bestDist = PICK_RADIUS_PX;
    for (const h of this.visibleHotspots()) {
      const anchor = new Vector3(h.pos.x, 0.6, h.pos.z).project(camera);
      const dx = ((anchor.x - pointer.x) * size.width) / 2;
      const dy = ((anchor.y - pointer.y) * size.height) / 2;
      const d = Math.hypot(dx, dy);
      if (d < bestDist) {
        bestDist = d;
        best = h;
      }
    }
    return best;
  }

  private groundPoint(): Point | null {
    const pointer = this.options.pointer;
    this.raycaster.setFromCamera(new Vector2(pointer.x, pointer.y), this.ctx.renderer.camera);
    const hit = new Vector3();
    if (!this.raycaster.ray.intersectPlane(this.floor, hit)) return null;
    return { x: hit.x, z: hit.z };
  }

  private updateLabel(): void {
    const h = this.hovered;
    if (!h || this.runner.busy) {
      this.hud.setLabel(null);
      return;
    }
    const { camera, webgl } = this.ctx.renderer;
    const size = webgl.domElement.getBoundingClientRect();
    const p = new Vector3(h.pos.x, 1.6, h.pos.z).project(camera);
    const item = this.state.selected;
    const text = item ? `Use ${ITEMS[item].name.toLowerCase()} on ${h.name}` : h.name;
    this.hud.setLabel(text, ((p.x + 1) / 2) * size.width, ((1 - p.y) / 2) * size.height);
  }
}

function dxFacing(from: Point, to: Point): number {
  const dx = to.x - from.x;
  return Math.abs(dx) < 0.05 ? 0 : Math.sign(dx);
}
