import type Phaser from 'phaser';
import { DUST as D, GAME as G } from '../config';
import type { Impact } from '../types';

interface Puff { x: number; y: number; vx: number; vy: number; radius: number; age: number; life: number; }

/** Dust spreading sideways from where a piece lands. Drawing only: it never touches physics. */
export class DustRenderer {
  private g: Phaser.GameObjects.Graphics;
  private puffs: Puff[] = [];
  private seen: number;

  constructor(scene: Phaser.Scene, board: Phaser.GameObjects.Container, first: Impact | null) {
    this.g = scene.add.graphics();
    board.add(this.g);
    this.seen = first?.id ?? 0;
  }

  /** `delta` is in milliseconds. */
  update(impact: Impact | null, delta: number) {
    this.g.clear();
    const dt = delta / 1000;
    this.puffs = this.puffs.filter(p => (p.age += dt) < p.life);
    for (const p of this.puffs) {
      const t = p.age / p.life;
      p.x += p.vx * (1 - t) * dt;
      p.y += p.vy * (1 - t) * dt;
      this.g.fillStyle(0xe8dcc0, 0.8 * (1 - t)).fillCircle(p.x, p.y, p.radius * (1 + t));
    }
    if (!impact || impact.id === this.seen) {return;}
    this.seen = impact.id;
    if (impact.speed >= D.minSpeed) {this.burst(impact);}
  }

  private burst({ x, y, width, speed }: Impact) {
    const strength = Math.min(1, speed / G.hardDropSpeed);
    const life = D.minLife + (D.maxLife - D.minLife) * strength;
    const count = 2 * Math.round(3 + 6 * strength);
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1;
      this.puffs.push({
        x: x + side * width / 2 * (0.6 + 0.4 * Math.random()), y: y - 2 * Math.random(),
        vx: side * (30 + 90 * Math.random()) * (0.4 + strength), vy: -(4 + 24 * Math.random()) * strength,
        radius: (1 + 2 * Math.random()) * (0.6 + strength), age: 0, life: life * (0.7 + 0.3 * Math.random()),
      });
    }
  }
}
