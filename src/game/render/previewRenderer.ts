import Phaser from 'phaser';
import { SHAPES, type Kind } from '../types';
import { BrickLayer } from './brickTexture';
import { LANE_WIDTH } from './lanes';
import { drawVines } from './vines';
import { square } from './worldRenderer';

const BOX = { width: 48, height: 40, top: 0, margin: 12 };
const LID = { height: 7, overhang: 2 };
const BODY_SLANT = 6;
const CELL = 10;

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
      const x = left + BOX.width / 2, bodyTop = BOX.top + LID.height, bodyBottom = BOX.top + BOX.height, y = bodyTop + 14;
      const inset = LID.overhang;
      // Rectangular body whose bottom edge rises from left to right.
      const body = [
        new Phaser.Math.Vector2(left, bodyTop), new Phaser.Math.Vector2(left + BOX.width, bodyTop),
        new Phaser.Math.Vector2(left + BOX.width, bodyBottom - BODY_SLANT), new Phaser.Math.Vector2(left, bodyBottom),
      ];
      this.g.fillStyle(0xf4f4ff).fillPoints(body, true);
      this.g.lineStyle(1, 0x000000).strokePoints(body, true, true);
      this.g.fillStyle(0x4a4fd8).fillRect(left - inset, BOX.top, BOX.width + inset * 2, LID.height);
      this.bricks.upright(next, SHAPES[next], x, y, CELL);
      if (vines) {drawVines(this.top, SHAPES[next].map(([cx, cy]) => square(x + cx * CELL, y + cy * CELL, CELL)), { magic: true, scale: 0.33 });}
    }
    this.bricks.end();
  }
}
