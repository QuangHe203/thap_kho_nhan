import type Phaser from 'phaser';
import { GAME as G } from '../config';
import type { Active } from '../types';

type Graphics = Phaser.GameObjects.Graphics;
type Point = { x: number; y: number };

const PAL = {
  line: 0x2a1f3d,
  robe: 0x3d5bd9, robeLight: 0x6f8cf0, robeDark: 0x2a3fa8,
  trim: 0xffd23f, cape: 0xe0414f, capeDark: 0xa82638,
  skin: 0xffd1a8, cheek: 0xff9aa8, beard: 0xffffff, beardShade: 0xd9e1f5,
  wand: 0x6b3a1f, star: 0xfff27a,
  cloud: 0xffffff, cloudShade: 0xd5e1fb, cloudLine: 0x91a8de,
  glow: 0xfff6c0
};

/** Screen position of the cloud centre; the wizard is fixed to the screen like a HUD sidekick. */
const HOME = { x: 110, y: 300 };
const SCALE = 1.35;
const SHOULDER = { x: 10, y: -48 };
const WAND_TIP = 56;

/** A little wizard on a cloud floating beside the tower, waving a wand at the falling piece. */
export class WizardRenderer {
  private root: Phaser.GameObjects.Container;
  private cape: Graphics;
  private arm: Graphics;
  private magic: Graphics;
  private angle = -0.8;

  constructor(scene: Phaser.Scene) {
    this.cape = scene.add.graphics();
    const body = scene.add.graphics();
    drawBody(body);
    this.arm = scene.add.graphics().setPosition(SHOULDER.x, SHOULDER.y);
    drawArm(this.arm);
    this.root = scene.add.container(HOME.x, HOME.y, [this.cape, body, this.arm]).setScrollFactor(0).setScale(SCALE);
    this.magic = scene.add.graphics().setScrollFactor(0).setDepth(2);
  }

  update(time: number, active: Readonly<Active> | null, camera: Phaser.Cameras.Scene2D.Camera, delta: number) {
    const t = time / 1000;
    this.root.setPosition(HOME.x + Math.sin(t * 0.7) * 4, HOME.y + Math.sin(t * 1.6) * 6);
    drawCape(this.cape.clear(), t);

    const shoulder = { x: this.root.x + SHOULDER.x * SCALE, y: this.root.y + SHOULDER.y * SCALE };
    const target = active ? pieceCentre(active, camera) : null;
    const aim = target ? Math.atan2(target.y - shoulder.y, target.x - shoulder.x) : -0.7 + Math.sin(t * 1.4) * 0.25;
    const goal = clampAngle(aim) + Math.sin(t * (target ? 7 : 3)) * (target ? 0.22 : 0.12);
    this.angle += (goal - this.angle) * (1 - Math.exp(-delta / 90));
    this.arm.setRotation(this.angle);

    const tip = { x: shoulder.x + Math.cos(this.angle) * WAND_TIP * SCALE, y: shoulder.y + Math.sin(this.angle) * WAND_TIP * SCALE };
    this.drawFlash(t, tip, target !== null);
  }

  /** Wand tip glows softly and flashes in time with each flick while casting. */
  private drawFlash(t: number, tip: Point, casting: boolean) {
    const g = this.magic.clear();
    const glow = 0.5 + 0.5 * Math.sin(t * 4);
    g.fillStyle(PAL.star, 0.2 + glow * 0.15).fillCircle(tip.x, tip.y, 8 + glow * 3);
    if (!casting) return;

    const flash = Math.pow(Math.max(0, Math.sin(t * 7)), 6);
    if (flash < 0.02) return;
    g.fillStyle(PAL.glow, 0.5 * flash).fillCircle(tip.x, tip.y, 14 + flash * 10);
    sparkle(g, tip.x, tip.y, 4 + flash * 6, 0xffffff, flash);
  }
}

function pieceCentre({ cells, x, y }: Readonly<Active>, camera: Phaser.Cameras.Scene2D.Camera): Point {
  const s = G.cell;
  const cx = cells.reduce((sum, c) => sum + c[0], 0) / cells.length, cy = cells.reduce((sum, c) => sum + c[1], 0) / cells.length;
  return { x: x + (cx + 0.5) * s - camera.scrollX, y: y + (cy + 0.5) * s - camera.scrollY };
}

/** Keep the arm pointing up/right, toward the tower, so it never swings through the body. */
function clampAngle(a: number) {
  return Math.max(-2.3, Math.min(0.6, a));
}

function sparkle(g: Graphics, x: number, y: number, s: number, color: number, alpha: number) {
  g.fillStyle(color, alpha).fillPoints([
    { x, y: y - s * 2 }, { x: x + s * 0.6, y: y - s * 0.6 }, { x: x + s * 2, y }, { x: x + s * 0.6, y: y + s * 0.6 },
    { x, y: y + s * 2 }, { x: x - s * 0.6, y: y + s * 0.6 }, { x: x - s * 2, y }, { x: x - s * 0.6, y: y - s * 0.6 }
  ], true);
}

function drawCape(g: Graphics, t: number) {
  const flap = (k: number) => Math.sin(t * 5 + k) * 4;
  const pts = [
    { x: -12, y: -56 }, { x: 4, y: -54 },
    { x: -10, y: -20 }, { x: -30 + flap(0), y: -18 + flap(1) * 0.5 },
    { x: -46 + flap(1), y: -28 + flap(2) }, { x: -40 + flap(2), y: -40 + flap(3) * 0.5 }
  ];
  g.fillStyle(PAL.line).fillPoints(pts.map(p => ({ x: p.x + (p.x < -5 ? -2 : 1), y: p.y + 2 })), true);
  g.fillStyle(PAL.cape).fillPoints(pts, true);
  g.fillStyle(PAL.capeDark).fillPoints([pts[0], { x: -6, y: -44 }, pts[5]], true);
}

function drawBody(g: Graphics) {
  // Robe.
  const robe = [{ x: -16, y: -56 }, { x: 16, y: -56 }, { x: 25, y: -6 }, { x: -25, y: -6 }];
  g.fillStyle(PAL.line).fillPoints(robe.map(p => ({ x: p.x * 1.15, y: p.y - 2 })), true);
  g.fillStyle(PAL.robe).fillPoints(robe, true);
  g.fillStyle(PAL.robeDark).fillPoints([{ x: 6, y: -56 }, { x: 16, y: -56 }, { x: 25, y: -6 }, { x: 10, y: -6 }], true);
  g.fillStyle(PAL.robeLight).fillRect(-12, -52, 4, 30);
  g.fillStyle(PAL.line).fillRect(-21, -33, 42, 9);
  g.fillStyle(PAL.trim).fillRect(-20, -31, 40, 5);
  g.fillStyle(PAL.trim).fillCircle(-6, -42, 2.5).fillCircle(8, -18, 2.5);
  // Off hand resting on the hip.
  g.fillStyle(PAL.line).fillCircle(-19, -30, 6.5);
  g.fillStyle(PAL.skin).fillCircle(-19, -30, 4.5);

  drawCloud(g);

  // Head with a fluffy beard.
  g.fillStyle(PAL.line).fillCircle(2, -68, 17);
  g.fillStyle(PAL.skin).fillCircle(2, -68, 15);
  g.fillStyle(PAL.line).fillPoints([{ x: -13, y: -64 }, { x: 19, y: -64 }, { x: 4, y: -34 }], true);
  g.fillStyle(PAL.beard).fillPoints([{ x: -10, y: -63 }, { x: 16, y: -63 }, { x: 4, y: -38 }], true);
  g.fillStyle(PAL.beard).fillCircle(-5, -60, 6).fillCircle(4, -57, 7).fillCircle(12, -60, 6);
  g.fillStyle(PAL.beardShade).fillCircle(4, -48, 3);
  // Moustache, nose, eyes and rosy cheeks — looking toward the tower.
  g.fillStyle(PAL.beard).fillEllipse(4, -62, 12, 5).fillEllipse(13, -62, 12, 5);
  g.fillStyle(PAL.cheek).fillCircle(12, -65, 4.5);
  g.fillStyle(PAL.cheek, 0.7).fillCircle(-6, -66, 3.5);
  g.fillStyle(PAL.line).fillEllipse(3, -72, 5, 8).fillEllipse(12, -72, 5, 8);
  g.fillStyle(0xffffff).fillCircle(4, -74, 1.4).fillCircle(13, -74, 1.4);

  // Pointy hat with a curled tip and a star.
  const hat = [{ x: -16, y: -78 }, { x: 18, y: -78 }, { x: 8, y: -100 }, { x: -6, y: -114 }, { x: -20, y: -116 }, { x: -10, y: -104 }];
  g.fillStyle(PAL.line).fillPoints(hat.map(p => ({ x: p.x * 1.1, y: p.y - 2 })), true);
  g.fillStyle(PAL.robe).fillPoints(hat, true);
  g.fillStyle(PAL.robeDark).fillPoints([{ x: 4, y: -78 }, { x: 18, y: -78 }, { x: 8, y: -100 }], true);
  g.fillStyle(PAL.trim).fillCircle(-20, -116, 4);
  g.fillStyle(PAL.line).fillRoundedRect(-24, -84, 50, 11, 5);
  g.fillStyle(PAL.robeLight).fillRoundedRect(-22, -82, 46, 7, 4);
  g.fillStyle(PAL.trim).fillRect(-13, -90, 28, 5);
  sparkle(g, 2, -96, 3, PAL.trim, 1);
}

function drawCloud(g: Graphics) {
  const puffs: [number, number, number][] = [[-40, -2, 18], [-18, -8, 24], [10, -9, 25], [38, -3, 19], [0, 4, 24], [-28, 6, 16], [26, 6, 16]];
  g.fillStyle(PAL.cloudLine);
  for (const [x, y, r] of puffs) g.fillCircle(x, y, r + 3);
  g.fillStyle(PAL.cloudShade);
  for (const [x, y, r] of puffs) g.fillCircle(x, y, r);
  g.fillStyle(PAL.cloud);
  for (const [x, y, r] of puffs) g.fillCircle(x - r * 0.08, y - r * 0.22, r * 0.8);
}

/** Drawn along +x from the shoulder so the whole arm can rotate toward its target. */
function drawArm(g: Graphics) {
  g.lineStyle(5, PAL.line).lineBetween(18, 0, WAND_TIP - 4, 0);
  g.lineStyle(3, PAL.wand).lineBetween(18, 0, WAND_TIP - 4, 0);
  g.fillStyle(PAL.line).fillRoundedRect(-5, -8, 26, 16, 7);
  g.fillStyle(PAL.robe).fillRoundedRect(-3, -6, 22, 12, 6);
  g.fillStyle(PAL.trim).fillRect(14, -6, 4, 12);
  g.fillStyle(PAL.line).fillCircle(22, 0, 6.5);
  g.fillStyle(PAL.skin).fillCircle(22, 0, 4.5);
  g.fillStyle(PAL.line).fillCircle(WAND_TIP, 0, 7);
  sparkle(g, WAND_TIP, 0, 3.5, PAL.star, 1);
}
