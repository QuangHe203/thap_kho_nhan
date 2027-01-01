import Phaser from 'phaser';
import { BackgroundRenderer, loadBackground } from './render/background';
import { Board } from './render/board';
import { cameraScrollY, dampCameraHeight, targetMatchCameraHeight } from './render/camera';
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

/** Sends this tab's commands and draws every tower of the match with one shared camera. */
export class GameScene extends Phaser.Scene {
  private background!: BackgroundRenderer;
  private water!: WaterRenderer;
  private boards: Board[] = [];
  private boardsMatch = -1;
  private cameraHeight = 0;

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
    if (commands.length > 0 && this.feed.canControl()) {this.feed.send(commands);}
    const towers = this.feed.towers();
    this.syncBoards(towers);
    this.cameraHeight = towers.length === 0
      ? 0
      : dampCameraHeight(this.cameraHeight, targetMatchCameraHeight(towers.map(tower => tower.snapshot.height)), delta);
    this.cameras.main.setViewport(0, 0, this.scale.width, this.scale.height);
    this.cameras.main.setScroll(0, cameraScrollY(this.cameraHeight));
    this.background.update(time);
    towers.forEach((tower, i) =>
      this.boards[i].draw(tower, i, towers.length, this.scale.width, this.cameraHeight, time, delta)
    );
    this.water.update(time);
    this.hud.renderHud(towers);
  }

  /** Boards are created when a match starts and dropped once the room is back to waiting. */
  private syncBoards(towers: TowerView[]) {
    if (this.boardsMatch === this.feed.match && this.boards.length === towers.length) {return;}
    this.boards.forEach(board => board.destroy());
    this.boards = towers.map(tower => {
      return new Board(this, tower, this.cameras.main);
    });
    this.cameras.main.setVisible(true);
    this.boardsMatch = this.feed.match;
    this.commands.clear();
  }
}
