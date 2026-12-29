import Phaser from 'phaser';
import { PHYSICS as P } from './config';
import type { EventBus, GameEvents } from './events';
import type { GameSession } from './GameSession';
import { BackgroundRenderer } from './render/background';
import { followPiece } from './render/camera';
import { PreviewRenderer } from './render/previewRenderer';
import { WizardRenderer } from './render/wizard';
import { WorldRenderer } from './render/worldRenderer';
import type { Command, Snapshot } from './types';

export interface CommandSource { poll(dt: number): Command[]; clear(): void; }
export interface Hud { renderHud(snapshot: Snapshot | null): void; }

/** Drives the fixed-step loop and coordinates the camera and renderers. */
export class GameScene extends Phaser.Scene {
  private background!: BackgroundRenderer;
  private wizard!: WizardRenderer;
  private worldRenderer!: WorldRenderer;
  private previewRenderer!: PreviewRenderer;
  private acc = 0;

  // Field names must not clash with Phaser.Scene's own `input` and `events`.
  constructor(private session: GameSession, private commands: CommandSource, private hud: Hud, private bus: EventBus<GameEvents>) {
    super('game');
  }

  create() {
    this.background = new BackgroundRenderer(this);
    this.wizard = new WizardRenderer(this);
    this.worldRenderer = new WorldRenderer(this);
    this.previewRenderer = new PreviewRenderer(this);
    this.bus.on('sessionReset', () => this.resetView());
    this.session.menu();
  }

  update(time: number, delta: number) {
    const world = this.session.world;
    if (world) {
      this.acc += Math.min(delta, 100);
      while (this.acc >= P.step) {
        this.session.step(this.commands.poll(P.step / 1000));
        this.acc -= P.step;
      }
      if (world.active) followPiece(this.cameras.main, world.active.y, delta);
    }
    this.background.update(time);
    this.wizard.update(time, world?.active ?? null, this.cameras.main, delta);
    this.worldRenderer.draw(world);
    this.previewRenderer.draw(world?.next ?? null, world?.nextHasVines ?? false);
    this.hud.renderHud(this.session.snapshot());
  }

  private resetView() {
    this.acc = 0;
    this.commands.clear();
    this.cameras.main.scrollY = 0;
  }
}
