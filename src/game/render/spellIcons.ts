import type Phaser from 'phaser';
import { SPELL_KINDS, type Point, type SpellKind, type SpellLoadout, type SpellSlot } from '../types';
import { BOARD_SCALE } from './lanes';

/** Screen pixels, turned into the board's world units. */
const DISC = 30 / BOARD_SCALE;
const BADGE = 14 / BOARD_SCALE;
/** From the middle, between the two icons, to each one. A slot keeps its place when the other is empty. */
const OFFSET: Record<SpellSlot, number> = { Q: -19 / BOARD_SCALE, E: 19 / BOARD_SCALE };

/** Drawing units of SRS/magic_icon.js: a 300x300 icon whose disc has radius R. */
const ART = 300, R = 115;
/** Texture pixels of an icon; scaled down on screen for smooth edges. */
const RES = 128;
const BADGE_RES = 48;

const iconKey = (kind: SpellKind) => `spell-${kind}`;
const badgeKey = (slot: SpellSlot) => `spell-key-${slot}`;

/** A player's two spell slots above their mage, each labelled with its key at 5 o'clock. */
export class SpellIconsRenderer {
  private slots: { slot: SpellSlot; icon: Phaser.GameObjects.Image; badge: Phaser.GameObjects.Image }[];

  constructor(scene: Phaser.Scene, board: Phaser.GameObjects.Container) {
    createTextures(scene);
    this.slots = (['Q', 'E'] as const).map(slot => {
      const icon = scene.add.image(0, 0, iconKey('ROOT')).setScale(DISC / (2 * R) * ART / RES).setVisible(false);
      const badge = scene.add.image(0, 0, badgeKey(slot)).setScale(BADGE / BADGE_RES).setVisible(false);
      board.add([icon, badge]);
      return { slot, icon, badge };
    });
  }

  /** `anchor` is the point just above the mage. */
  draw(loadout: SpellLoadout, anchor: Point) {
    for (const { slot, icon, badge } of this.slots) {
      const kind = loadout[slot];
      icon.setVisible(!!kind);
      badge.setVisible(!!kind);
      if (!kind) {continue;}
      const x = anchor.x + OFFSET[slot], y = anchor.y - DISC / 2;
      icon.setTexture(iconKey(kind)).setPosition(x, y);
      badge.setPosition(x + Math.cos(Math.PI / 3) * DISC / 2, y + Math.sin(Math.PI / 3) * DISC / 2);
    }
  }
}

type Painter = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) => void;
const PAINTERS: Record<SpellKind, Painter> = { ROOT: paintRoot, ENLARGE: paintEnlarge };

function createTextures(scene: Phaser.Scene) {
  if (scene.textures.exists(iconKey('ROOT'))) {return;}
  for (const kind of SPELL_KINDS) {
    const tex = scene.textures.createCanvas(iconKey(kind), RES, RES)!;
    const ctx = tex.getContext();
    ctx.scale(RES / ART, RES / ART);
    PAINTERS[kind](ctx, ART / 2, ART / 2, R);
    tex.refresh();
  }
  for (const slot of ['Q', 'E'] as const) {
    const tex = scene.textures.createCanvas(badgeKey(slot), BADGE_RES, BADGE_RES)!;
    const ctx = tex.getContext(), middle = BADGE_RES / 2;
    disc(ctx, middle, middle, middle - 3, '#1e132b', '#ffe066', 4);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 30px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(slot, middle, middle + 1);
    tex.refresh();
  }
}

function disc(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, fill: string, stroke?: string, width = 0) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (!stroke) {return;}
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

function ring(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string | CanvasGradient, width: number) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function sunburst(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, base: string, ray: string, rays: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = base;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.fillStyle = ray;
  const step = Math.PI * 2 / rays;
  for (let i = 0; i < rays; i += 2) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius * 1.25, i * step, (i + 1) * step);
    ctx.closePath();
    ctx.fill();
  }
  const glow = ctx.createRadialGradient(cx, cy, radius * 0.05, cx, cy, radius);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
  glow.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0.18)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  ctx.restore();
}

function glint(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2, between = (i + 0.5) * Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * size, y + Math.sin(a) * size);
    ctx.lineTo(x + Math.cos(between) * size * 0.28, y + Math.sin(between) * size * 0.28);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** The giant spell: a star wand, a grinning mushroom and a "2X" weight growing. */
function paintEnlarge(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  sunburst(ctx, cx, cy, r * 0.94, '#e04899', '#ff7ac6', 20);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.94, 0, Math.PI * 2);
  ctx.clip();

  // Star wand
  ctx.save();
  ctx.translate(cx - r * 0.42, cy - r * 0.24);
  ctx.rotate(-0.68);
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.22, r * 0.26, r * 0.1, 0.25, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 244, 179, 0.75)';
  ctx.lineWidth = r * 0.025;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-r * 0.032, -r * 0.16, r * 0.064, r * 0.68, r * 0.03);
  const wood = ctx.createLinearGradient(-r * 0.032, 0, r * 0.032, 0);
  wood.addColorStop(0, '#5a2d14');
  wood.addColorStop(0.5, '#a86432');
  wood.addColorStop(1, '#4a220d');
  ctx.fillStyle = wood;
  ctx.strokeStyle = '#2d1408';
  ctx.lineWidth = r * 0.025;
  ctx.fill();
  ctx.stroke();
  disc(ctx, 0, r * 0.52, r * 0.045, '#ffd54f', '#2d1408', r * 0.025);

  ctx.save();
  ctx.translate(0, -r * 0.22);
  ctx.rotate(0.15);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 === 0 ? r * 0.16 : r * 0.075, a = i * Math.PI / 5 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
  }
  ctx.closePath();
  ctx.restore();
  const gold = ctx.createRadialGradient(-r * 0.03, -r * 0.25, r * 0.01, 0, -r * 0.22, r * 0.16);
  gold.addColorStop(0, '#fff9c4');
  gold.addColorStop(0.5, '#ffca28');
  gold.addColorStop(1, '#e68900');
  ctx.fillStyle = gold;
  ctx.strokeStyle = '#5c2d00';
  ctx.lineWidth = r * 0.03;
  ctx.lineJoin = 'round';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Grinning mushroom
  ctx.save();
  ctx.translate(cx - r * 0.34, cy + r * 0.42);
  ctx.rotate(-0.22);
  ctx.beginPath();
  ctx.roundRect(-r * 0.11, r * 0.01, r * 0.22, r * 0.24, r * 0.09);
  ctx.fillStyle = '#ffe9c6';
  ctx.strokeStyle = '#4e2612';
  ctx.lineWidth = r * 0.03;
  ctx.fill();
  ctx.stroke();
  disc(ctx, -r * 0.04, r * 0.1, r * 0.02, '#3b1c0e');
  disc(ctx, r * 0.04, r * 0.1, r * 0.02, '#3b1c0e');
  ctx.beginPath();
  ctx.arc(0, r * 0.125, r * 0.035, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.strokeStyle = '#3b1c0e';
  ctx.lineWidth = r * 0.018;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, r * 0.03, r * 0.21, Math.PI, 0);
  ctx.quadraticCurveTo(0, r * 0.1, -r * 0.21, r * 0.03);
  ctx.closePath();
  const cap = ctx.createRadialGradient(-r * 0.06, -r * 0.08, r * 0.02, 0, -r * 0.02, r * 0.22);
  cap.addColorStop(0, '#ff8a50');
  cap.addColorStop(1, '#c63f17');
  ctx.fillStyle = cap;
  ctx.strokeStyle = '#4e2612';
  ctx.lineWidth = r * 0.03;
  ctx.fill();
  ctx.stroke();
  for (const [x, y, size] of [[-0.09, -0.06, 0.042], [0.06, -0.09, 0.035], [0.11, -0.01, 0.025]])
    {disc(ctx, x * r, y * r, size * r, '#fff3e0');}
  ctx.restore();

  // Swirl of light
  ctx.beginPath();
  ctx.arc(cx + r * 0.2, cy + r * 0.02, r * 0.42, Math.PI * 0.65, Math.PI * 1.15);
  ctx.strokeStyle = 'rgba(255, 249, 196, 0.85)';
  ctx.lineWidth = r * 0.04;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Growth arrows
  for (const [angle, distance] of [[-0.78, 0.34], [-0.22, 0.34], [0.28, 0.36]]) {
    ctx.save();
    ctx.translate(cx + r * 0.24, cy + r * 0.02);
    ctx.rotate(angle * Math.PI);
    ctx.translate(distance * r, 0);
    ctx.beginPath();
    for (const [x, y] of [[0, -0.042], [0.1, -0.042], [0.1, -0.095], [0.21, 0], [0.1, 0.095], [0.1, 0.042], [0, 0.042]])
      {ctx.lineTo(x * r, y * r);}
    ctx.closePath();
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = '#5c2d00';
    ctx.lineWidth = r * 0.025;
    ctx.lineJoin = 'round';
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // "2X" weight
  ctx.save();
  ctx.translate(cx + r * 0.25, cy + r * 0.04);
  ctx.rotate(-0.22);
  const s = r * 0.42;
  ctx.beginPath();
  ctx.arc(0, -s * 0.65, s * 0.26, Math.PI, 0);
  ctx.lineWidth = s * 0.2;
  ctx.strokeStyle = '#24144a';
  ctx.stroke();
  ctx.lineWidth = s * 0.11;
  ctx.strokeStyle = '#9fa8ff';
  ctx.stroke();
  const face = (points: number[][], fill: string | CanvasGradient) => {
    ctx.beginPath();
    for (const [x, y] of points) {ctx.lineTo(x * s, y * s);}
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#24144a';
    ctx.lineWidth = r * 0.03;
    ctx.lineJoin = 'round';
    ctx.fill();
    ctx.stroke();
  };
  face([[-0.44, -0.48], [-0.62, -0.38], [-0.88, 0.46], [-0.68, 0.56]], '#4a4fb8');
  const metal = ctx.createLinearGradient(-s * 0.4, -s * 0.5, s * 0.6, s * 0.6);
  metal.addColorStop(0, '#8f9bff');
  metal.addColorStop(0.5, '#6268db');
  metal.addColorStop(1, '#4448a8');
  face([[-0.44, -0.48], [0.44, -0.48], [0.72, 0.56], [-0.68, 0.56]], metal);
  ctx.font = `900 ${s * 0.68}px "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = r * 0.05;
  ctx.strokeStyle = '#24144a';
  ctx.strokeText('2X', s * 0.02, s * 0.1);
  ctx.fillStyle = '#ffd54f';
  ctx.fillText('2X', s * 0.02, s * 0.1);
  ctx.restore();

  glint(ctx, cx - r * 0.25, cy - r * 0.62, r * 0.06, '#fff8c5');
  glint(ctx, cx + r * 0.66, cy - r * 0.2, r * 0.055, '#fff8c5');
  glint(ctx, cx + r * 0.18, cy + r * 0.64, r * 0.05, '#fff8c5');
  glint(ctx, cx + r * 0.02, cy + r * 0.58, r * 0.035, '#ffffff');
  ctx.restore();

  // Bronze-gold rim
  const rim = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rim.addColorStop(0, '#fff099');
  rim.addColorStop(0.35, '#f5b82e');
  rim.addColorStop(0.7, '#d98a12');
  rim.addColorStop(1, '#ffe066');
  ring(ctx, cx, cy, r, rim, r * 0.12);
  ring(ctx, cx, cy, r * 1.06, '#4a2100', r * 0.035);
  ring(ctx, cx, cy, r * 0.94, '#6b3300', r * 0.025);

  glint(ctx, cx - r * 0.92, cy - r * 0.72, r * 0.11, '#fff176');
  glint(ctx, cx + r * 0.9, cy - r * 0.72, r * 0.12, '#fff176');
  glint(ctx, cx - r * 0.98, cy + r * 0.65, r * 0.08, '#fff59d');
  glint(ctx, cx + r * 0.95, cy + r * 0.68, r * 0.08, '#fff59d');
}

/** Tree magic: a glowing root in a leafy wooden frame. */
function paintRoot(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  sunburst(ctx, cx, cy, r * 0.94, '#1b7f8c', '#4dd0b8', 22);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.94, 0, Math.PI * 2);
  ctx.clip();

  // Soil and pebbles
  ctx.fillStyle = '#5c3f28';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.96, r * 1.15, r * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = r * 0.03;
  ctx.strokeStyle = '#291a0e';
  ctx.stroke();
  for (const [x, y, size] of [[-0.25, 0.78, 0.06], [0.22, 0.82, 0.05], [0.02, 0.86, 0.045], [-0.48, 0.74, 0.04]]) {
    ctx.beginPath();
    ctx.ellipse(cx + x * r, cy + y * r, size * r * 1.3, size * r * 0.7, 0.1, 0, Math.PI * 2);
    ctx.fillStyle = '#8b7765';
    ctx.lineWidth = r * 0.02;
    ctx.fill();
    ctx.stroke();
  }

  /** A curve from the first point through (control, end) pairs, in units of r from the centre. */
  const branch = (points: number[][], width: number, color: string) => {
    const at = ([x, y]: number[]) => [cx + x * r, cy + y * r] as const;
    ctx.beginPath();
    ctx.moveTo(...at(points[0]));
    for (let i = 1; i < points.length; i += 2) {ctx.quadraticCurveTo(...at(points[i]), ...at(points[i + 1]));}
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = width * r + r * 0.055;
    ctx.strokeStyle = '#2a1a0d';
    ctx.stroke();
    ctx.lineWidth = width * r;
    ctx.strokeStyle = color;
    ctx.stroke();
  };
  branch([[-0.06, 0.15], [-0.45, 0.35], [-0.72, 0.72]], 0.1, '#7c5230');
  branch([[-0.05, 0.25], [-0.28, 0.55], [-0.45, 0.85]], 0.09, '#8c5e36');
  branch([[0.08, 0.18], [0.42, 0.35], [0.74, 0.7]], 0.1, '#7c5230');
  branch([[0.05, 0.28], [0.32, 0.58], [0.48, 0.84]], 0.09, '#8c5e36');
  branch([[-0.05, -0.98], [-0.24, -0.52], [0.12, -0.1], [0.04, 0.28], [-0.02, 0.78]], 0.22, '#8b5d34');
  branch([[0.05, -0.15], [0.35, -0.25], [0.38, -0.48]], 0.065, '#8b5d34');
  branch([[-0.05, -0.32], [-0.34, -0.42], [-0.46, -0.6]], 0.065, '#8b5d34');

  // Glowing vein; shadows ignore the canvas transform, so the blur is scaled by hand.
  ctx.save();
  ctx.strokeStyle = '#a8ff60';
  ctx.lineWidth = r * 0.035;
  ctx.shadowColor = '#76ff03';
  ctx.shadowBlur = r * 0.12 * RES / ART;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.1, cy - r * 0.52);
  ctx.quadraticCurveTo(cx + r * 0.08, cy - r * 0.15, cx - r * 0.02, cy + r * 0.28);
  ctx.stroke();
  ctx.restore();

  for (const [x, y, size] of [[0.02, -0.02, 0.06], [-0.18, 0.12, 0.05], [0.24, 0.28, 0.045], [-0.22, 0.45, 0.045], [0.08, 0.52, 0.04], [0.14, -0.45, 0.04]])
    {disc(ctx, cx + x * r, cy + y * r, size * r, '#b9ff66', '#1f4d14', r * 0.02);}
  for (const [x, y, size] of [[-0.5, -0.1, 0.022], [0.52, -0.25, 0.025], [0.4, -0.58, 0.02], [-0.45, -0.4, 0.02], [0.6, 0.15, 0.02]])
    {disc(ctx, cx + x * r, cy + y * r, size * r, 'rgba(185, 255, 102, 0.85)');}
  ctx.restore();

  ring(ctx, cx, cy, r, '#7c512d', r * 0.12);
  ring(ctx, cx, cy, r * 1.06, '#2a1a0d', r * 0.035);
  ring(ctx, cx, cy, r * 0.94, '#2a1a0d', r * 0.025);

  for (const [x, y, angle, scale] of [[-0.96, -0.35, -2.1, 1], [-0.98, 0.48, 2.5, 0.9], [0.72, -0.76, -0.5, 1.05], [0.95, -0.18, -0.2, 0.95], [0.96, 0.25, 0.4, 0.85]]) {
    ctx.save();
    ctx.translate(cx + x * r, cy + y * r);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(r * 0.08, -r * 0.09, r * 0.18, 0);
    ctx.quadraticCurveTo(r * 0.08, r * 0.09, 0, 0);
    ctx.fillStyle = '#7cb342';
    ctx.strokeStyle = '#254512';
    ctx.lineWidth = r * 0.02;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
