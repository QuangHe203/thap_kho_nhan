import type Phaser from 'phaser';
import { GAME as G, TREE_MAGIC as T } from '../config';
import { BOARD_SCALE } from './lanes';

type Point = { x: number; y: number };

/** World pixels per unit of the 320x360 drawing; the board's scale-up is undone so the mage keeps its screen size. */
const SCALE = 0.7 / 3 / BOARD_SCALE;
/** Space between the mage and the house, so it fits in its lane beside the tower. */
const TOWER_GAP = 6;
/** From the texture centre to the right edge of the drawing. */
const HALF_WIDTH = 138 * SCALE;
const HOME = { x: G.boardWidth / 2 - G.platformCells * G.cell / 2 - TOWER_GAP - HALF_WIDTH, y: G.platformY - 76 };
/** Texture pixels per unit of the drawing, so it is not shrunk too far on screen. */
const RESOLUTION = 0.5;
// Wand sphere centre (202,100) relative to the 320x360 texture centre.
const WAND_TIP = { x: 42, y: -80 };
const TEXTURE_KEY = 'cloud-mage';
const FLASH_MS = 350;
/** The bolt reaches the piece in TREE_MAGIC.boltTime, then lingers and fades. */
const BOLT_MS = T.boltTime * 1000 + 260;
const BOLT_JITTER_MS = 30;
/** The giant spell's beam: shoots up, holds, then fades away. */
const BEAM_MS = 800;
const BEAM_RISE_MS = 90;
const BEAM_FADE_MS = 350;
/** World y above the top of the screen, where the beam ends. */
const SKY_Y = G.platformY - G.platformScreenY / BOARD_SCALE - 40;
const TOWER_FOLLOW_START = 5;
const TOWER_FOLLOW_DISTANCE = 0.65;
/** Hover bob: about 1cm (37.5px) from top to bottom on a 720px screen. */
const BOB_AMPLITUDE = 37.5 / 2 / BOARD_SCALE;

/** Cloud mage drawn procedurally from the SRS/wizz.js template. */
export class WizardRenderer {
  private root: Phaser.GameObjects.Image;
  private magic: Phaser.GameObjects.Graphics;
  private flashLeft = 0;
  private boltLeft = 0;
  private boltTarget: Point | null = null;
  private boltPath: Point[] = [];
  private boltForks: Point[][] = [];
  private boltFlicker = 1;
  private boltJitter = 0;
  private beamLeft = 0;
  private towerY = HOME.y;
  private baseY = HOME.y;

  /** `shakes`: the bolt's impact shakes the camera; only for the local player's mage, so others' casts do not. */
  constructor(private scene: Phaser.Scene, board: Phaser.GameObjects.Container, private shakes = true) {
    createCloudMageTexture(scene);
    this.root = scene.add.image(HOME.x, HOME.y, TEXTURE_KEY)
      .setOrigin(0.5, 0.5)
      .setScale(SCALE / RESOLUTION);
    this.magic = scene.add.graphics();
    // Behind the house and pieces, with the spells drawn over them.
    board.addAt(this.root, 0);
    board.add(this.magic);
  }

  /** Just under the middle of the cloud. */
  get feet(): Point {
    return { x: this.root.x + 5 * SCALE, y: this.root.y + 170 * SCALE };
  }

  /** Just over the mage's head. */
  get head(): Point {
    return { x: this.root.x, y: this.root.y - 165 * SCALE };
  }

  /** Lights the wand tip in response to a player action. */
  cast() {
    this.flashLeft = FLASH_MS;
  }

  /** Tree magic: a green bolt from the wand tip to the piece in hand. */
  castTreeMagic() {
    this.boltLeft = BOLT_MS;
    this.boltJitter = 0;
  }

  /** Giant spell: a wide white beam straight up. It affects every tower, so every client's camera shakes. */
  castGiantSpell() {
    this.cast();
    this.beamLeft = BEAM_MS;
    this.scene.cameras.main.shake(90, 0.0025);
  }

  /** Follows the tower top while the camera stays fixed. */
  followHeight(height: number) {
    const rise = Math.max(0, height - TOWER_FOLLOW_START) * G.cell * TOWER_FOLLOW_DISTANCE;
    this.towerY = Math.max(120, HOME.y - rise);
  }

  /** `target` is the centre of the piece in hand, if any; the bolt keeps aiming at it. */
  update(time: number, delta: number, target: Point | null = null) {
    const t = time / 1000;
    const targetY = Math.max(120, this.towerY);
    // Ease the resting height separately so the bob is not fed back into it and amplified.
    this.baseY += (targetY - this.baseY) * (1 - Math.exp(-delta / 350));
    this.root.setPosition(
      HOME.x + Math.sin(t * 0.7) * 2,
      this.baseY + Math.sin(t * 1.6) * BOB_AMPLITUDE
    );
    // Leans back while the giant spell's beam is out.
    this.root.setRotation(-0.2 * Math.min(1, this.beamLeft / BEAM_FADE_MS));
    this.flashLeft = Math.max(0, this.flashLeft - delta);
    const cos = Math.cos(this.root.rotation), sin = Math.sin(this.root.rotation);
    const tip: Point = {
      x: this.root.x + (WAND_TIP.x * cos - WAND_TIP.y * sin) * SCALE,
      y: this.root.y + (WAND_TIP.x * sin + WAND_TIP.y * cos) * SCALE
    };
    this.drawFlash(tip, this.flashLeft / FLASH_MS);
    this.updateBolt(tip, target, delta);
    this.updateBeam(tip, delta);
  }

  private updateBeam(tip: Point, delta: number) {
    this.beamLeft = Math.max(0, this.beamLeft - delta);
    if (this.beamLeft <= 0) return;
    const elapsed = BEAM_MS - this.beamLeft;
    const fade = Math.min(1, this.beamLeft / BEAM_FADE_MS);
    const length = Math.max(60, tip.y - SKY_Y) * Math.min(1, elapsed / BEAM_RISE_MS);
    const pulse = 1 + Math.sin(elapsed / 25) * 0.08;
    const g = this.magic;
    for (const [width, color, alpha] of [[38, 0xdfeeff, 0.2], [24, 0xffffff, 0.45], [13, 0xffffff, 1]]) {
      const w = width * pulse * (0.4 + 0.6 * fade);
      g.fillStyle(color, alpha * fade).fillRect(tip.x - w / 2, tip.y - length, w, length);
    }
    g.fillStyle(0xffffff, 0.4 * fade).fillCircle(tip.x, tip.y, 20 * pulse);
    g.fillStyle(0xffffff, fade).fillCircle(tip.x, tip.y, 9);
    sparkle(g, tip.x, tip.y, 6 + 3 * fade, fade);
  }

  private updateBolt(tip: Point, target: Point | null, delta: number) {
    if (target) this.boltTarget = target;
    const wasFlying = BOLT_MS - this.boltLeft < T.boltTime * 1000;
    this.boltLeft = Math.max(0, this.boltLeft - delta);
    if (this.boltLeft <= 0 || !this.boltTarget) return;
    const elapsed = BOLT_MS - this.boltLeft;
    const reach = Math.min(1, elapsed / (T.boltTime * 1000));
    if (wasFlying && reach >= 1 && this.shakes) this.scene.cameras.main.shake(90, 0.0025);
    const fade = Math.min(1, this.boltLeft / 160);
    this.boltJitter -= delta;
    if (this.boltJitter <= 0) {
      this.boltPath = zigzag(tip, this.boltTarget, 18);
      this.boltForks = forks(this.boltPath);
      this.boltFlicker = 0.75 + Math.random() * 0.25;
      this.boltJitter = BOLT_JITTER_MS;
    }
    const path = partial(this.boltPath, reach);
    const g = this.magic, a = fade * this.boltFlicker, end = this.boltTarget;
    const stroke = (pts: Point[], w: number) => {
      g.lineStyle(w * 3.2, 0x2bff5e, 0.22 * a).strokePoints(pts);
      g.lineStyle(w * 1.6, 0x7dff5a, 0.9 * a).strokePoints(pts);
      g.lineStyle(w * 0.6, 0xffffff, a).strokePoints(pts);
    };
    stroke(path, 4);
    if (reach >= 1) for (const fork of this.boltForks) stroke(fork, 2);
    // Wand tip burst.
    g.fillStyle(0x7dff5a, 0.45 * a).fillCircle(tip.x, tip.y, 9 + 4 * fade);
    g.fillStyle(0xffffff, a).fillCircle(tip.x, tip.y, 3.5);
    if (reach < 1) return;
    // Impact: white flash, expanding shockwave and sparks flying out.
    const impact = Math.min(1, (elapsed - T.boltTime * 1000) / (BOLT_MS - T.boltTime * 1000));
    g.fillStyle(0xffffff, 0.9 * (1 - impact)).fillCircle(end.x, end.y, 10 * (1 - impact) + 3);
    g.fillStyle(0x2bff5e, 0.35 * a).fillCircle(end.x, end.y, 16 + 10 * impact);
    g.lineStyle(3 * (1 - impact) + 0.5, 0xb6ff9a, 0.9 * (1 - impact)).strokeCircle(end.x, end.y, 8 + impact * 44);
    g.lineStyle(2, 0xeaffd8, 0.9 * (1 - impact));
    for (let i = 0; i < 10; i++) {
      const ang = i * Math.PI / 5 + 0.3, r0 = 6 + impact * 26, r1 = r0 + 10 * (1 - impact);
      g.lineBetween(end.x + Math.cos(ang) * r0, end.y + Math.sin(ang) * r0, end.x + Math.cos(ang) * r1, end.y + Math.sin(ang) * r1);
    }
    sparkle(g, end.x, end.y, 3 + 4 * (1 - impact), a);
  }

  private drawFlash(tip: Point, flash: number) {
    const g = this.magic.clear();
    if (flash <= 0) return;
    g.fillStyle(0x5ce1ff, 0.35 * flash).fillCircle(tip.x, tip.y, 3 + flash * 2);
    g.fillStyle(0xc4f7ff, 0.5 * flash).fillCircle(tip.x, tip.y, 4 + flash * 3);
    sparkle(g, tip.x, tip.y, 1.5 + flash * 2, flash);
  }
}

/** Jagged lightning path from `a` to `b`, pinned at both ends. */
function zigzag(a: Point, b: Point, spread: number): Point[] {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1, segments = Math.max(4, Math.round(len / 12));
  const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
  const points: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, offset = i === 0 || i === segments ? 0 : (Math.random() - 0.5) * spread;
    points.push({ x: a.x + (b.x - a.x) * t + nx * offset, y: a.y + (b.y - a.y) * t + ny * offset });
  }
  return points;
}

/** Short side branches splitting off the main bolt. */
function forks(path: Point[]): Point[][] {
  const out: Point[][] = [];
  for (let k = 0; k < 3; k++) {
    const i = 1 + Math.floor(Math.random() * Math.max(1, path.length - 2)), from = path[i];
    const ang = Math.random() * Math.PI * 2, len = 10 + Math.random() * 16;
    out.push(zigzag(from, { x: from.x + Math.cos(ang) * len, y: from.y + Math.sin(ang) * len }, 6));
  }
  return out;
}

/** The first `reach` (0 to 1) of a polyline. */
function partial(path: Point[], reach: number): Point[] {
  const n = path.length - 1, shown = reach * n, whole = Math.floor(shown);
  const out = path.slice(0, whole + 1);
  if (whole < n) {
    const a = path[whole], b = path[whole + 1], t = shown - whole;
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return out;
}

function sparkle(g: Phaser.GameObjects.Graphics, x: number, y: number, size: number, alpha: number) {
  g.fillStyle(0xffffff, alpha).fillPoints([
    { x, y: y - size * 2 },
    { x: x + size * 0.6, y: y - size * 0.6 },
    { x: x + size * 2, y },
    { x: x + size * 0.6, y: y + size * 0.6 },
    { x, y: y + size * 2 },
    { x: x - size * 0.6, y: y + size * 0.6 },
    { x: x - size * 2, y },
    { x: x - size * 0.6, y: y - size * 0.6 }
  ], true);
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke = true) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  if (stroke) ctx.stroke();
}

function cloudPath(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(78, 250);
  ctx.bezierCurveTo(38, 255, 32, 305, 76, 315);
  ctx.bezierCurveTo(88, 342, 138, 345, 162, 326);
  ctx.bezierCurveTo(188, 346, 240, 342, 252, 312);
  ctx.bezierCurveTo(298, 305, 298, 248, 256, 240);
  ctx.bezierCurveTo(248, 206, 208, 200, 186, 218);
  ctx.bezierCurveTo(165, 234, 132, 242, 114, 224);
  ctx.bezierCurveTo(96, 216, 78, 228, 78, 250);
  ctx.closePath();
}

function mouthPath(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(127, 134);
  ctx.lineTo(185, 152);
  ctx.bezierCurveTo(176, 184, 130, 176, 127, 134);
  ctx.closePath();
}

/** Port of SRS/wizz.js: draws the 320x360 cloud mage into a canvas texture. */
function createCloudMageTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(TEXTURE_KEY)) return;
  const tex = scene.textures.createCanvas(TEXTURE_KEY, 320 * RESOLUTION, 360 * RESOLUTION)!;
  const ctx = tex.getContext();
  ctx.scale(RESOLUTION, RESOLUTION);
  const OUTLINE = '#1e132b';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Red cape
  ctx.save();
  ctx.fillStyle = '#a81e2c';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(105, 165);
  ctx.bezierCurveTo(60, 145, 45, 180, 18, 178);
  ctx.bezierCurveTo(45, 195, 70, 210, 110, 200);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d42c3b';
  ctx.beginPath();
  ctx.moveTo(102, 168);
  ctx.quadraticCurveTo(60, 155, 32, 177);
  ctx.quadraticCurveTo(65, 175, 102, 185);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Floating gem
  ctx.save();
  ctx.translate(275, 22);
  ctx.rotate(0.25);
  ctx.fillStyle = '#7e86c9';
  ctx.strokeStyle = '#3d4073';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(13, -5);
  ctx.lineTo(10, 11);
  ctx.lineTo(-7, 13);
  ctx.lineTo(-13, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#a9b2eb';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(7, -3);
  ctx.lineTo(-2, 4);
  ctx.lineTo(-8, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Striped robe
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(104, 155);
  ctx.quadraticCurveTo(95, 230, 110, 265);
  ctx.lineTo(222, 265);
  ctx.quadraticCurveTo(222, 200, 198, 155);
  ctx.closePath();
  ctx.fillStyle = '#2d47b8';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#5874e6';
  ctx.lineWidth = 5;
  for (let x = 100; x <= 230; x += 11) {
    ctx.beginPath();
    ctx.moveTo(x, 150);
    ctx.lineTo(x + 12, 270);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();

  // Raised left arm
  ctx.save();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.fillStyle = '#9cd9f7';
  ctx.beginPath();
  ctx.ellipse(90, 162, 16, 12, 0.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  circle(ctx, 76, 146, 14, '#d4846a');
  ctx.restore();

  // Hood and face
  ctx.save();
  ctx.fillStyle = '#2173c9';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(96, 130);
  ctx.bezierCurveTo(92, 85, 135, 78, 175, 102);
  ctx.bezierCurveTo(205, 120, 212, 155, 196, 182);
  ctx.lineTo(108, 170);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#5bb8f5';
  ctx.beginPath();
  ctx.moveTo(104, 122);
  ctx.bezierCurveTo(106, 94, 135, 88, 160, 102);
  ctx.quadraticCurveTo(128, 102, 114, 128);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c9785f';
  ctx.beginPath();
  ctx.moveTo(106, 148);
  ctx.quadraticCurveTo(104, 112, 128, 104);
  ctx.lineTo(166, 118);
  ctx.quadraticCurveTo(176, 102, 190, 108);
  ctx.bezierCurveTo(206, 122, 208, 160, 184, 178);
  ctx.bezierCurveTo(155, 198, 110, 178, 106, 148);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes
  ctx.lineWidth = 3.5;
  circle(ctx, 136, 122, 6, '#ffffff');
  circle(ctx, 185, 134, 5.5, '#ffffff');

  // Big grin
  ctx.save();
  mouthPath(ctx);
  ctx.fillStyle = '#3b1526';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#e02f5e';
  ctx.beginPath();
  ctx.ellipse(150, 168, 22, 14, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#63132b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  mouthPath(ctx);
  ctx.stroke();
  ctx.restore();

  // Antenna with red bobble
  ctx.save();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(166, 118);
  ctx.quadraticCurveTo(172, 92, 168, 74);
  ctx.stroke();
  ctx.lineWidth = 5;
  circle(ctx, 169, 55, 19, '#d91e41');
  circle(ctx, 164, 49, 8, '#ff4d6d', false);
  ctx.restore();

  // Red collar and gold medal
  ctx.save();
  ctx.fillStyle = '#c92030';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(100, 158);
  ctx.quadraticCurveTo(148, 212, 206, 180);
  ctx.lineTo(202, 202);
  ctx.quadraticCurveTo(148, 232, 98, 178);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    circle(ctx, 110 + t * 88, 176 + Math.sin(t * Math.PI) * 20, 2.5, '#ffcf33', false);
  }
  circle(ctx, 158, 205, 17, '#ffdf6e');
  ctx.strokeStyle = '#e09b24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(144, 200);
  ctx.quadraticCurveTo(156, 216, 172, 202);
  ctx.stroke();
  ctx.restore();

  // Staff and right hand
  ctx.save();
  ctx.fillStyle = '#9cd9f7';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(212, 182, 12, 10, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(204, 114);
  ctx.lineTo(234, 232);
  ctx.stroke();
  ctx.strokeStyle = '#8c4b23';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(204, 114);
  ctx.lineTo(234, 232);
  ctx.stroke();
  ctx.strokeStyle = OUTLINE;
  circle(ctx, 202, 100, 12, '#5ce1ff');
  circle(ctx, 199, 96, 5, '#c4f7ff', false);
  circle(ctx, 220, 178, 12, '#d4846a');
  ctx.restore();

  // Cloud with shaded underside
  ctx.save();
  cloudPath(ctx);
  ctx.fillStyle = '#f2f3fa';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#9ea4c4';
  ctx.beginPath();
  ctx.moveTo(30, 292);
  ctx.quadraticCurveTo(90, 316, 156, 302);
  ctx.quadraticCurveTo(215, 318, 295, 285);
  ctx.lineTo(300, 360);
  ctx.lineTo(30, 360);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  cloudPath(ctx);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();

  tex.refresh();
}
