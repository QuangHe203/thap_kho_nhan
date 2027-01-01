import type Phaser from 'phaser';

type Graphics = Phaser.GameObjects.Graphics;
interface Point { x: number; y: number }
type Segment = ['q', number, number, number, number] | ['l', number, number];

const COLOR = { shadow: 0xc2d1f7, light: 0xe1f0ff };

export type CloudKind = 'twin' | 'big' | 'puff' | 'flat';

interface CloudShape {
  /** Texture size and the offset that keeps shapes with negative coordinates inside it. */
  width: number; height: number; offsetX: number; offsetY: number;
  /** Flat-bottom line (in shape coordinates) and the horizontal centre of the cloud. */
  baseY: number; centerX: number;
  draw: (g: Graphics) => void;
}

const SHAPES: Record<CloudKind, CloudShape> = {
  twin: { width: 800, height: 188, offsetX: 0, offsetY: 110, baseY: 74, centerX: 400, draw: drawTwin },
  big: { width: 790, height: 266, offsetX: 0, offsetY: 180, baseY: 82, centerX: 400, draw: drawBig },
  puff: { width: 310, height: 95, offsetX: 0, offsetY: 70, baseY: 22, centerX: 158, draw: drawPuff },
  flat: { width: 380, height: 111, offsetX: 5, offsetY: 70, baseY: 38, centerX: 190, draw: drawFlat }
};

/**
 * Renders a cloud once into a texture. The texture ends right at the flat base, so anything hanging below it
 * is cropped away and the cloud blends into whatever sky is behind it.
 */
export function addCloud(scene: Phaser.Scene, kind: CloudKind, scale: number): Phaser.GameObjects.Image {
  const s = SHAPES[kind], key = `cloud-${kind}`;
  if (!scene.textures.exists(key)) {
    const g = scene.make.graphics({}, false);
    g.translateCanvas(s.offsetX, s.offsetY);
    s.draw(g);
    g.generateTexture(key, s.width, s.height);
    g.destroy();
  }
  const originX = (s.centerX + s.offsetX) / s.width, originY = (s.baseY + s.offsetY) / s.height;
  return scene.add.image(0, 0, key).setOrigin(originX, originY).setScale(scale);
}

const DRIFT_KINDS: { kind: CloudKind; scale: [number, number] }[] = [
  { kind: 'twin', scale: [0.22, 0.32] },
  { kind: 'big', scale: [0.22, 0.32] },
  { kind: 'puff', scale: [0.4, 0.6] },
  { kind: 'flat', scale: [0.4, 0.55] }
];
/** Horizontal speed in px/s at scale 1; bigger (nearer) clouds move faster. */
const DRIFT_SPEED = 60;
const rand = (min: number, max: number) => min + Math.random() * (max - min);

interface Drifter { image: Phaser.GameObjects.Image; speed: number; }

/** Sky clouds that drift left to right across the sky band and wrap around once they leave the screen. */
export class DriftingClouds {
  private clouds: Drifter[] = [];
  private left = 0;
  private right = 0;

  /** `top`/`bottom` bound the screen-space band where cloud bases may sit. */
  constructor(scene: Phaser.Scene, count: number, private top: number, private bottom: number) {
    for (let i = 0; i < count; i++) {
      const { kind } = DRIFT_KINDS[i % DRIFT_KINDS.length];
      // scrollFactorX = 1 aligns clouds seamlessly across all lanes; scrollFactorY = 0 keeps them pinned to each player's camera.
      this.clouds.push({ image: addCloud(scene, kind, 1).setAlpha(0.92).setScrollFactor(1, 0), speed: 0 });
    }
  }

  get images() {
    return this.clouds.map(c => c.image);
  }

  /** Spread the clouds over the visible width; call whenever the screen width changes. */
  layout(left: number, width: number) {
    const first = this.right === this.left;
    this.left = left;
    this.right = left + width;
    if (first) {this.clouds.forEach(c => this.respawn(c, rand(left, this.right)));}
  }

  update(dt: number) {
    for (const c of this.clouds) {
      c.image.x += c.speed * dt;
      if (c.image.x - c.image.displayWidth * c.image.originX > this.right) {this.respawn(c);}
    }
  }

  /** Re-roll size, height and speed; without `x` the cloud starts just off the left edge. */
  private respawn(c: Drifter, x?: number) {
    const kind = DRIFT_KINDS.find(k => `cloud-${k.kind}` === c.image.texture.key)!;
    const scale = rand(kind.scale[0], kind.scale[1]);
    c.image.setScale(scale);
    // Start with the cloud's right edge just touching the left of the screen.
    const offLeft = this.left - c.image.displayWidth * (1 - c.image.originX);
    c.image.setPosition(x ?? offLeft, rand(this.top, this.bottom));
    c.speed = DRIFT_SPEED * scale * rand(0.7, 1.3);
  }
}

function layer(g: Graphics, color: number, ...ellipses: [number, number, number, number][]) {
  g.fillStyle(color, 1);
  for (const [x, y, w, h] of ellipses) {g.fillEllipse(x, y, w, h);}
}

/** A shadow ellipse with a slightly smaller, shifted light ellipse on top. */
function lit(g: Graphics, shadow: [number, number, number, number], light: [number, number, number, number]) {
  layer(g, COLOR.shadow, shadow);
  layer(g, COLOR.light, light);
}

function shape(g: Graphics, color: number, start: Point, ...segments: Segment[]) {
  const points: Point[] = [start];
  let cur = start;
  for (const seg of segments) {
    const end = { x: seg[1], y: seg[2] };
    if (seg[0] === 'q') {
      const c = { x: seg[3], y: seg[4] };
      for (let i = 1; i <= 24; i++) {
        const t = i / 24, u = 1 - t;
        points.push({
          x: u * u * cur.x + 2 * u * t * c.x + t * t * end.x,
          y: u * u * cur.y + 2 * u * t * c.y + t * t * end.y
        });
      }
    } else {
      points.push(end);
    }
    cur = end;
  }
  g.fillStyle(color, 1).fillPoints(points, true);
}

const p = (x: number, y: number): Point => ({ x, y });

function drawTwin(g: Graphics) {
  shape(g, COLOR.shadow, p(10, 80), ['q', 175, 48, 95, 50], ['q', 260, -20, 185, -10], ['l', 260, 80]);

  layer(g, COLOR.shadow, [325, 10, 200, 220], [430, 55, 110, 75], [515, 25, 130, 175], [585, 50, 95, 70]);

  shape(g, COLOR.shadow, p(610, 80), ['q', 685, 68, 645, 55], ['q', 790, 80, 735, 45]);

  layer(g, COLOR.light, [342, 8, 178, 205]);
  lit(g, [260, 42, 185, 125], [272, 46, 165, 110]);

  shape(g, COLOR.shadow, p(185, 32), ['q', 240, 34, 215, 22], ['q', 185, 32, 215, 28]);
  shape(g, COLOR.light, p(68, 74), ['q', 210, 60, 135, 52], ['l', 210, 74]);

  layer(g, COLOR.light, [435, 58, 95, 68], [526, 28, 116, 160]);
  lit(g, [505, 58, 120, 90], [518, 60, 108, 82]);
  lit(g, [598, 68, 78, 62], [598, 72, 60, 48]);

  shape(g, COLOR.light, p(625, 74), ['q', 688, 74, 660, 62]);
  shape(g, COLOR.light, p(680, 74), ['q', 785, 74, 735, 48]);

  g.fillStyle(COLOR.shadow, 1).fillRect(10, 74, 780, 4);
}

function drawBig(g: Graphics) {
  lit(g, [395, -55, 250, 240], [408, -50, 224, 224]);
  lit(g, [280, 15, 290, 200], [292, 20, 265, 185]);
  lit(g, [665, 50, 130, 105], [672, 54, 114, 94]);
  lit(g, [735, 75, 95, 52], [738, 78, 82, 44]);
  lit(g, [475, 45, 155, 125], [482, 50, 140, 114]);

  shape(g, COLOR.light, p(500, 80), ['q', 605, 80, 560, 45], ['l', 500, 80]);

  lit(g, [150, 62, 205, 115], [158, 66, 185, 102]);
  lit(g, [290, 42, 165, 135], [300, 46, 148, 122]);
  lit(g, [260, 68, 95, 78], [265, 72, 82, 68]);
  lit(g, [370, 72, 145, 65], [374, 75, 128, 56]);
  lit(g, [495, 75, 140, 55], [498, 78, 124, 46]);
  lit(g, [135, 78, 115, 50], [140, 81, 100, 42]);
  layer(g, COLOR.shadow, [688, 82, 65, 34]);

  shape(g, COLOR.light, p(25, 82), ['q', 110, 65, 65, 70], ['l', 110, 82]);

  g.fillStyle(COLOR.shadow, 1).fillRect(25, 82, 755, 4);
}

function drawPuff(g: Graphics) {
  lit(g, [155, -20, 105, 95], [162, -16, 90, 84]);
  lit(g, [95, 8, 75, 60], [100, 12, 64, 52]);
  lit(g, [215, 10, 70, 58], [220, 14, 60, 50]);

  shape(g, COLOR.shadow, p(15, 22), ['q', 85, 5, 50, 8], ['l', 85, 22]);
  shape(g, COLOR.light, p(28, 22), ['q', 85, 10, 55, 12], ['l', 85, 22]);
  shape(g, COLOR.shadow, p(240, 22), ['q', 300, 22, 270, 8]);
  shape(g, COLOR.light, p(240, 22), ['q', 290, 22, 268, 12]);

  lit(g, [145, 20, 85, 45], [150, 23, 74, 38]);

  g.fillStyle(COLOR.shadow, 1).fillRect(15, 22, 285, 3);
}

function drawFlat(g: Graphics) {
  lit(g, [70, -10, 145, 115], [78, -6, 130, 105]);
  lit(g, [175, 18, 110, 68], [180, 22, 98, 60]);

  shape(g, COLOR.shadow, p(180, 38), ['q', 270, 20, 225, 10], ['q', 370, 38, 320, 22], ['l', 180, 38]);
  shape(g, COLOR.light, p(190, 38), ['q', 270, 24, 230, 16], ['q', 360, 38, 315, 26], ['l', 190, 38]);

  lit(g, [55, 34, 95, 48], [60, 37, 84, 42]);

  g.fillStyle(COLOR.shadow, 1).fillRect(0, 38, 368, 3);
}
