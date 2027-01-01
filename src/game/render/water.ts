import type Phaser from 'phaser';

/** Sizes are in pixels at this viewport height and scale with the real one. */
const REFERENCE_HEIGHT = 1080;
/** The water surface rests at 87.5% of the viewport height (bottom 12.5%). */
export const SURFACE = 0.875;
/** Draw order: above the sky, scenery and game objects. */
export const WATER_DEPTH = 100;

/** Water body: indigo at the rest surface to purple at the bottom edge, anchored in world space. */
const BODY = { top: '#2e178a', bottom: '#5e1181' };
/** Bright line on the surface, with a thin medium-blue band just under it. */
const HIGHLIGHT = { color: 'rgba(184, 196, 245, 0.9)', thickness: 5.5 };
const RIM = { color: '#4c66c9', thickness: 5 };

/** Two travelling sines plus a slow vertical bob; all move left to right. */
const WAVES = [
  { amplitude: 3.5, wavelength: 600, period: 7 },
  { amplitude: 1.5, wavelength: 430, period: 5.5 }
];
const BOB = { amplitude: 1.5, period: 4.3 };

const TAU = Math.PI * 2;
/** Phase in [0, 2π) so motion stays precise even after long sessions. */
const phase = (seconds: number, period: number) => (seconds / period % 1) * TAU;
const TEXTURE_KEY = 'water-canvas';

interface WaveState { surfaceY: number; scale: number; k1: number; p1: number; k2: number; p2: number; bob: number; }

/** Room above the rest surface for crests and the highlight. */
const headroom = (scale: number) =>
  Math.ceil((WAVES[0].amplitude + WAVES[1].amplitude + BOB.amplitude + HIGHLIGHT.thickness) * scale) + 2;

/**
 * Stylised animated sea anchored to the world bottom (scrollFactor 1, 1).
 * Rendered directly onto a CanvasTexture without GeometryMasks so the shared match camera clips
 * and scrolls it with the scenery while waves keep animating continuously.
 */
export class WaterRenderer {
  private static readonly STEP = 8;
  private view = { width: 0, height: 0 };
  private texture?: Phaser.Textures.CanvasTexture;
  private image?: Phaser.GameObjects.Image;
  private gradient?: CanvasGradient;
  private top = 0;
  private xs: number[] = [];
  private ys: number[] = [];

  constructor(private scene: Phaser.Scene) {}

  update(time: number) {
    const { width, height } = this.scene.scale;
    const resized = width !== this.view.width || height !== this.view.height;
    this.view = { width, height };
    const scale = height / REFERENCE_HEIGHT;
    const seconds = time / 1000;
    const state: WaveState = {
      surfaceY: height * SURFACE,
      scale,
      k1: TAU / (WAVES[0].wavelength * scale), p1: phase(seconds, WAVES[0].period),
      k2: TAU / (WAVES[1].wavelength * scale), p2: phase(seconds, WAVES[1].period),
      bob: BOB.amplitude * scale * Math.sin(phase(seconds, BOB.period))
    };
    if (resized) {this.layout(width, height, state);}
    this.draw(width, height, state);
  }

  private layout(width: number, height: number, s: WaveState) {
    this.top = Math.floor(s.surfaceY - headroom(s.scale));
    const texHeight = height - this.top;
    if (this.scene.textures.exists(TEXTURE_KEY)) {this.scene.textures.remove(TEXTURE_KEY);}
    this.texture = this.scene.textures.createCanvas(TEXTURE_KEY, width, texHeight)!;
    const ctx = this.texture.getContext();
    this.gradient = ctx.createLinearGradient(0, s.surfaceY - this.top, 0, texHeight);
    this.gradient.addColorStop(0, BODY.top);
    this.gradient.addColorStop(1, BODY.bottom);
    this.image?.destroy();
    this.image = this.scene.add.image(0, this.top, TEXTURE_KEY)
      .setOrigin(0, 0)
      .setScrollFactor(1, 1)
      .setDepth(WATER_DEPTH);
    const count = Math.ceil(width / WaterRenderer.STEP) + 1;
    this.xs = Array.from({ length: count }, (_, i) => Math.min(i * WaterRenderer.STEP, width));
    this.ys = new Array<number>(count);
  }

  private draw(width: number, height: number, s: WaveState) {
    const tex = this.texture;
    if (!tex || !this.gradient) {return;}
    const ctx = tex.getContext();
    const texHeight = height - this.top;
    const a1 = WAVES[0].amplitude * s.scale, a2 = WAVES[1].amplitude * s.scale;
    for (let i = 0; i < this.xs.length; i++) {
      const x = this.xs[i];
      this.ys[i] = s.surfaceY - this.top - a1 * Math.sin(x * s.k1 - s.p1) - a2 * Math.sin(x * s.k2 - s.p2) - s.bob;
    }

    ctx.clearRect(0, 0, width, texHeight);
    // Water body clipped directly to the wave contour (no GeometryMask needed).
    ctx.beginPath();
    ctx.moveTo(0, texHeight);
    for (let i = 0; i < this.xs.length; i++) {ctx.lineTo(this.xs[i], this.ys[i]);}
    ctx.lineTo(width, texHeight);
    ctx.closePath();
    ctx.fillStyle = this.gradient;
    ctx.fill();

    // Medium-blue rim band just beneath the surface highlight.
    const rimOffset = (HIGHLIGHT.thickness + RIM.thickness) * s.scale / 2;
    ctx.beginPath();
    ctx.moveTo(this.xs[0], this.ys[0] + rimOffset);
    for (let i = 1; i < this.xs.length; i++) {ctx.lineTo(this.xs[i], this.ys[i] + rimOffset);}
    ctx.strokeStyle = RIM.color;
    ctx.lineWidth = RIM.thickness * s.scale;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Bright crest highlight along the surface.
    ctx.beginPath();
    ctx.moveTo(this.xs[0], this.ys[0]);
    for (let i = 1; i < this.xs.length; i++) {ctx.lineTo(this.xs[i], this.ys[i]);}
    ctx.strokeStyle = HIGHLIGHT.color;
    ctx.lineWidth = HIGHLIGHT.thickness * s.scale;
    ctx.stroke();

    tex.refresh();
  }
}
