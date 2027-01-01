import Phaser from 'phaser';
import { FINISH_LINE, GAME as G } from '../config';
import { cellCentres, cellSize } from '../core/activePiece';
import { centre, pose } from '../core/pose';
import type { Active, PieceView, Point, WorldView } from '../types';
import { BrickLayer } from './brickTexture';
import { finishLineAlpha, viewportTopWorldY } from './camera';
import { addHouse } from './house';
import { BOARD_SCALE } from './lanes';
import { closestPoint, drawStrands, drawVines } from './vines';
import { SURFACE } from './water';

/** Vines and shadows are sized for 32px cells. */
const DETAIL_SCALE = G.cell / 32;

/** Corners of an axis-aligned square, given its top-left corner. */
export const square = (x: number, y: number, size: number): Point[] =>
  [{ x, y }, { x: x + size, y }, { x: x + size, y: y + size }, { x, y: y + size }];

/** House, target line and pieces of one board, drawn in world coordinates into the board's container. */
export class WorldRenderer {
  /** Below the bricks: target line, guide column and shadows. */
  private g: Phaser.GameObjects.Graphics;
  private bricks: BrickLayer;
  /** Above the bricks: vines. */
  private top: Phaser.GameObjects.Graphics;
  constructor(scene: Phaser.Scene, board: Phaser.GameObjects.Container) {
    board.add(addHouse(scene));
    this.g = scene.add.graphics();
    board.add(this.g);
    this.bricks = new BrickLayer(scene, board);
    this.top = scene.add.graphics();
    board.add(this.top);
  }

  draw(world: WorldView | null, cameraHeight = 0, finishSpan = { left: 0, right: G.boardWidth }) {
    this.g.clear();
    this.top.clear();
    this.bricks.begin();
    this.drawTargetLine(finishLineAlpha(cameraHeight), finishSpan.left, finishSpan.right);
    if (world) {
      for (const piece of world.pieces) {this.drawPiece(piece);}
      for (const bond of world.bonds)
        {drawStrands(this.top, bond.a.body.outlines(), bond.b.body.outlines(), bond.growth, DETAIL_SCALE);}
      if (world.active) {this.drawActive(world.active, cameraHeight);}
    }
    this.bricks.end();
  }

  /** Full-width black-and-white checkered finish line across the player's camera viewport. */
  private drawTargetLine(alpha: number, left: number, right: number) {
    if (alpha <= 0 || right <= left) {return;}
    const size = FINISH_LINE.squareSize;
    const targetY = G.platformY - G.targetHeight * G.cell;
    const topY = targetY - size;
    const rows = 2;
    const startCol = Math.floor(left / size);
    const endCol = Math.ceil(right / size);
    const width = right - left;
    this.g.fillStyle(0x000000, 0.25 * alpha).fillRect(left, topY + 2, width, size * rows);
    for (let row = 0; row < rows; row++) {
      for (let col = startCol; col < endCol; col++) {
        const isLight = (((row + col) % 2) + 2) % 2 === 0;
        const x0 = Math.max(left, col * size);
        const x1 = Math.min(right, (col + 1) * size);
        this.g.fillStyle(isLight ? 0xffffff : 0x1b1526, alpha)
          .fillRect(x0, topY + row * size, x1 - x0, size);
      }
    }
    this.g.lineStyle(1, 0x1b1526, 0.9 * alpha).strokeRect(left, topY, width, size * rows);
  }

  private drawPiece(piece: PieceView) {
    const outlines = piece.body.outlines();
    for (const outline of outlines)
      {this.g.fillStyle(0x000000, 0.22)
        .fillPoints(outline.map(v => new Phaser.Math.Vector2(v.x + 4 * DETAIL_SCALE, v.y + 5 * DETAIL_SCALE)), true);}
    const { angle, origin, size, cells } = pose(outlines);
    this.bricks.rotated(piece.kind, cells, cells[0], origin.x, origin.y, angle, size, piece.stone);
    if (piece.hasVines) {this.drawPieceVines(piece);}
  }

  private drawPieceVines(piece: PieceView) {
    const outlines = piece.body.outlines(), source = piece.vineSource;
    let origin: Point | undefined;
    if (!(piece.vineGrowth >= 1)) {
      origin = source ? closestPoint(outlines, source.body.outlines()) : centre(outlines.flat());
    }
    drawVines(this.top, outlines, { magic: piece.hasTreeMagic, growth: piece.vineGrowth, origin, scale: DETAIL_SCALE });
  }

  private drawActive(active: Readonly<Active>, cameraHeight: number) {
    const { kind, cells, x, y, treeMagic, vineGrowth } = active;
    const s = cellSize(active), xs = cells.map(c => c[0]);
    const guideTop = viewportTopWorldY(cameraHeight);
    const waterY = G.platformY + (G.height * SURFACE - G.platformScreenY) / BOARD_SCALE;
    this.g.fillStyle(0xffffff, 0.08).fillRect(
      x + Math.min(...xs) * s, guideTop,
      (Math.max(...xs) - Math.min(...xs) + 1) * s, waterY - guideTop
    );
    this.bricks.upright(kind, cells, x, y, s);
    if (!treeMagic || vineGrowth <= 0) {return;}
    const outlines = cells.map(([cx, cy]) => square(x + cx * s, y + cy * s, s));
    drawVines(this.top, outlines, { magic: true, growth: vineGrowth, origin: centre(outlines.flat()), scale: DETAIL_SCALE });
  }
}

/** Centre of the piece in hand, where the wand's bolt strikes. */
export function activeCentre(active: Readonly<Active>): Point {
  return centre(cellCentres(active));
}
