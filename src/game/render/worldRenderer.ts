import Phaser from 'phaser';
import { GAME as G } from '../config';
import { cellCentres, cellSize } from '../core/activePiece';
import { centre, pose } from '../core/pose';
import type { Active, PieceView, Point, WorldView } from '../types';
import { BrickLayer } from './brickTexture';
import { addHouse } from './house';
import { closestPoint, drawStrands, drawVines } from './vines';
import { BOARD_SCALE } from './lanes';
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

  draw(world: WorldView | null) {
    this.g.clear();
    this.top.clear();
    this.bricks.begin();
    this.drawTargetLine();
    if (world) {
      for (const piece of world.pieces) this.drawPiece(piece);
      for (const bond of world.bonds)
        drawStrands(this.top, bond.a.body.outlines(), bond.b.body.outlines(), bond.growth, DETAIL_SCALE);
      if (world.active) this.drawActive(world.active);
    }
    this.bricks.end();
  }

  private drawTargetLine() {
    const targetY = G.platformY - G.targetHeight * G.cell;
    this.g.fillStyle(0x6dffc8, 0.9);
    for (let x = G.cell; x < G.boardWidth - G.cell; x += 26) this.g.fillRect(x, targetY - 3, 12, 6);
  }

  private drawPiece(piece: PieceView) {
    const outlines = piece.body.outlines();
    for (const outline of outlines)
      this.g.fillStyle(0x000000, 0.22)
        .fillPoints(outline.map(v => new Phaser.Math.Vector2(v.x + 4 * DETAIL_SCALE, v.y + 5 * DETAIL_SCALE)), true);
    const { angle, origin, size, cells } = pose(outlines);
    this.bricks.rotated(piece.kind, cells, cells[0], origin.x, origin.y, angle, size, piece.stone);
    if (piece.hasVines) this.drawPieceVines(piece);
  }

  private drawPieceVines(piece: PieceView) {
    const outlines = piece.body.outlines(), source = piece.vineSource;
    const origin = piece.vineGrowth >= 1 ? undefined
      : source ? closestPoint(outlines, source.body.outlines()) : centre(outlines.flat());
    drawVines(this.top, outlines, { magic: piece.hasTreeMagic, growth: piece.vineGrowth, origin, scale: DETAIL_SCALE });
  }

  private drawActive(active: Readonly<Active>) {
    const { kind, cells, x, y, treeMagic, vineGrowth } = active;
    const s = cellSize(active), xs = cells.map(c => c[0]);
    const guideTop = G.platformY - G.platformScreenY / BOARD_SCALE;
    const waterY = G.platformY + (G.height * SURFACE - G.platformScreenY) / BOARD_SCALE;
    this.g.fillStyle(0xffffff, 0.08).fillRect(
      x + Math.min(...xs) * s, guideTop,
      (Math.max(...xs) - Math.min(...xs) + 1) * s, waterY - guideTop
    );
    this.bricks.upright(kind, cells, x, y, s);
    if (!treeMagic || vineGrowth <= 0) return;
    const outlines = cells.map(([cx, cy]) => square(x + cx * s, y + cy * s, s));
    drawVines(this.top, outlines, { magic: true, growth: vineGrowth, origin: centre(outlines.flat()), scale: DETAIL_SCALE });
  }
}

/** Centre of the piece in hand, where the wand's bolt strikes. */
export function activeCentre(active: Readonly<Active>): Point {
  return centre(cellCentres(active));
}
