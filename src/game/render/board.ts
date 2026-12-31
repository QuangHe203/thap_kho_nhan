import Phaser from 'phaser';
import type { TowerView } from '../types';
import { DustRenderer } from './dust';
import { HeartsRenderer } from './hearts';
import { laneLeft, placeBoard } from './lanes';
import { PreviewRenderer } from './previewRenderer';
import { SpellIconsRenderer } from './spellIcons';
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
  private dust: DustRenderer;
  private preview: PreviewRenderer;
  private hearts: HeartsRenderer;
  private spellIcons: SpellIconsRenderer;
  private actions: number;
  private casts: number;
  private giantCasts: number;

  constructor(scene: Phaser.Scene, first: TowerView) {
    this.board = scene.add.container();
    this.world = new WorldRenderer(scene, this.board);
    this.wizard = new WizardRenderer(scene, this.board, first.local);
    this.dust = new DustRenderer(scene, this.board, first.world.impact);
    this.hearts = new HeartsRenderer(scene, this.board, first.snapshot.lives);
        this.spellIcons = new SpellIconsRenderer(scene, this.board);
    this.screen = scene.add.container();
    this.preview = new PreviewRenderer(scene, this.screen);
    this.actions = first.actions;
    this.casts = first.casts;
    this.giantCasts = first.giantCasts;
  }

  draw(tower: TowerView, lane: number, screenWidth: number, time: number, delta: number) {
    const { world, snapshot } = tower;
    if (tower.actions > this.actions) this.wizard.cast();
    if (tower.casts > this.casts) this.wizard.castTreeMagic();
    if (tower.giantCasts > this.giantCasts) this.wizard.castGiantSpell();
    this.actions = tower.actions;
    this.casts = tower.casts;
    this.giantCasts = tower.giantCasts;
    this.wizard.followHeight(snapshot.height);
    placeBoard(this.board, screenWidth, lane);
    // A tower out of lives stays solid so its turn to stone shows; one whose player left is faded.
    this.board.setAlpha(tower.eliminated && snapshot.lives > 0 ? 0.45 : 1);
    this.wizard.update(time, delta, world.active ? activeCentre(world.active) : null);
    this.hearts.draw(snapshot.lives, this.wizard.feet, delta);
    this.spellIcons.draw(tower.spells, this.wizard.head);
    this.world.draw(world);
    this.dust.update(world.impact, delta);
    const live = !tower.eliminated && (snapshot.state === 'READY' || snapshot.state === 'PLAYING');
    this.preview.draw(live ? world.next : null, world.nextHasVines, laneLeft(screenWidth, lane));
  }

  destroy() {
    this.board.destroy();
    this.screen.destroy();
  }
}
