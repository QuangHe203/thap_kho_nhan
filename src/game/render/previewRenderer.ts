import type Phaser from 'phaser';
import { SHAPES, type Kind } from '../types';
import { BrickLayer } from './brickTexture';
import { LANE_WIDTH } from './lanes';
import { drawVines } from './vines';
import { square } from './worldRenderer';

const BOX = { width: 96, height: 72, top: 84, margin: 8 };
const CELL = 20;

/** "Next piece" box in the top-right corner of a player's lane, in screen pixels. */
export class PreviewRenderer {
  private g: Phaser.GameObjects.Graphics;
  private bricks: BrickLayer;
  private top: Phaser.GameObjects.Graphics;
  constructor(scene: Phaser.Scene, parent: Phaser.GameObjects.Container) {
    this.g = scene.add.graphics();
    parent.add(this.g);
    this.bricks = new BrickLayer(scene, parent);
    this.top = scene.add.graphics();
    parent.add(this.top);
  }

  draw(next: Kind | null, vines: boolean, laneLeft: number) {
    this.g.clear();
    this.top.clear();
    this.bricks.begin();
    if (next) {
      const left = laneLeft + LANE_WIDTH - BOX.margin - BOX.width;
      const x = left + BOX.width / 2, y = BOX.top + 42;
      this.g.fillStyle(0xffffff, 0.92).fillRoundedRect(left, BOX.top, BOX.width, BOX.height, 10);
      this.bricks.upright(next, SHAPES[next], x, y, CELL, vines);
      if (vines) drawVines(this.top, SHAPES[next].map(([cx, cy]) => square(x + cx * CELL, y + cy * CELL, CELL)), { magic: true, scale: 0.65 });
    }
    this.bricks.end();
  }
}
