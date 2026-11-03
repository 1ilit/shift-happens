import { DirectionalLight, HemisphereLight } from 'three';
import type { Scene } from '../core/scene';
import { ENERGY, FOOD } from '../data/tuning';
import { createPlayer, type Player } from '../entities/player';
import type { GameContext } from '../game-context';
import { CameraRig } from '../render/camera-rig';
import { Debris } from '../render/debris';
import { EntityViews } from '../render/entity-views';
import { PlayerView } from '../render/player-view';
import { RoomView } from '../render/room-view';
import { updateEntities, type EntityEvent } from '../systems/level-entities';
import { damagePlayer, healPlayer, respawnPlayer } from '../systems/player-health';
import { updatePlayer, type PlayerEvent } from '../systems/player-controller';
import { IDLE_INTENT, readIntent } from '../systems/player-intent';
import { tryShift } from '../systems/forms';
import { parseLevel, type LevelData, type LevelDefinition } from '../world/level';

/**
 * A playable level: owns the simulation (grid, player, entities) and its views, and
 * turns simulation results into bus events for the HUD, audio and effects to react to.
 */
export class LevelScene implements Scene {
  private level!: LevelData;
  private player!: Player;
  private roomView!: RoomView;
  private entityViews!: EntityViews;
  private playerView!: PlayerView;
  private readonly debris = new Debris();
  private readonly lights = [
    new HemisphereLight(0xcfefff, 0x1a2a33, 1.4),
    new DirectionalLight(0xffffff, 1.6),
  ];
  private readonly cameraRig: CameraRig;
  private readonly unsubscribe: (() => void)[] = [];
  private completed = false;
  /** Simulation clock: drives plume timing, so it only advances with fixed steps. */
  private clock = 0;
  private time = 0;
  private lastStats = '';

  constructor(
    private readonly ctx: GameContext,
    private readonly definition: LevelDefinition,
  ) {
    this.cameraRig = new CameraRig(ctx.renderer.camera);
  }

  /** Live player state for the dev console (`__shift.player()`); not used by gameplay. */
  debugPlayer(): Player {
    return this.player;
  }

  enter(): void {
    const { events } = this.ctx;
    this.unsubscribe.push(
      events.on('tile:broken', ({ tx, ty }) => {
        this.roomView.breakTile(tx, ty);
        this.debris.burst(tx + 0.5, ty + 0.5);
        this.cameraRig.shake(0.25);
      }),
      events.on('player:shifted', () => this.playerView.onShift()),
      events.on('player:landed', ({ impact }) => {
        this.playerView.onLand(impact);
        if (impact > 28) this.cameraRig.shake(0.3);
      }),
      events.on('player:hurt', () => this.cameraRig.shake(0.35)),
    );
    this.lights[1]?.position.set(-6, 10, 12);
    this.ctx.renderer.scene.add(this.debris.mesh, ...this.lights);
    this.load();
  }

  exit(): void {
    for (const off of this.unsubscribe.splice(0)) off();
    this.unload();
    this.debris.dispose();
    for (const light of this.lights) light.removeFromParent();
  }

  update(dt: number): void {
    const { input } = this.ctx;
    if (input.wasPressed('restart')) {
      this.unload();
      this.load();
      return;
    }
    this.clock += dt;

    const intent = this.completed ? IDLE_INTENT : readIntent(input);
    for (const event of updatePlayer(this.player, intent, this.level.grid, dt)) {
      this.onPlayerEvent(event);
    }
    const entityEvents = updateEntities(
      this.level.entities,
      this.player,
      this.level.grid,
      this.clock,
      dt,
    );
    for (const event of entityEvents) this.onEntityEvent(event);
    this.emitStatsIfChanged();
  }

  render(alpha: number, frameDt: number): void {
    this.time += frameDt;
    this.playerView.sync(this.player, alpha, frameDt, this.time);
    this.entityViews.update(this.level.entities, this.time);
    this.debris.update(frameDt);
    this.cameraRig.update(this.playerView.root.position, this.player.facing, frameDt);
    this.ctx.renderer.render();
  }

  private load(): void {
    this.level = parseLevel(this.definition);
    const [firstForm = 'amoeba'] = this.definition.startForms;
    this.player = createPlayer(this.level.spawn, firstForm, this.definition.startForms);
    this.completed = false;
    this.clock = 0;
    this.lastStats = '';

    this.roomView = new RoomView(this.level.grid);
    this.entityViews = new EntityViews(this.level.entities);
    this.playerView = new PlayerView(this.player);
    this.ctx.renderer.scene.add(this.roomView.root, this.entityViews.root, this.playerView.root);
    this.cameraRig.setBounds(0, this.level.grid.width, 0, this.level.grid.height);
    this.cameraRig.snapTo(this.player.body.pos);

    this.ctx.events.emit('level:started', {
      title: this.definition.title,
      form: this.player.form,
      unlocked: this.player.unlocked,
    });
  }

  private unload(): void {
    this.roomView.dispose();
    this.entityViews.dispose();
    this.playerView.dispose();
  }

  private emitStatsIfChanged(): void {
    const { energy, dna } = this.player;
    const key = `${energy}|${dna}`;
    if (key === this.lastStats) return;
    this.lastStats = key;
    this.ctx.events.emit('player:stats', { energy, maxEnergy: ENERGY.max, dna });
  }

  private onEntityEvent(event: EntityEvent): void {
    const { events } = this.ctx;
    const player = this.player;
    switch (event.type) {
      case 'checkpoint':
        player.checkpoint = { ...event.feet };
        healPlayer(player, ENERGY.max);
        events.emit('checkpoint:reached', null);
        break;
      case 'foodEaten':
        healPlayer(player, FOOD.energy);
        player.dna += FOOD.dna;
        break;
      case 'unlocked': {
        if (!player.unlocked.includes(event.form)) player.unlocked.push(event.form);
        // Becoming the new form right away shows the player what they just gained.
        const from = player.form;
        player.timers.shiftCooldown = 0;
        events.emit('form:unlocked', {
          form: event.form,
          unlocked: player.unlocked,
          message: this.definition.unlockMessages?.[event.form] ?? null,
        });
        if (tryShift(player, event.form, this.level.grid) === 'shifted') {
          events.emit('player:shifted', { from, to: event.form });
        }
        break;
      }
      case 'memo': {
        const text = this.definition.memos?.[event.key];
        if (text) events.emit('memo:show', { text });
        break;
      }
      case 'hazard': {
        const result = damagePlayer(player, event.damage, event.fromX);
        if (result === 'hurt') events.emit('player:hurt', { energy: player.energy });
        if (result === 'died') {
          respawnPlayer(player);
          this.cameraRig.snapTo(player.body.pos);
          events.emit('player:respawned', null);
        }
        break;
      }
      case 'goal':
        this.completed = true;
        events.emit('level:completed', null);
        break;
    }
  }

  private onPlayerEvent(event: PlayerEvent): void {
    const { events } = this.ctx;
    switch (event.type) {
      case 'shifted':
        events.emit('player:shifted', { from: event.from, to: event.to });
        break;
      case 'shiftBlocked':
        events.emit('player:shiftBlocked', { to: event.to });
        break;
      case 'shiftLocked':
        events.emit('player:shiftLocked', { to: event.to });
        break;
      case 'ability':
        events.emit('player:ability', { ability: event.ability });
        break;
      case 'jumped':
        events.emit('player:jumped', null);
        break;
      case 'landed':
        events.emit('player:landed', { impact: event.impact });
        break;
      case 'tileBroken':
        events.emit('tile:broken', event.tile);
        break;
    }
  }
}
