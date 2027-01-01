import type Phaser from 'phaser';
import { GAME as G } from '../config';

/**
 * Island house ported from SRS/house.js. It is painted in that file's coordinates, where the flat roof
 * spans x 62..324 with its top at y 18 and the front lawn sits at y 224 (G.islandY in the world).
 */
const ROOF = { left: 62, right: 324, top: 18 };
/** Part of the source drawing that holds the house and its reflection (the sky and sea are left to the game's own backdrop). */
const BOUNDS = { x: 10, y: 10, width: 370, height: 412 };
/** Texture pixels per screen pixel, so the painting stays crisp when the canvas is scaled up. */
const RESOLUTION = 2;
const TEXTURE_KEY = 'house';
const OUTLINE = '#28142b';

/** Source units to world pixels: the roof width matches the physics platform. */
const HOUSE_SCALE = G.platformCells * G.cell / (ROOF.right - ROOF.left);

type Radii = number | number[];

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: Radii,
  fill: string | null, stroke: string | null, lineWidth = 3) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function dots(ctx: CanvasRenderingContext2D, color: string, r: number, points: number[][]) {
  ctx.fillStyle = color;
  for (const [x, y] of points) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function polygon(ctx: CanvasRenderingContext2D, points: number[][]) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
}

function drawHouse(ctx: CanvasRenderingContext2D) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Reflection of the foundation on the sea, with white ripples.
  ctx.fillStyle = 'rgba(22, 45, 107, 0.6)';
  ctx.fillRect(38, 378, 114, 42);
  ctx.fillRect(152, 396, 166, 24);
  ctx.fillRect(338, 386, 28, 34);
  ctx.strokeStyle = '#e8efff';
  ctx.lineWidth = 3;
  for (const [x1, y1, x2, y2] of [[20, 380, 148, 380], [145, 398, 326, 398], [330, 388, 375, 388], [95, 406, 190, 406]]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Wooden foundation and support post.
  ctx.fillStyle = '#421d0d';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.fillRect(40, 330, 112, 48);
  ctx.strokeRect(40, 330, 112, 48);

  ctx.fillStyle = '#5c2710';
  ctx.fillRect(340, 290, 24, 96);
  ctx.strokeRect(340, 290, 24, 96);
  ctx.fillStyle = '#331407';
  ctx.fillRect(352, 296, 8, 86);

  ctx.fillStyle = '#6e2e14';
  ctx.fillRect(152, 295, 166, 102);
  ctx.strokeRect(152, 295, 166, 102);

  ctx.fillStyle = '#914521';
  ctx.fillRect(178, 325, 120, 22);
  ctx.fillRect(202, 366, 78, 18);

  roundRect(ctx, 172, 366, 18, 30, 4, '#3b1708', null);
  roundRect(ctx, 282, 366, 18, 30, 4, '#3b1708', null);

  // Darker grass bank on the left.
  ctx.fillStyle = '#18332f';
  polygon(ctx, [[15, 250], [155, 250], [155, 340], [100, 340], [100, 355], [50, 355], [50, 335], [15, 335]]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2b633c';
  ctx.fillRect(18, 250, 120, 45);

  ctx.fillStyle = '#1f4d35';
  ctx.beginPath();
  ctx.arc(38, 255, 18, Math.PI, 0);
  ctx.arc(68, 252, 22, Math.PI, 0);
  ctx.arc(102, 258, 16, Math.PI, 0);
  ctx.fill();

  dots(ctx, '#e06d38', 3.5, [[34, 272], [44, 266], [68, 280], [82, 274], [95, 268]]);

  // Small rocks on the left.
  ctx.fillStyle = '#5c8599';
  polygon(ctx, [[20, 248], [52, 195], [80, 225], [70, 248]]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#486a7a';
  polygon(ctx, [[45, 248], [72, 198], [100, 220], [95, 248]]);
  ctx.fill();
  ctx.stroke();

  // Stone walls.
  ctx.fillStyle = '#7a8bb0';
  ctx.fillRect(85, 165, 95, 85);
  ctx.strokeRect(85, 165, 95, 85);

  const stones = [
    [85, 165, 32, 20], [117, 165, 35, 20], [152, 165, 28, 20],
    [85, 185, 25, 22], [110, 185, 38, 22], [148, 185, 32, 22],
    [85, 207, 36, 22], [121, 207, 30, 22], [151, 207, 29, 22]
  ];
  stones.forEach(([x, y, w, h], i) => roundRect(ctx, x, y, w, h, 3, i % 2 === 0 ? '#8da1c9' : '#67779c', OUTLINE, 2.5));

  roundRect(ctx, 124, 196, 22, 34, [11, 11, 2, 2], '#8f3229', OUTLINE, 3);
  ctx.strokeStyle = '#4d1712';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(135, 198);
  ctx.lineTo(135, 228);
  ctx.stroke();

  ctx.fillStyle = '#6c7ca1';
  ctx.fillRect(172, 120, 152, 118);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.strokeRect(172, 120, 152, 118);

  for (let i = 0; i < 6; i++) {roundRect(ctx, 174, 124 + i * 18, 28, 18, 4, i % 2 === 0 ? '#9bb0d4' : '#7d90b5', OUTLINE, 2.5);}

  roundRect(ctx, 292, 162, 38, 70, 6, '#5d6e94', OUTLINE, 3);
  roundRect(ctx, 296, 182, 30, 20, 4, '#4b5a7d', OUTLINE, 2.5);
  roundRect(ctx, 296, 204, 30, 24, 4, '#3f4c6b', OUTLINE, 2.5);

  ctx.fillStyle = '#ba2b67';
  polygon(ctx, [[324, 168], [356, 195], [356, 232], [324, 232]]);
  ctx.fill();
  ctx.stroke();

  // Wooden front door.
  roundRect(ctx, 206, 134, 80, 98, 2, '#8c2b1a', OUTLINE, 3.5);
  roundRect(ctx, 214, 142, 64, 86, 1, '#d95b2b', OUTLINE, 3);

  ctx.strokeStyle = '#6e2011';
  ctx.lineWidth = 2;
  for (let x = 222; x < 276; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 142);
    ctx.lineTo(x, 228);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(35, 10, 25, 0.35)';
  polygon(ctx, [[214, 142], [278, 142], [278, 228], [250, 228]]);
  ctx.fill();

  ctx.fillStyle = '#1a0b14';
  ctx.fillRect(233, 164, 26, 8);
  ctx.fillRect(241, 172, 10, 9);

  for (let i = 0; i < 3; i++) {
    const y = 212 + i * 10;
    roundRect(ctx, 216, y, 60, 10, 2, '#9bb0d4', OUTLINE, 2.5);
    ctx.fillStyle = '#c9386b';
    ctx.fillRect(234, y + 1, 24, 8);
  }

  // Railing and orange awning on the left.
  ctx.fillStyle = '#7a3016';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  for (let x = 96; x <= 156; x += 14) {
    ctx.fillRect(x, 82, 8, 36);
    ctx.strokeRect(x, 82, 8, 36);
  }

  ctx.fillStyle = '#ff8547';
  polygon(ctx, [[92, 114], [176, 114], [160, 168], [62, 168]]);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#b8441f';
  ctx.lineWidth = 2.5;
  for (let i = 1; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(92 + i * 14, 114);
    ctx.lineTo(62 + i * 16, 168);
    ctx.stroke();
  }

  ctx.fillStyle = '#c93a5b';
  ctx.fillRect(62, 160, 98, 8);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.strokeRect(62, 160, 98, 8);

  // Main front lawn.
  ctx.fillStyle = '#317a56';
  polygon(ctx, [[120, 224], [366, 224], [366, 300], [298, 300], [298, 320], [222, 320], [222, 302], [120, 302]]);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#62eb73';
  polygon(ctx, [
    [122, 224], [364, 224], [364, 268], [318, 268], [318, 282], [260, 282],
    [260, 262], [188, 262], [188, 284], [122, 284]
  ]);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(148, 222, 14, Math.PI, 0);
  ctx.arc(170, 218, 12, Math.PI, 0);
  ctx.arc(298, 218, 16, Math.PI, 0);
  ctx.arc(322, 222, 12, Math.PI, 0);
  ctx.fill();

  dots(ctx, '#ffd95e', 4, [[140, 240], [168, 248], [218, 272], [295, 242], [335, 250]]);
  dots(ctx, '#ff9933', 3, [[152, 252], [312, 256], [348, 238]]);

  // Flat pink roof with moss: its top edge is the surface the pieces land on.
  ctx.fillStyle = '#fa558c';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  polygon(ctx, [[62, 18], [324, 18], [324, 122], [176, 122], [176, 92], [62, 92]]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#c93065';
  ctx.fillRect(64, 80, 110, 10);
  ctx.fillRect(178, 110, 144, 10);

  roundRect(ctx, 72, 16, 56, 22, [0, 0, 10, 10], '#6ae37e', OUTLINE, 3.5);
  roundRect(ctx, 148, 16, 78, 28, [0, 0, 14, 14], '#6ae37e', OUTLINE, 3.5);
}

/** Adds the house so its roof top sits at G.platformY and spans the physics platform. */
export function addHouse(scene: Phaser.Scene) {
  const s = HOUSE_SCALE, px = s * RESOLUTION;
  if (!scene.textures.exists(TEXTURE_KEY)) {
    const texture = scene.textures.createCanvas(TEXTURE_KEY, Math.ceil(BOUNDS.width * px), Math.ceil(BOUNDS.height * px))!;
    const ctx = texture.getContext();
    ctx.setTransform(px, 0, 0, px, -BOUNDS.x * px, -BOUNDS.y * px);
    drawHouse(ctx);
    texture.refresh();
  }
  const left = G.boardWidth / 2 - G.platformCells * G.cell / 2;
  return scene.add.image(left + (BOUNDS.x - ROOF.left) * s, G.platformY + (BOUNDS.y - ROOF.top) * s, TEXTURE_KEY)
    .setOrigin(0, 0).setScale(1 / RESOLUTION);
}
