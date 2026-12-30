import Phaser from 'phaser';
import { BackgroundRenderer, loadBackground } from './render/background';
import { Board } from './render/board';
import { updateTowerView } from './render/camera';
import { laneOf } from './render/lanes';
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

/** Sends this tab's commands and draws every tower of the match, one per lane. */
export class GameScene extends Phaser.Scene {
  private background!: BackgroundRenderer;
  private water!: WaterRenderer;
  private boards: Board[] = [];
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
    updateTowerView(this.cameras.main);
    this.background.update(time);
    towers.forEach((tower, i) => this.boards[i].draw(tower, laneOf(i, towers.length), this.scale.width, time, delta));
    this.water.update(time);
    this.hud.renderHud(towers);
  }

  /** Boards are created when a match starts (never before) and dropped once the room is back to waiting. */
  private syncBoards(towers: TowerView[]) {
    if (this.boardsMatch === this.feed.match && this.boards.length === towers.length) return;
    this.boards.forEach(board => board.destroy());
    this.boards = towers.map(tower => new Board(this, tower));
    this.boardsMatch = this.feed.match;
    this.commands.clear();
  }
}
