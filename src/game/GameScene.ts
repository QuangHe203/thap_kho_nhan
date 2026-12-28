import Phaser from 'phaser';
import { GAME as G, PHYSICS as P } from './config';
import { COLORS, SHAPES, type Kind } from './types';
import { Simulation } from './simulation';
import { InputController } from './InputController';
import { UI } from '../ui/ui';

/** Drives the fixed-step loop, camera and drawing. */
export class GameScene extends Phaser.Scene {
  private sim: Simulation | null = null;
  private controls!: InputController;
  private ui!: UI;
  private g!: Phaser.GameObjects.Graphics;
  private preview!: Phaser.GameObjects.Graphics;
  private acc = 0;
  constructor() { super('game'); }

  create() {
    const sky = this.add.graphics().setScrollFactor(0);
    sky.fillGradientStyle(0x2b1784, 0x2b1784, 0x1d5fa8, 0x1d5fa8).fillRect(0, 0, G.width, G.height);
    sky.fillStyle(0xffffff, 0.5);
    for (let i = 0; i < 70; i++) sky.fillCircle((i * 137) % G.width, (i * 89) % 500, 1 + (i % 3) / 2);
    const hills = this.add.graphics().setScrollFactor(0, 0.4);
    hills.fillStyle(0x153a78).fillCircle(60, 720, 170).fillCircle(730, 730, 200).fillCircle(400, 850, 170);
    this.g = this.add.graphics();
    this.preview = this.add.graphics().setScrollFactor(0);
    this.ui = new UI(() => this.restart(), () => this.sim?.togglePause(), () => this.menu());
    this.controls = new InputController(() => this.sim?.togglePause(), () => { if (this.sim) this.restart(); });
    this.menu();
  }

  private restart() { this.sim = new Simulation(); this.reset(); }
  private menu() { this.sim = null; this.reset(); }
  private reset() { this.acc = 0; this.controls.clear(); this.cameras.main.scrollY = 0; }

  update(_: number, delta: number) {
    const sim = this.sim;
    if (sim) {
      this.acc += Math.min(delta, 100);
      while (this.acc >= P.step) {
        for (const c of this.controls.poll(P.step / 1000)) sim.dispatch(c);
        sim.step();
        this.acc -= P.step;
      }
      if (sim.active) {
        const cam = this.cameras.main;
        const target = Math.min(0, sim.active.y - 160);
        cam.scrollY += (target - cam.scrollY) * (1 - Math.exp(-delta / 350));
      }
    }
    this.draw();
    this.ui.render(sim?.snapshot() ?? null);
  }

  private draw() {
    const g = this.g.clear(), s = G.cell, half = G.platformCells * s / 2;
    const left = G.width / 2 - half, y = G.platformY;
    g.fillStyle(0x6b4a3a).fillRoundedRect(left + 24, y + 30, half * 2 - 48, 500, 12);
    g.fillStyle(0x8a5a3c).fillRect(left, y, half * 2, 40);
    g.fillStyle(0x62d957).fillRect(left, y, half * 2, 10);
    const targetY = y - G.targetHeight * s;
    g.fillStyle(0x6dffc8, 0.9);
    for (let x = 150; x < 660; x += 26) g.fillRect(x, targetY - 3, 12, 6);
    this.preview.clear();
    const sim = this.sim;
    if (!sim) return;
    for (const p of sim.pieces) {
      for (const part of p.body.parts.slice(1)) {
        const pts = part.vertices as Phaser.Types.Math.Vector2Like[] as Phaser.Math.Vector2[];
        g.fillStyle(0x000000, 0.22).fillPoints(pts.map(v => new Phaser.Math.Vector2(v.x + 4, v.y + 5)), true);
        g.fillStyle(COLORS[p.kind]).fillPoints(pts, true);
        g.lineStyle(2, p.landed ? 0x251650 : 0xfff3a0).strokePoints(pts, true);
      }
    }
    const a = sim.active;
    if (a) {
      const xs = a.cells.map(c => c[0]);
      // Guide column showing where the piece will fall.
      g.fillStyle(0xffffff, 0.08).fillRect(a.x + Math.min(...xs) * s, a.y, (Math.max(...xs) - Math.min(...xs) + 1) * s, y - a.y);
      for (const [cx, cy] of a.cells) this.block(g, a.kind, a.x + cx * s, a.y + cy * s, s);
    }
    const next: Kind = sim.snapshot().next;
    this.preview.fillStyle(0xffffff, 0.92).fillRoundedRect(690, 56, 96, 72, 10);
    for (const [cx, cy] of SHAPES[next]) this.block(this.preview, next, 738 + cx * 20, 98 + cy * 20, 20);
  }

  private block(g: Phaser.GameObjects.Graphics, kind: Kind, x: number, y: number, s: number) {
    g.fillStyle(COLORS[kind]).fillRect(x, y, s, s);
    g.fillStyle(0xffffff, 0.3).fillRect(x + 3, y + 3, s - 6, s / 5);
    g.lineStyle(2, 0xffffff).strokeRect(x, y, s, s);
  }
}
