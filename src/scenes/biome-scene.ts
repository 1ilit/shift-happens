import type { Scene } from '../core/scene';
import { createPlayer, type Player } from '../entities/player';
import type { GameContext } from '../game-context';
import { CameraRig } from '../render/camera-rig';
import { Debris } from '../render/debris';
import { PlayerView } from '../render/player-view';
import { RoomView } from '../render/room-view';
import type { PlayerEvent } from '../systems/player-controller';
import { updatePlayer } from '../systems/player-controller';
import { IDLE_INTENT, readIntent } from '../systems/player-intent';
import { parseRoom, type RoomData } from '../world/tile-grid';

const GOAL_RADIUS = 0.9;

/**
 * A playable room: owns the simulation state (grid, player) and its views, and
 * translates simulation results into bus events for everything else to react to.
 */
export class BiomeScene implements Scene {
  private room!: RoomData;
  private player!: Player;
  private roomView!: RoomView;
  private playerView!: PlayerView;
  private readonly debris = new Debris();
  private readonly cameraRig: CameraRig;
  private readonly unsubscribe: (() => void)[] = [];
  private completed = false;
  private time = 0;

  constructor(
    private readonly ctx: GameContext,
    private readonly roomSource: string,
  ) {
    this.cameraRig = new CameraRig(ctx.renderer.camera);
  }

  /** Read-only snapshot for the dev console (`__shift.player()`); not used by gameplay. */
  debugPlayer(): Readonly<Player> {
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
    );
    this.ctx.renderer.scene.add(this.debris.mesh);
    this.load();
  }

  exit(): void {
    for (const off of this.unsubscribe.splice(0)) off();
    this.unload();
    this.debris.dispose();
  }

  update(dt: number): void {
    const { input, events } = this.ctx;
    if (input.wasPressed('restart')) {
      this.unload();
      this.load();
      return;
    }

    const intent = this.completed ? IDLE_INTENT : readIntent(input);
    const results = updatePlayer(this.player, intent, this.room.grid, dt);
    for (const event of results) this.dispatch(event);

    const { pos } = this.player.body;
    const goal = this.room.goal;
    if (!this.completed && Math.hypot(pos.x - goal.x, pos.y - goal.y) < GOAL_RADIUS) {
      this.completed = true;
      events.emit('room:completed', null);
    }
  }

  render(alpha: number, frameDt: number): void {
    this.time += frameDt;
    this.playerView.sync(this.player, alpha, frameDt, this.time);
    this.roomView.update(this.time);
    this.debris.update(frameDt);
    this.cameraRig.update(this.playerView.root.position, this.player.facing, frameDt);
    this.ctx.renderer.render();
  }

  private load(): void {
    this.room = parseRoom(this.roomSource);
    this.player = createPlayer(this.room.spawn);
    this.completed = false;
    this.roomView = new RoomView(this.room.grid, this.room.goal);
    this.playerView = new PlayerView(this.player);
    this.ctx.renderer.scene.add(this.roomView.root, this.playerView.root);
    this.cameraRig.snapTo(this.player.body.pos);
    this.ctx.events.emit('room:started', { form: this.player.form });
  }

  private unload(): void {
    this.roomView.dispose();
    this.playerView.dispose();
  }

  private dispatch(event: PlayerEvent): void {
    const { events } = this.ctx;
    switch (event.type) {
      case 'shifted':
        events.emit('player:shifted', { from: event.from, to: event.to });
        break;
      case 'shiftBlocked':
        events.emit('player:shiftBlocked', { to: event.to });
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
