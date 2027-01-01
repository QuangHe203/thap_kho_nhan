import type Phaser from 'phaser';
import { GAME as G } from '../config';
import type { Point } from '../types';
import { BOARD_SCALE } from './lanes';

/** Screen pixels, turned into the board's world units. */
const SIZE = 16 / BOARD_SCALE;
const SPACING = 19 / BOARD_SCALE;
const SHAKE = 1.5 / BOARD_SCALE;
/** How long a heart shakes before it turns into an X. */
const SHAKE_MS = 450;
/** Texture pixels; scaled down for smooth edges. */
const RES = 48;
const HEART = 'life-heart', CROSS = 'life-cross';
const OUTLINE = '#1e132b';

/** The lives under a mage: hearts that turn into X from the left, one after another. */
export class HeartsRenderer {
  private icons: Phaser.GameObjects.Image[];
  private crossed: number;
  private shaken = 0;

  constructor(scene: Phaser.Scene, board: Phaser.GameObjects.Container, lives: number) {
    createTextures(scene);
    // Lives already lost when the board appears are not replayed.
    this.crossed = G.maxLost - lives;
    this.icons = Array.from({ length: G.maxLost }, () => scene.add.image(0, 0, HEART).setScale(SIZE / RES));
    board.add(this.icons);
  }

  /** `anchor` is the point just under the mage. */
  draw(lives: number, anchor: Point, delta: number) {
    const lost = G.maxLost - lives;
    if (this.crossed < lost && (this.shaken += delta) >= SHAKE_MS) {
      this.crossed++;
      this.shaken = 0;
    }
    this.icons.forEach((icon, i) => {
      const shaking = i === this.crossed && this.crossed < lost;
      const x = anchor.x + (i - (G.maxLost - 1) / 2) * SPACING + (shaking ? Math.sin(this.shaken / 18) * SHAKE : 0);
      icon.setTexture(i < this.crossed ? CROSS : HEART).setPosition(x, anchor.y + SIZE / 2);
    });
  }
}

function createTextures(scene: Phaser.Scene) {
  if (scene.textures.exists(HEART)) {return;}
  const texture = (key: string, paint: (ctx: CanvasRenderingContext2D) => void) => {
    const tex = scene.textures.createCanvas(key, RES, RES)!;
    const ctx = tex.getContext();
    ctx.lineJoin = ctx.lineCap = 'round';
    paint(ctx);
    tex.refresh();
  };

  texture(HEART, ctx => {
    ctx.beginPath();
    ctx.moveTo(24, 43);
    ctx.bezierCurveTo(8, 32, 3, 23, 4, 16);
    ctx.bezierCurveTo(6, 3, 20, 2, 24, 13);
    ctx.bezierCurveTo(28, 2, 42, 3, 44, 16);
    ctx.bezierCurveTo(45, 23, 40, 32, 24, 43);
    ctx.closePath();
    ctx.fillStyle = '#e8304a';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#ff9aaa';
    ctx.beginPath();
    ctx.ellipse(14, 15, 5, 3.5, -0.7, 0, Math.PI * 2);
    ctx.fill();
  });

  texture(CROSS, ctx => {
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(38, 38);
    ctx.moveTo(38, 10);
    ctx.lineTo(10, 38);
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 15;
    ctx.stroke();
    ctx.strokeStyle = '#b9b4c9';
    ctx.lineWidth = 7;
    ctx.stroke();
  });
}
