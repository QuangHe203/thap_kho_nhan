import Phaser from 'phaser';
import { GAME as G } from '../config';
import type { Active, Kind, PieceView, Point, WorldView } from '../types';
import { COLORS } from './colors';
import { closestPoint, drawStrands, drawVines } from './vines';

export function drawBlock(g: Graphics, kind: Kind, x: number, y: number, size: number) {
  g.fillStyle(COLORS[kind]).fillRect(x, y, size, size);
  g.fillStyle(0xffffff, 0.3).fillRect(x + 3, y + 3, size - 6, size / 5);
  g.lineStyle(2, 0xffffff).strokeRect(x, y, size, size);
}

type Graphics = Phaser.GameObjects.Graphics;

/** Corners of an axis-aligned square, given its top-left corner. */
export const square = (x: number, y: number, size: number): Point[] =>
  [{ x, y }, { x: x + size, y }, { x: x + size, y: y + size }, { x, y: y + size }];

const PAL = {
  line: 0x2a1f3d,
  grass: 0x6fd84a, grassLight: 0xb4f06a, grassDark: 0x2f9a45,
  soil: 0x3c5a4e, soilDark: 0x2b4038, stone: 0x8a8cab, stoneLight: 0xb4b6cf, stoneDark: 0x66688f,
  wood: 0x8a3f24, woodLight: 0xb35a32, woodDark: 0x5a2416, sign: 0xc9773f,
  roof: 0xe0457a, roofLight: 0xf27aa0, roofDark: 0xa82e5f,
  plaster: 0xe58a5c, plasterDark: 0xc0663f, glass: 0x3a3f7a, glow: 0xffb347,
  awning: 0xf08a3c, awningLight: 0xffe0b0, step: 0xd84a5a,
  flowers: [0xffd84a, 0xff8fb0, 0xffffff]
};

/** Island with a house on it; the flat roof top sits at G.platformY and matches the physics body. */
function drawPlatform(g: Graphics) {
  const w = G.platformCells * G.cell, left = G.width / 2 - w / 2;
  drawIsland(g, left + 16, w - 32, G.islandY);
  drawHouse(g, left, w, G.platformY, G.islandY);
  drawIslandFront(g, left + 16, w - 32, G.islandY);
}

function drawIsland(g: Graphics, left: number, w: number, y: number) {
  const right = left + w;
  // Wooden crate and post sinking into the sea.
  const cx = left + 34, cw = w - 92, cy = y + 34, ch = 110;
  g.fillStyle(PAL.line).fillRect(cx - 3, cy, cw + 6, ch);
  g.fillStyle(PAL.wood).fillRect(cx, cy, cw, ch);
  for (let py = cy + 14; py < cy + ch; py += 16) g.fillStyle(PAL.woodDark).fillRect(cx, py, cw, 3);
  g.fillStyle(PAL.woodLight).fillRect(cx, cy, 6, ch);
  g.fillStyle(PAL.line).fillRect(cx + 20, cy + 18, cw - 40, 24);
  g.fillStyle(PAL.sign).fillRect(cx + 23, cy + 21, cw - 46, 18);
  g.fillStyle(PAL.woodDark).fillRect(cx + 32, cy + 26, cw - 64, 3).fillRect(cx + 32, cy + 32, cw - 64, 3);
  g.fillStyle(PAL.line).fillRect(right - 34, cy, 18, ch);
  g.fillStyle(PAL.wood).fillRect(right - 31, cy, 12, ch);
  g.fillStyle(PAL.woodLight).fillRect(right - 31, cy, 3, ch);

  // Soil band with embedded stones.
  g.fillStyle(PAL.line).fillRoundedRect(left - 3, y + 8, w + 6, 34, 8);
  g.fillStyle(PAL.soil).fillRoundedRect(left, y + 10, w, 29, 6);
  g.fillStyle(PAL.soilDark).fillRect(left + 4, y + 30, w - 8, 6);
  for (const [sx, sy, sw] of [[16, 22, 16], [64, 26, 12], [136, 20, 18], [192, 25, 14], [102, 30, 9]]) {
    g.fillStyle(PAL.line).fillRoundedRect(left + sx - 1, y + sy - 1, sw + 2, 10, 3);
    g.fillStyle(PAL.stone).fillRoundedRect(left + sx, y + sy, sw, 8, 3);
    g.fillStyle(PAL.stoneLight).fillRect(left + sx + 2, y + sy + 1, sw - 6, 2);
  }

  // Mossy rock hugging the left side.
  g.fillStyle(PAL.line).fillEllipse(left + 4, y + 22, 46, 48);
  g.fillStyle(PAL.stone).fillEllipse(left + 4, y + 22, 40, 42);
  g.fillStyle(PAL.stoneLight).fillEllipse(left - 2, y + 14, 14, 10);
  g.fillStyle(PAL.grassDark).fillEllipse(left + 2, y + 2, 34, 14);
}

function drawHouse(g: Graphics, left: number, w: number, top: number, ground: number) {
  const right = left + w, eave = top + 40, wl = left + 22, wr = right - 22;

  // Stone wall.
  g.fillStyle(PAL.line).fillRect(wl - 3, eave, wr - wl + 6, ground - eave + 4);
  g.fillStyle(PAL.stone).fillRect(wl, eave, wr - wl, ground - eave + 4);
  for (let row = 0, sy = eave + 6; sy < ground; row++, sy += 14) {
    for (let sx = wl + (row % 2 ? 4 : 14); sx < wr - 14; sx += 24) {
      g.fillStyle(PAL.stoneDark).fillRoundedRect(sx, sy, 20, 11, 3);
      g.fillStyle(PAL.stoneLight).fillRect(sx + 3, sy + 2, 12, 2);
    }
  }

  // Plaster annex on the left with a glowing window and striped awning.
  const ax = wl, aw = 92;
  g.fillStyle(PAL.line).fillRect(ax, eave, aw + 3, ground - eave + 4);
  g.fillStyle(PAL.plaster).fillRect(ax, eave, aw, ground - eave + 4);
  g.fillStyle(PAL.plasterDark).fillRect(ax + aw - 6, eave, 6, ground - eave + 4);
  const winX = ax + 18, winY = eave + 30, winW = 54, winH = 34;
  g.fillStyle(PAL.line).fillRect(winX - 4, winY - 4, winW + 8, winH + 8);
  g.fillStyle(PAL.glass).fillRect(winX, winY, winW, winH);
  g.fillStyle(PAL.glow, 0.85).fillRect(winX + 3, winY + 3, winW - 6, winH - 6);
  g.fillStyle(PAL.line).fillRect(winX + winW / 2 - 2, winY, 4, winH).fillRect(winX, winY + winH / 2 - 2, winW, 4);
  const awY = eave + 8, stripes = 6, sw = (winW + 24) / stripes;
  g.fillStyle(PAL.line).fillPoints([
    { x: winX - 4, y: awY - 3 }, { x: winX + winW + 4, y: awY - 3 },
    { x: winX + winW + 15, y: awY + 19 }, { x: winX - 15, y: awY + 19 }
  ], true);
  for (let i = 0; i < stripes; i++) {
    const x0 = winX - 12 + i * sw;
    g.fillStyle(i % 2 ? PAL.awningLight : PAL.awning).fillRect(x0, awY + 6, sw, 11);
    g.fillStyle(i % 2 ? PAL.awningLight : PAL.awning).fillRect(x0 + 6, awY, sw - 4, 6);
  }

  // Arched wooden door with red steps.
  const dw = 42, dh = 62, dx = right - 98, dy = ground - dh;
  g.fillStyle(PAL.line).fillRect(dx - 4, dy, dw + 8, dh + 4).fillCircle(dx + dw / 2, dy, dw / 2 + 4);
  g.fillStyle(PAL.wood).fillRect(dx, dy, dw, dh).fillCircle(dx + dw / 2, dy, dw / 2);
  for (let x = dx + 8; x < dx + dw; x += 9) g.fillStyle(PAL.woodDark).fillRect(x, dy - dw / 2 + 6, 2, dh + dw / 2 - 6);
  g.fillStyle(PAL.glow).fillCircle(dx + dw - 8, dy + dh / 2, 3);
  g.fillStyle(PAL.line).fillRect(dx - 10, ground - 6, dw + 20, 12);
  g.fillStyle(PAL.step).fillRect(dx - 7, ground - 3, dw + 14, 8);
  g.fillStyle(PAL.line).fillRect(dx - 4, ground - 13, dw + 8, 9);
  g.fillStyle(PAL.step).fillRect(dx - 1, ground - 11, dw + 2, 6);

  // Shadow under the eave.
  g.fillStyle(PAL.line, 0.35).fillRect(wl, eave, wr - wl, 8);

  // Flat-topped roof: this is the surface the pieces land on.
  g.fillStyle(PAL.line).fillRoundedRect(left - 4, top - 3, w + 8, 46, 6);
  g.fillStyle(PAL.roof).fillRect(left, top, w, 40);
  g.fillStyle(PAL.roofDark).fillRect(left, top + 30, w, 10);
  for (const [ry, off] of [[top + 14, 0], [top + 26, 12]]) {
    g.fillStyle(PAL.roofDark).fillRect(left, ry, w, 2);
    for (let x = left + off + 10; x < left + w; x += 24) g.fillRect(x, ry - 10, 2, 10);
  }
  g.fillStyle(PAL.roofLight).fillRect(left, top + 4, w, 3);
  // Moss along the roof top, dripping over the front edge.
  g.fillStyle(PAL.grassDark);
  for (const [mx, r] of [[18, 7], [52, 5], [96, 8], [150, 6], [196, 7], [236, 5]]) g.fillCircle(left + mx, top + 3, r);
  g.fillStyle(PAL.grass).fillRect(left, top, w, 4);
  for (const [mx, r] of [[18, 5], [52, 3], [96, 6], [150, 4], [196, 5], [236, 3]]) g.fillCircle(left + mx, top + 2, r);
}

function drawIslandFront(g: Graphics, left: number, w: number, y: number) {
  const right = left + w;
  // Grass cap with a scalloped edge drooping over the soil.
  const scallops: number[] = [];
  for (let x = left - 4; x <= right + 4; x += 14) scallops.push(x);
  g.fillStyle(PAL.line).fillRect(left - 8, y - 3, w + 16, 19);
  for (const x of scallops) g.fillCircle(x, y + 16, 9);
  g.fillStyle(PAL.grassDark);
  for (const x of scallops) g.fillCircle(x, y + 15, 7);
  g.fillStyle(PAL.grass).fillRect(left - 5, y, w + 10, 14);
  for (const x of scallops) g.fillCircle(x, y + 12, 6);
  g.fillStyle(PAL.grassLight).fillRect(left - 5, y, w + 10, 4);

  // Bushes along the front of the house and over both edges.
  const bushes: [number, number, number][] = [
    [-4, 2, 13], [10, -6, 10], [38, 0, 11], [64, -4, 9], [118, -2, 10], [190, -3, 11], [w - 12, -6, 10], [w + 4, 2, 13]
  ];
  g.fillStyle(PAL.line);
  for (const [bx, by, r] of bushes) g.fillCircle(left + bx, y + by, r + 3);
  for (const [bx, by, r] of bushes) {
    g.fillStyle(PAL.grass).fillCircle(left + bx, y + by, r);
    g.fillStyle(PAL.grassLight).fillCircle(left + bx - 3, y + by - 4, r * 0.4);
  }
  [24, 52, 88, 128, 160, 204].forEach((fx, i) => {
    g.fillStyle(PAL.flowers[i % 3]).fillCircle(left + fx, y + 7 + (i % 2) * 5, 2.5);
  });
}

/** Platform, target line and pieces, in world coordinates. */
export class WorldRenderer {
  private g: Phaser.GameObjects.Graphics;
  constructor(scene: Phaser.Scene) {
    drawPlatform(scene.add.graphics());
    this.g = scene.add.graphics();
  }

  draw(world: WorldView | null) {
    this.g.clear();
    this.drawTargetLine();
    if (!world) return;
    for (const piece of world.pieces) this.drawPiece(piece);
    for (const bond of world.bonds) drawStrands(this.g, bond.a.body.outlines(), bond.b.body.outlines(), bond.growth);
    if (world.active) this.drawActive(world.active);
  }

  private drawTargetLine() {
    const targetY = G.platformY - G.targetHeight * G.cell;
    this.g.fillStyle(0x6dffc8, 0.9);
    for (let x = 150; x < 660; x += 26) this.g.fillRect(x, targetY - 3, 12, 6);
  }

  private drawPiece(piece: PieceView) {
    const g = this.g;
    for (const outline of piece.body.outlines()) {
      const points = outline.map(v => new Phaser.Math.Vector2(v.x, v.y));
      g.fillStyle(0x000000, 0.22).fillPoints(outline.map(v => new Phaser.Math.Vector2(v.x + 4, v.y + 5)), true);
      g.fillStyle(COLORS[piece.kind]).fillPoints(points, true);
      g.lineStyle(2, piece.landed ? 0x251650 : 0xfff3a0).strokePoints(points, true);
    }
    if (piece.hasVines) this.drawPieceVines(piece);
  }

  private drawPieceVines(piece: PieceView) {
    const outlines = piece.body.outlines(), source = piece.vineSource;
    const origin = source && piece.vineGrowth < 1 ? closestPoint(outlines, source.body.outlines()) : undefined;
    drawVines(this.g, outlines, { magic: piece.hasTreeMagic, growth: piece.vineGrowth, origin });
  }

  private drawActive({ kind, cells, x, y, treeMagic }: Readonly<Active>) {
    const s = G.cell, xs = cells.map(c => c[0]);
    // Guide column showing where the piece will fall.
    this.g.fillStyle(0xffffff, 0.08).fillRect(x + Math.min(...xs) * s, y, (Math.max(...xs) - Math.min(...xs) + 1) * s, G.platformY - y);
    for (const [cx, cy] of cells) drawBlock(this.g, kind, x + cx * s, y + cy * s, s);
    if (treeMagic) drawVines(this.g, cells.map(([cx, cy]) => square(x + cx * s, y + cy * s, s)), { magic: true });
  }
}
