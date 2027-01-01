import Phaser from 'phaser';

/** Small "^" marks drifting left to right across the painted sea (sizes in px at full perspective). */
const RIPPLES = {
  spacing: 120,            // roughly one mark per this many px of width
  width: [26, 40],         // min/max crest base width
  height: [5.5, 9.5],      // min/max crest height
  speed: [10, 24],         // px per second
  band: [0.1, 1],          // vertical spread between the horizon (0) and the band's bottom (1)
  alpha: [0.55, 0.85],
  twinkle: [9, 15],        // seconds per fade cycle
  minFade: 0.15,           // fraction of alpha kept at the faintest point of the cycle
  color: 0xc9d6ff
};
/** Points per concave flank and across the rounded tip. */
const FLANK_STEPS = 6;
const TIP_STEPS = 4;
/** Crest shape as fractions of the half-width: tip radius, and how far the flank control point sits from centre (higher = less concave). */
const CREST = { tip: 0.16, concave: 0.4 };
/** Marks at the horizon are drawn at this fraction of their near size and speed. */
const FAR_SCALE = 0.45;

const TAU = Math.PI * 2;

interface Ripple { x: number; t: number; w: number; h: number; speed: number; alpha: number; twinkle: number; offset: number; }

/** Deterministic PRNG so the layout is stable across resizes. */
const mulberry32 = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const lerp = ([a, b]: number[], t: number) => a + (b - a) * t;

/** "^" wavelets on the background sea, drawn in screen space with the backdrop. */
export class SeaRipples {
  private gfx: Phaser.GameObjects.Graphics;

  get graphics() {
    return this.gfx;
  }
  private items: Ripple[] = [];
  private points: Phaser.Math.Vector2[] = [];

  constructor(scene: Phaser.Scene) {
    // Anchored in world space so ripples scroll down off-screen with the sea as the shared camera climbs.
    this.gfx = scene.add.graphics().setScrollFactor(1, 1);
  }

  layout(width: number) {
    const rand = mulberry32(1337);
    const count = Math.max(4, Math.round(width / RIPPLES.spacing));
    this.items = Array.from({ length: count }, () => ({
      x: rand(), t: lerp(RIPPLES.band, rand()), w: lerp(RIPPLES.width, rand()), h: lerp(RIPPLES.height, rand()),
      speed: lerp(RIPPLES.speed, rand()), alpha: lerp(RIPPLES.alpha, rand()),
      twinkle: lerp(RIPPLES.twinkle, rand()), offset: rand()
    }));
  }

  /** Draw across world x [left, left + width] within the sea band [top, bottom]. */
  draw(left: number, width: number, top: number, bottom: number, seconds: number) {
    const g = this.gfx.clear();
    const band = bottom - top;
    if (band <= 0) {return;}
    const margin = RIPPLES.width[1];
    const span = width + margin * 2;
    for (const r of this.items) {
      const k = FAR_SCALE + (1 - FAR_SCALE) * r.t;
      const x = left - margin + (r.x * span + r.speed * k * seconds) % span;
      const y = top + r.t * band;
      // Long, mostly-visible fade so each crest lingers before dimming briefly.
      const fade = Math.sqrt(0.5 + 0.5 * Math.sin((seconds / r.twinkle % 1 + r.offset) * TAU));
      const hw = r.w * k / 2, h = r.h * k;
      g.fillStyle(RIPPLES.color, r.alpha * (RIPPLES.minFade + (1 - RIPPLES.minFade) * fade));
      g.fillPoints(crest(this.points, x, y, hw, h), true);
    }
  }
}

/** Wave crest: concave flanks rising from a wide base into a softly rounded tip. */
function crest(out: Phaser.Math.Vector2[], x: number, y: number, hw: number, h: number) {
  let i = 0;
  const put = (px: number, py: number) => { (out[i++] ??= new Phaser.Math.Vector2()).set(px, py); };
  const quad = (t: number, a: number, c: number, b: number) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b;
  const tip = hw * CREST.tip, cx = hw * CREST.concave;
  for (let s = 0; s < FLANK_STEPS; s++) {
    const t = s / FLANK_STEPS;
    put(quad(t, x - hw, x - cx, x - tip), quad(t, y, y, y - h));
  }
  // Rounded cap across the top, then the mirrored right flank.
  for (let s = 0; s <= TIP_STEPS; s++) {
    const t = s / TIP_STEPS;
    put(quad(t, x - tip, x, x + tip), quad(t, y - h, y - h - tip * 0.9, y - h));
  }
  for (let s = FLANK_STEPS - 1; s >= 0; s--) {
    const t = s / FLANK_STEPS;
    put(quad(t, x + hw, x + cx, x + tip), quad(t, y, y, y - h));
  }
  return out;
}
