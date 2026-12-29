import type Phaser from 'phaser';
import { SHAPES, type Kind } from '../types';
import { drawVines } from './vines';
import { drawBlock, square } from './worldRenderer';

/** "Next piece" box, fixed to the screen. */
export class PreviewRenderer {
  private g: Phaser.GameObjects.Graphics;
  constructor(scene: Phaser.Scene) { this.g = scene.add.graphics().setScrollFactor(0); }

  draw(next: Kind | null, vines: boolean) {
    this.g.clear();
    if (!next) return;
    this.g.fillStyle(0xffffff, 0.92).fillRoundedRect(690, 56, 96, 72, 10);
    for (const [cx, cy] of SHAPES[next]) drawBlock(this.g, next, 738 + cx * 20, 98 + cy * 20, 20);
    if (vines) drawVines(this.g, SHAPES[next].map(([cx, cy]) => square(738 + cx * 20, 98 + cy * 20, 20)), { magic: true, scale: 0.65 });
  }
}
