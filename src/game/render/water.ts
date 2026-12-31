import Phaser from 'phaser';
import { cancelZoom } from './camera';

/** Sizes are in pixels at this viewport height and scale with the real one. */
const REFERENCE_HEIGHT = 1080;
/** The water surface rests at 87.5% of the viewport height (bottom 12.5%). */
export const SURFACE = 0.875;
/** Draw order: above the sky, scenery and game objects. */
export const WATER_DEPTH = 100;

/** Water body: indigo at the rest surface to purple at the bottom edge, fixed to the screen. */
const BODY = { top: 0x2e178a, bottom: 0x5e1181 };
/** Bright line on the surface, with a thin medium-blue band just under it. */
const HIGHLIGHT = { color: 0xb8c4f5, alpha: 0.9, thickness: 5.5 };
const RIM = { color: 0x4c66c9, thickness: 5 };

/** Two travelling sines plus a slow vertical bob; all move left to right. */
const WAVES = [
  { amplitude: 3.5, wavelength: 600, period: 7 },
  { amplitude: 1.5, wavelength: 430, period: 5.5 }
];
const BOB = { amplitude: 1.5, period: 4.3 };

const TAU = Math.PI * 2;
/** Phase in [0, 2π) so the shader never sees large, imprecise times. */
const phase = (seconds: number, period: number) => (seconds / period % 1) * TAU;

const SHADER_KEY = 'water';
const glColor = (c: number) => `vec3(${((c >> 16) & 255) / 255}, ${((c >> 8) & 255) / 255}, ${(c & 255) / 255})`;

const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 resolution;
uniform float uSurface;   // rest surface, px from the top of the quad
uniform vec4 uWave;       // wave number 1, phase 1, wave number 2, phase 2
uniform vec4 uAmp;        // amplitude 1, amplitude 2, bob offset, highlight half-width
uniform float uRim;       // depth below the surface where the blue rim gives way to the body
varying vec2 fragCoord;

void main() {
  float x = fragCoord.x;
  float y = resolution.y - fragCoord.y;
  float surface = uSurface - uAmp.x * sin(x * uWave.x - uWave.y) - uAmp.y * sin(x * uWave.z - uWave.w) - uAmp.z;
  float d = y - surface;

  float waterA = smoothstep(-0.75, 0.75, d);
  vec3 body = mix(${glColor(BODY.top)}, ${glColor(BODY.bottom)}, clamp((y - uSurface) / (resolution.y - uSurface), 0.0, 1.0));
  vec3 water = mix(${glColor(RIM.color)}, body, smoothstep(uRim - 0.75, uRim + 0.75, d));
  float lineA = (1.0 - smoothstep(uAmp.w - 0.75, uAmp.w + 0.75, abs(d))) * ${HIGHLIGHT.alpha.toFixed(2)};

  // Premultiplied alpha: highlight composited over the water.
  vec4 base = vec4(water * waterA, waterA);
  gl_FragColor = vec4(${glColor(HIGHLIGHT.color)} * lineA, lineA) + base * (1.0 - lineA);
}`;

interface WaveState { surfaceY: number; scale: number; k1: number; p1: number; k2: number; p2: number; bob: number; }
interface ScalarUniform { value: number; }
interface VectorUniform { value: { x: number; y: number; z: number; w: number }; }

/** Stylised animated sea in front of the scene, fixed to the camera. */
export class WaterRenderer {
  private view = { width: 0, height: 0 };
  private impl: ShaderWater | CanvasWater;

  constructor(private scene: Phaser.Scene) {
    // The WebGL game-object shader interpolates local coordinates differently across
    // Phaser/driver combinations. Use the direct Graphics/canvas path for stable placement.
    this.impl = new CanvasWater(scene);
  }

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
    if (resized) this.impl.layout(width, height, state);
    this.impl.draw(state);
    this.impl.pin(this.scene.cameras.main);
  }
}

/** Room above the rest surface for crests and the highlight. */
const headroom = (scale: number) =>
  Math.ceil((WAVES[0].amplitude + WAVES[1].amplitude + BOB.amplitude + HIGHLIGHT.thickness) * scale) + 2;

/** GPU path: one full-width quad, everything computed per pixel. */
class ShaderWater {
  private shader: Phaser.GameObjects.Shader;
  private layer: Phaser.GameObjects.Container;
  private top = 0;

  constructor(scene: Phaser.Scene) {
    if (!scene.cache.shader.exists(SHADER_KEY)) {
      scene.cache.shader.add(SHADER_KEY, new Phaser.Display.BaseShader(SHADER_KEY, FRAGMENT, undefined, {
        uSurface: { type: '1f', value: 0 },
        uWave: { type: '4f', value: { x: 0, y: 0, z: 0, w: 0 } },
        uAmp: { type: '4f', value: { x: 0, y: 0, z: 0, w: 0 } },
        uRim: { type: '1f', value: 0 }
      }));
    }
    this.shader = scene.add.shader(SHADER_KEY, 0, 0, 1, 1).setOrigin(0, 0).setScrollFactor(0);
    this.layer = scene.add.container(0, 0, [this.shader]).setScrollFactor(0).setDepth(WATER_DEPTH);
  }

  pin(camera: Phaser.Cameras.Scene2D.Camera) {
    cancelZoom(this.layer, camera);
  }

  layout(width: number, height: number, s: WaveState) {
    this.top = Math.floor(s.surfaceY - headroom(s.scale));
    this.shader.setPosition(0, this.top).setSize(width, height - this.top);
  }

  draw(s: WaveState) {
    const u = this.shader.uniforms as {
      uSurface: ScalarUniform;
      uWave: VectorUniform;
      uAmp: VectorUniform;
      uRim: ScalarUniform;
    };
    u.uSurface.value = s.surfaceY - this.top;
    Object.assign(u.uWave.value, { x: s.k1, y: s.p1, z: s.k2, w: s.p2 });
    Object.assign(u.uAmp.value, {
      x: WAVES[0].amplitude * s.scale, y: WAVES[1].amplitude * s.scale, z: s.bob, w: HIGHLIGHT.thickness * s.scale / 2
    });
    u.uRim.value = (HIGHLIGHT.thickness / 2 + RIM.thickness) * s.scale;
  }
}

/** Canvas-renderer fallback: a gradient image masked by the wave, plus a stroked highlight. */
class CanvasWater {
  private static readonly STEP = 8;
  private image?: Phaser.GameObjects.Image;
  private layer: Phaser.GameObjects.Container;
  private shape: Phaser.GameObjects.Graphics;
  private line: Phaser.GameObjects.Graphics;
  private highlight: Phaser.GameObjects.Graphics;
  private points: Phaser.Math.Vector2[] = [];
  private rimPoints: Phaser.Math.Vector2[] = [];
  private width = 0;
  private height = 0;

  constructor(private scene: Phaser.Scene) {
    this.shape = scene.make.graphics({}, false).setScrollFactor(0);
    this.line = scene.add.graphics().setScrollFactor(0);
    this.highlight = scene.add.graphics().setScrollFactor(0);
    this.layer = scene.add.container(0, 0, [this.line, this.highlight]).setScrollFactor(0).setDepth(WATER_DEPTH);
  }

  pin(camera: Phaser.Cameras.Scene2D.Camera) {
    cancelZoom(this.layer, camera);
    // Masks are drawn with the camera alone, so the mask shape needs the same correction.
    cancelZoom(this.shape, camera);
  }

  layout(width: number, height: number, s: WaveState) {
    this.width = width;
    this.height = height;
    const top = Math.floor(s.surfaceY - headroom(s.scale));
    const key = `${SHADER_KEY}-gradient`;
    if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    const texture = this.scene.textures.createCanvas(key, 1, height - top)!;
    const ctx = texture.getContext();
    const fill = ctx.createLinearGradient(0, s.surfaceY - top, 0, height - top);
    fill.addColorStop(0, `#${BODY.top.toString(16).padStart(6, '0')}`);
    fill.addColorStop(1, `#${BODY.bottom.toString(16).padStart(6, '0')}`);
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 1, height - top);
    texture.refresh();
    this.image?.destroy();
    this.image = this.scene.add.image(0, top, key).setOrigin(0, 0).setDisplaySize(width, height - top)
      .setScrollFactor(0).setMask(this.shape.createGeometryMask());
    this.layer.addAt(this.image, 0);
    const count = Math.ceil(width / CanvasWater.STEP) + 1;
    this.points = Array.from({ length: count }, () => new Phaser.Math.Vector2());
    this.rimPoints = Array.from({ length: count }, () => new Phaser.Math.Vector2());
  }

  draw(s: WaveState) {
    const a1 = WAVES[0].amplitude * s.scale, a2 = WAVES[1].amplitude * s.scale;
    this.points.forEach((p, i) => {
      const x = Math.min(i * CanvasWater.STEP, this.width);
      p.set(x, s.surfaceY - a1 * Math.sin(x * s.k1 - s.p1) - a2 * Math.sin(x * s.k2 - s.p2) - s.bob);
    });
    this.shape.clear().fillStyle(0xffffff).beginPath().moveTo(0, this.height);
    for (const p of this.points) this.shape.lineTo(p.x, p.y);
    this.shape.lineTo(this.width, this.height).closePath().fillPath();
    // Draw the rim below the surface instead of shifting the graphics transform.
    const rimOffset = (HIGHLIGHT.thickness + RIM.thickness) * s.scale / 2;
    this.points.forEach((p, i) => this.rimPoints[i].set(p.x, p.y + rimOffset));
    this.line.clear().lineStyle(RIM.thickness * s.scale, RIM.color).strokePoints(this.rimPoints);
    this.highlight.clear().lineStyle(HIGHLIGHT.thickness * s.scale, HIGHLIGHT.color, HIGHLIGHT.alpha).strokePoints(this.points);
  }
}
