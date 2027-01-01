import Phaser from 'phaser';
import { BACKGROUND_COLOR, BackgroundRenderer, loadBackground } from './render/background';
import { Board } from './render/board';
import { LANE_WIDTH } from './render/lanes';
import { WaterRenderer } from './render/water';
import type { Command, TowerView } from './types';

export interface CommandSource { poll(dt: number): Command[]; clear(): void; }
export interface Hud { renderHud(towers: readonly TowerView[]): void; }
/** The match as the server sends it. */
export interface MatchSource {
  /** Changes when a new match starts. */
  readonly match: number;
  towers(): TowerView[];
  /** Whether this tab's player has a tower still in the race. */
  canControl(): boolean;
  send(commands: Command[]): void;
}

/** Sends this tab's commands and draws every tower of the match, one independent camera per lane. */
export class GameScene extends Phaser.Scene {
  private background!: BackgroundRenderer;
  private water!: WaterRenderer;
  private boards: Board[] = [];
  private laneCameras: Phaser.Cameras.Scene2D.Camera[] = [];
  private boardsMatch = -1;

  // Field names must not clash with Phaser.Scene's own `input` and `events`.
  constructor(private feed: MatchSource, private commands: CommandSource, private hud: Hud) {
    super('game');
  }

  preload() {
    loadBackground(this);
  }

  create() {
    this.background = new BackgroundRenderer(this);
    this.water = new WaterRenderer(this);
  }

  update(time: number, delta: number) {
    // The server runs the simulation; keys only turn into commands while this player's tower is in play.
    const commands = this.commands.poll(delta / 1000);
    if (commands.length > 0 && this.feed.canControl()) this.feed.send(commands);
    const towers = this.feed.towers();
    this.syncBoards(towers);
    this.background.update(time);
    towers.forEach((tower, i) =>
      this.boards[i].draw(tower, i, towers.length, this.scale.width, this.scale.height, time, delta)
    );
    this.water.update(time);
    this.hud.renderHud(towers);
  }

  /** Boards and lane cameras are created when a match starts and dropped once the room is back to waiting. */
  private syncBoards(towers: TowerView[]) {
    if (this.boardsMatch === this.feed.match && this.boards.length === towers.length) return;
    this.laneCameras.forEach(camera => this.cameras.remove(camera));
    this.laneCameras = [];
    this.boards.forEach(board => board.destroy());
    this.boards = towers.map(tower => {
      const camera = this.cameras.add(0, 0, LANE_WIDTH, this.scale.height).setBackgroundColor(BACKGROUND_COLOR);
      this.laneCameras.push(camera);
      return new Board(this, tower, camera);
    });
    // Lane cameras cover the entire canvas during a match, so hide the lobby camera to avoid mismatched margins.
    this.cameras.main.setVisible(this.boards.length === 0);
    for (const board of this.boards) this.cameras.main.ignore(board.objects);
    this.laneCameras.forEach((camera, i) => {
      this.boards.forEach((board, j) => {
        if (i !== j) camera.ignore(board.objects);
      });
    });
    this.boardsMatch = this.feed.match;
    this.commands.clear();
  }
}
