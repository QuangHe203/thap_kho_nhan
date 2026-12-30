import Phaser from 'phaser';
import type { TowerView } from '../types';
import { laneLeft, placeBoard } from './lanes';
import { PreviewRenderer } from './previewRenderer';
import { WizardRenderer } from './wizard';
import { activeCentre, WorldRenderer } from './worldRenderer';

/** Everything drawn for one player's tower in its lane: house, pieces, mage and "next" box. */
export class Board {
  /** World coordinates, scaled into the lane. */
  private board: Phaser.GameObjects.Container;
  /** Screen coordinates. */
  private screen: Phaser.GameObjects.Container;
  private world: WorldRenderer;
  private wizard: WizardRenderer;
  private preview: PreviewRenderer;
  private actions: number;
  private casts: number;

  constructor(scene: Phaser.Scene, first: TowerView) {
    this.board = scene.add.container();
    this.world = new WorldRenderer(scene, this.board);
    this.wizard = new WizardRenderer(scene, this.board, first.local);
    this.screen = scene.add.container();
    this.preview = new PreviewRenderer(scene, this.screen);
    this.actions = first.actions;
    this.casts = first.casts;
  }

  draw(tower: TowerView, lane: number, screenWidth: number, time: number, delta: number) {
    const { world, snapshot } = tower;
    if (tower.actions > this.actions) this.wizard.cast();
    if (tower.casts > this.casts) this.wizard.castTreeMagic();
    this.actions = tower.actions;
    this.casts = tower.casts;
    this.wizard.followHeight(snapshot.height);
    placeBoard(this.board, screenWidth, lane);
    this.board.setAlpha(tower.eliminated ? 0.45 : 1);
    this.wizard.update(time, delta, world.active ? activeCentre(world.active) : null);
    this.world.draw(world);
    const live = !tower.eliminated && (snapshot.state === 'READY' || snapshot.state === 'PLAYING');
    this.preview.draw(live ? world.next : null, world.nextHasVines, laneLeft(screenWidth, lane));
  }

  destroy() {
    this.board.destroy();
    this.screen.destroy();
  }
}
