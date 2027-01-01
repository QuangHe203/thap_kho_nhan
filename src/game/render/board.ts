import Phaser from 'phaser';
import type { TowerView } from '../types';
import { cameraScrollY, cameraViewport, dampCameraHeight, targetCameraHeight } from './camera';
import { DustRenderer } from './dust';
import { HeartsRenderer } from './hearts';
import { BOARD_SCALE, laneLeft, laneOf, placeBoard } from './lanes';
import { PreviewRenderer } from './previewRenderer';
import { SpellIconsRenderer } from './spellIcons';
import { WizardRenderer } from './wizard';
import { activeCentre, WorldRenderer } from './worldRenderer';

const BOARD_DEPTH = 10;
const PREVIEW_DEPTH = 200;

/** Everything drawn for one player's tower in its lane: house, pieces, mage and "next" box. */
export class Board {
  /** World coordinates, scaled into the lane. */
  private board: Phaser.GameObjects.Container;
  /** Viewport-local screen coordinates, pinned above the scrolling world and water. */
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
  private camHeight = 0;

  constructor(scene: Phaser.Scene, first: TowerView, private camera: Phaser.Cameras.Scene2D.Camera) {
    this.board = scene.add.container().setDepth(BOARD_DEPTH);
    this.world = new WorldRenderer(scene, this.board);
    this.wizard = new WizardRenderer(scene, this.board, camera, first.local);
    this.dust = new DustRenderer(scene, this.board, first.world.impact);
    this.hearts = new HeartsRenderer(scene, this.board, first.snapshot.lives);
    this.spellIcons = new SpellIconsRenderer(scene, this.board);
    this.screen = scene.add.container().setScrollFactor(0).setDepth(PREVIEW_DEPTH);
    this.preview = new PreviewRenderer(scene, this.screen);
    this.actions = first.actions;
    this.casts = first.casts;
    this.giantCasts = first.giantCasts;
  }

  /** Root display objects owned by this board, used to configure per-lane camera ignore lists. */
  get objects(): Phaser.GameObjects.GameObject[] {
    return [this.board, this.screen];
  }

  draw(tower: TowerView, index: number, count: number, screenWidth: number, screenHeight: number, time: number, delta: number) {
    const { world, snapshot } = tower;
    if (tower.actions > this.actions) this.wizard.cast();
    if (tower.casts > this.casts) this.wizard.castTreeMagic();
    if (tower.giantCasts > this.giantCasts) this.wizard.castGiantSpell();
    this.actions = tower.actions;
    this.casts = tower.casts;
    this.giantCasts = tower.giantCasts;

    this.camHeight = dampCameraHeight(this.camHeight, targetCameraHeight(snapshot.height), delta);
    const lane = laneOf(index, count);
    const boardScreenLeft = laneLeft(screenWidth, lane);
    const viewport = cameraViewport(index, count, screenWidth);
    this.camera.setViewport(viewport.x, 0, viewport.width, screenHeight);
    this.camera.setScroll(viewport.x, cameraScrollY(this.camHeight));

    this.wizard.followHeight(this.camHeight);
    placeBoard(this.board, screenWidth, lane);
    // A tower out of lives stays solid so its turn to stone shows; one whose player left is faded.
    this.board.setAlpha(tower.eliminated && snapshot.lives > 0 ? 0.45 : 1);
    this.wizard.update(time, delta, world.active ? activeCentre(world.active) : null);
    this.hearts.draw(snapshot.lives, this.wizard.feet, delta);
    this.spellIcons.draw(tower.spells, this.wizard.head);
    const finishSpan = {
      left: (viewport.x - boardScreenLeft) / BOARD_SCALE,
      right: (viewport.x + viewport.width - boardScreenLeft) / BOARD_SCALE,
    };
    this.world.draw(world, this.camHeight, finishSpan);
    this.dust.update(world.impact, delta);
    const live = !tower.eliminated && (snapshot.state === 'READY' || snapshot.state === 'PLAYING');
    // Offset within the viewport so the "next" box stays anchored to the top-right corner of the player's lane.
    this.preview.draw(live ? world.next : null, world.nextHasVines, boardScreenLeft - viewport.x);
  }

  destroy() {
    this.board.destroy();
    this.screen.destroy();
  }
}
