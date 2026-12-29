import type Phaser from 'phaser';
import { GAME as G } from '../config';

type Graphics = Phaser.GameObjects.Graphics;
type Point = { x: number; y: number };

const PAL = {
  skyTop: 0x5a84da, skyBottom: 0xb7cff5,
  bank: 0xd3dbf6, bankShade: 0xb2bfec,
  cloud: 0xffffff, cloudShade: 0xd5e1fb, cloudLine: 0x91a8de,
  rock: 0x8079c2, rockShade: 0x635da6, rockLine: 0x48428a,
  leaf: 0x8ed65c, leafLight: 0xc6ef7c, leafDark: 0x5aa84a,
  seaTop: 0x7393e3, seaMid: 0x4d5fc8, seaDeep: 0x3b1d86,
  front: 0x5266cf, foam: 0xeef4ff
};

const WATER_Y = G.islandY + 40;
const SEA_DEPTH = 900;
const MARGIN = 160;
const LEFT = -MARGIN, RIGHT = G.width + MARGIN;

// [x, y, width, scrollFactor, speed px/s]
const CLOUDS: [number, number, number, number, number][] = [
  [130, 80, 190, 0.3, 7], [560, 30, 230, 0.3, 5], [420, 250, 150, 0.45, 10],
  [720, 340, 130, 0.55, 12], [70, 400, 150, 0.55, 9], [320, -140, 210, 0.3, 6],
  [660, -250, 170, 0.4, 8], [140, -380, 190, 0.45, 9]
];
// Relative puff layout: [dx, dy, r] as fractions of the cloud width.
const PUFFS: [number, number, number][] = [
  [-0.34, 0.06, 0.18], [-0.14, -0.1, 0.25], [0.12, -0.06, 0.23], [0.34, 0.07, 0.17], [0, 0.1, 0.2]
];
const LEFT_ISLAND: Point[] = [
  { x: -60, y: WATER_Y }, { x: -60, y: WATER_Y - 78 }, { x: 20, y: WATER_Y - 100 }, { x: 75, y: WATER_Y - 122 },
  { x: 135, y: WATER_Y - 95 }, { x: 190, y: WATER_Y - 50 }, { x: 240, y: WATER_Y }
];
const RIGHT_ISLAND: Point[] = [
  { x: 565, y: WATER_Y }, { x: 610, y: WATER_Y - 150 }, { x: 670, y: WATER_Y - 226 }, { x: 740, y: WATER_Y - 262 },
  { x: 800, y: WATER_Y - 256 }, { x: 860, y: WATER_Y - 238 }, { x: 860, y: WATER_Y }
];
// [x, y, size] — the bush base sits slightly below the rock top so swaying never shows a gap.
const BUSHES: [number, number, number][] = [
  [18, WATER_Y - 92, 34], [75, WATER_Y - 112, 42], [135, WATER_Y - 86, 30], [190, WATER_Y - 42, 22],
  [612, WATER_Y - 140, 28], [670, WATER_Y - 216, 38], [740, WATER_Y - 252, 46], [810, WATER_Y - 246, 42]
];

interface Cloud { g: Graphics; x: number; width: number; speed: number }

/** Cartoon sky, drifting clouds, islands and an animated sea; the front waves overlap the platform base. */
export class BackgroundRenderer {
  private clouds: Cloud[] = [];
  private bushes: Graphics[] = [];
  private sea: Graphics;
  private front: Graphics;

  constructor(scene: Phaser.Scene) {
    const sky = scene.add.graphics().setScrollFactor(0);
    sky.fillGradientStyle(PAL.skyTop, PAL.skyTop, PAL.skyBottom, PAL.skyBottom).fillRect(0, 0, G.width, G.height);

    for (const [x, y, width, scroll, speed] of CLOUDS) {
      const g = scene.add.graphics().setScrollFactor(0, scroll).setPosition(x, y);
      drawCloud(g, width);
      this.clouds.push({ g, x, width, speed });
    }

    drawCloudBank(scene.add.graphics());
    const rocks = scene.add.graphics();
    drawIsland(rocks, LEFT_ISLAND);
    drawIsland(rocks, RIGHT_ISLAND);
    for (const [x, y, size] of BUSHES) {
      const g = scene.add.graphics().setPosition(x, y);
      drawBush(g, size);
      this.bushes.push(g);
    }

    this.sea = scene.add.graphics();
    this.front = scene.add.graphics().setDepth(1);
  }

  update(time: number) {
    const t = time / 1000;
    for (const c of this.clouds) {
      const span = G.width + c.width;
      c.g.x = (((c.x + t * c.speed) % span) + span) % span - c.width / 2;
    }
    this.bushes.forEach((g, i) => g.setRotation(Math.sin(t * 1.3 + i * 1.9) * 0.05));
    this.drawSea(t);
    this.drawFront(t);
  }

  private drawSea(t: number) {
    const g = this.sea.clear(), w = RIGHT - LEFT;
    g.fillGradientStyle(PAL.seaTop, PAL.seaTop, PAL.seaMid, PAL.seaMid).fillRect(LEFT, WATER_Y, w, 140);
    g.fillGradientStyle(PAL.seaMid, PAL.seaMid, PAL.seaDeep, PAL.seaDeep).fillRect(LEFT, WATER_Y + 140, w, 260);
    g.fillStyle(PAL.seaDeep).fillRect(LEFT, WATER_Y + 400, w, SEA_DEPTH);

    const crest = wave(x => WATER_Y + Math.sin(x * 0.03 + t * 1.6) * 3 + Math.sin(x * 0.011 - t * 0.9) * 2);
    g.fillStyle(PAL.seaTop).fillPoints([...crest, { x: RIGHT, y: WATER_Y + 12 }, { x: LEFT, y: WATER_Y + 12 }], true);
    g.lineStyle(3, PAL.foam, 0.9).strokePoints(crest);

    // Little wave caps drifting along the surface.
    for (let i = 0; i < 16; i++) {
      const x = ((i * 97 + t * 14) % (G.width + 40)) - 20, y = WATER_Y + 16 + ((i * 37) % 70);
      const a = 0.25 + 0.6 * Math.max(0, Math.sin(t * 1.5 + i * 1.7));
      g.lineStyle(2, PAL.foam, a).strokePoints([{ x: x - 6, y: y + 2 }, { x, y: y - 2 }, { x: x + 6, y: y + 2 }]);
    }
    // Sparkles that blink in and out.
    for (let i = 0; i < 12; i++) {
      const a = Math.pow(Math.max(0, Math.sin(t * 2.3 + i * 2.1)), 3);
      if (a < 0.02) continue;
      const x = (i * 151 + 40) % G.width, y = WATER_Y + 10 + ((i * 53) % 60), s = 2 + (i % 3);
      g.fillStyle(0xffffff, a).fillPoints([{ x, y: y - s * 2 }, { x: x + s, y }, { x, y: y + s * 2 }, { x: x - s, y }], true);
    }
  }

  private drawFront(t: number) {
    const g = this.front.clear(), top = WATER_Y + 26;
    const crest = wave(x => top + Math.sin(x * 0.025 - t * 2.1) * 4 + Math.sin(x * 0.07 + t * 1.3) * 1.5);
    g.fillStyle(PAL.front, 0.85).fillPoints([...crest, { x: RIGHT, y: top + 30 }, { x: LEFT, y: top + 30 }], true);
    g.fillGradientStyle(PAL.front, PAL.front, PAL.seaDeep, PAL.seaDeep, 0.85, 0.85, 1, 1).fillRect(LEFT, top + 30, RIGHT - LEFT, 90);
    g.fillStyle(PAL.seaDeep).fillRect(LEFT, top + 120, RIGHT - LEFT, SEA_DEPTH);
    g.lineStyle(3, PAL.foam, 0.95).strokePoints(crest);
  }
}

function wave(y: (x: number) => number): Point[] {
  const points: Point[] = [];
  for (let x = LEFT; x <= RIGHT; x += 16) points.push({ x, y: y(x) });
  return points;
}

function drawCloud(g: Graphics, w: number) {
  g.fillStyle(PAL.cloudLine);
  for (const [dx, dy, r] of PUFFS) g.fillCircle(dx * w, dy * w, r * w + 3);
  g.fillStyle(PAL.cloudShade);
  for (const [dx, dy, r] of PUFFS) g.fillCircle(dx * w, dy * w, r * w);
  g.fillStyle(PAL.cloud);
  for (const [dx, dy, r] of PUFFS) g.fillCircle(dx * w - r * w * 0.08, dy * w - r * w * 0.2, r * w * 0.82);
}

function drawCloudBank(g: Graphics) {
  for (const [color, lift] of [[PAL.bankShade, 0], [PAL.bank, 14]] as const) {
    g.fillStyle(color);
    for (let i = 0, x = LEFT; x < RIGHT; i++, x += 70) g.fillCircle(x, WATER_Y - 40 - lift - (i * 29 % 50), 55 + (i * 17 % 35) - lift / 2);
    g.fillRect(LEFT, WATER_Y - 50, RIGHT - LEFT, 60);
  }
}

function drawIsland(g: Graphics, points: Point[]) {
  g.fillStyle(PAL.rock).fillPoints(points, true);
  const base = points[0].y, minX = Math.min(...points.map(p => p.x)), maxX = Math.max(...points.map(p => p.x));
  g.fillStyle(PAL.rockShade, 0.7).fillEllipse((minX + maxX) / 2, base, (maxX - minX) * 0.8, 60);
  g.lineStyle(4, PAL.rockLine).strokePoints(points, true);
}

function drawBush(g: Graphics, s: number) {
  const blobs: [number, number, number][] = [[-0.55, -0.35, 0.5], [0.5, -0.35, 0.5], [0, -0.75, 0.6], [-0.2, -0.2, 0.5], [0.25, -0.25, 0.5]];
  g.fillStyle(PAL.leafDark);
  for (const [x, y, r] of blobs) g.fillCircle(x * s, y * s + 3, r * s + 3);
  g.fillStyle(PAL.leaf);
  for (const [x, y, r] of blobs) g.fillCircle(x * s, y * s, r * s);
  g.fillStyle(PAL.leafLight);
  for (const [x, y, r] of blobs) g.fillCircle(x * s - r * s * 0.25, y * s - r * s * 0.3, r * s * 0.45);
}
