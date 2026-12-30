import type Phaser from 'phaser';
import type { Cell, Kind } from '../types';

type Grid = number[][];
type Pt = [number, number];

/** Reference shapes from SRS/Ficus_pumila+block_sample.js. Crack points are in cell units, (0,0) is the grid's top-left. */
const SAMPLE: Record<Kind, { grid: Grid; crack: Pt[] }> = {
  L: { grid: [[1, 0], [1, 0], [1, 1]], crack: [[0, 1.23], [.55, 1.41], [.86, 1.86], [1.23, 2.14], [1.41, 3]] },
  O: { grid: [[1, 1], [1, 1]], crack: [[.9, 0], [1.1, .55], [.85, 1.1], [1.18, 1.5], [.95, 2]] },
  I: { grid: [[1, 1, 1, 1]], crack: [[1.7, 0], [1.9, .35], [1.75, .65], [1.9, 1]] },
  T: { grid: [[1, 1, 1], [0, 1, 0]], crack: [[1.1, 0], [1.35, .55], [1.18, 1.05], [1.62, 1.4], [1.55, 2]] },
  J: { grid: [[0, 1], [0, 1], [1, 1]], crack: [[2, 1.27], [1.5, 1.45], [1.14, 1.91], [.68, 2.27], [.82, 3]] },
  S: { grid: [[0, 1, 1], [1, 1, 0]], crack: [[1.78, 0], [1.6, .6], [1.32, 1.05], [1.6, 1.5], [1.36, 2]] },
  Z: { grid: [[1, 1, 0], [0, 1, 1]], crack: [[1.18, 0], [1.45, .55], [1.72, 1.1], [1.4, 1.55], [1.68, 2]] },
};

/** Texture pixels per cell; images are scaled down for smooth edges. */
export const BRICK_RES = 32;
const PAD = Math.ceil(BRICK_RES * 0.16);

export interface BrickTexture {
  key: string;
  /** Top-left cell of the grid, in the cells' own units. */
  minX: number; minY: number;
  /** Texture size in pixels, padding included. */
  width: number; height: number;
  pad: number;
}

const cache = new Map<string, BrickTexture>();

interface BrickPalette {
  light: string;
  dark: string;
  bevel: string;
  edge: string;
  panel: string;
  tones: readonly string[];
  lip: string;
}

const PALETTES: Record<Kind, BrickPalette> = {
  I: { light: '#6EDAF4', dark: '#2697C4', bevel: '#A0E9F7', edge: '#207DA5', panel: '#2AA6CD', lip: '#187492', tones: ['#42C5E8', '#58D2EF', '#299CC8', '#35B5DE', '#67D9F4'] },
  O: { light: '#F5C340', dark: '#E3A123', bevel: '#FFE07A', edge: '#BF7A18', panel: '#E2A020', lip: '#A86A14', tones: ['#E8A927', '#F0B931', '#D9961C', '#E3A222', '#F3BF3B'] },
  T: { light: '#C88BE8', dark: '#9255C6', bevel: '#E3B2F2', edge: '#74409E', panel: '#A967CF', lip: '#65408A', tones: ['#B66DD8', '#C783E3', '#9C58C0', '#B274D4', '#CE91EA'] },
  L: { light: '#FFAC54', dark: '#E87424', bevel: '#FFC983', edge: '#C85B18', panel: '#E98A32', lip: '#A84D16', tones: ['#F49A42', '#FFAE55', '#DE7828', '#EC8D38', '#FFB766'] },
  J: { light: '#73A4F5', dark: '#3F6FCC', bevel: '#A8C9FF', edge: '#3159A6', panel: '#507FD5', lip: '#294B8F', tones: ['#638FE2', '#79A4F3', '#4771C8', '#5A87DA', '#87AEF5'] },
  S: { light: '#86D95A', dark: '#42A94A', bevel: '#B1ED82', edge: '#348B40', panel: '#55B64F', lip: '#28783A', tones: ['#66C84F', '#7FD85A', '#49A943', '#61BF50', '#90DF68'] },
  Z: { light: '#F47A82', dark: '#C9485B', bevel: '#FFA6AC', edge: '#A73749', panel: '#D95667', lip: '#963144', tones: ['#E85D6E', '#F47A84', '#C9455A', '#DE5968', '#F58F96'] },
};

/** Canvas texture of a piece in the orientation given by its cells (top-left corners, any offset). */
export function brickTexture(scene: Phaser.Scene, kind: Kind, cells: readonly Cell[], ficus = false): BrickTexture {
  const minX = Math.min(...cells.map(c => c[0])), minY = Math.min(...cells.map(c => c[1]));
  const norm = cells.map(([x, y]) => [x - minX, y - minY] as Pt);
  const key = `brick-${ficus ? 'ficus-' : ''}${kind}-${norm.map(p => p.join(',')).sort().join(';')}`;
  const known = cache.get(key);
  if (known && scene.textures.exists(key)) return { ...known, minX, minY };

  const { grid, crack } = orient(kind, norm);
  const width = grid[0].length * BRICK_RES + PAD * 2, height = grid.length * BRICK_RES + PAD * 2;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, width, height)!;
    paint(tex.getContext(), grid, crack, BRICK_RES, PAD, PALETTES[kind]);
    tex.refresh();
  }
  const info = { key, minX, minY, width, height, pad: PAD };
  cache.set(key, info);
  return info;
}

/** Turns the sample shape clockwise until it matches the cells, carrying the crack along. */
function orient(kind: Kind, cells: Pt[]): { grid: Grid; crack: Pt[] } {
  const want = cells.map(p => p.join()).sort().join(';');
  let { grid, crack } = SAMPLE[kind];
  for (let turn = 0; turn < 4; turn++) {
    const have = grid.flatMap((row, r) => row.flatMap((v, c) => v ? [`${c},${r}`] : [])).sort().join(';');
    if (have === want) return { grid, crack };
    const h = grid.length;
    grid = grid[0].map((_, c) => grid.map((_, r) => grid[h - 1 - r][c]));
    crack = crack.map(([x, y]) => [h - y, x]);
  }
  // Not a rotation of the sample: draw the cells as given, without a crack.
  const w = Math.max(...cells.map(p => p[0])) + 1, h = Math.max(...cells.map(p => p[1])) + 1;
  const g: Grid = Array.from({ length: h }, () => Array(w).fill(0));
  cells.forEach(([x, y]) => { g[y][x] = 1; });
  return { grid: g, crack: [] };
}

interface Corner { p: Pt; d1: Pt; d2: Pt; turn: number; }

/** Corners of the outline, clockwise. */
function corners(grid: Grid): Corner[] {
  const has = (r: number, c: number) => !!(grid[r] && grid[r][c]);
  const next = new Map<string, Pt>();
  const edge = (a: number, b: number, c: number, d: number) => next.set(`${a},${b}`, [c, d]);
  grid.forEach((row, r) => row.forEach((v, c) => {
    if (!v) return;
    if (!has(r - 1, c)) edge(c, r, c + 1, r);
    if (!has(r, c + 1)) edge(c + 1, r, c + 1, r + 1);
    if (!has(r + 1, c)) edge(c + 1, r + 1, c, r + 1);
    if (!has(r, c - 1)) edge(c, r + 1, c, r);
  }));
  const start = next.keys().next().value as string;
  const loop: Pt[] = [];
  let key = start;
  do {
    const p = next.get(key)!;
    loop.push(p);
    key = p.join();
  } while (key !== start);

  const n = loop.length;
  return loop.map((p, i) => {
    const a = loop[(i + n - 1) % n], b = loop[(i + 1) % n];
    const d1: Pt = [Math.sign(p[0] - a[0]), Math.sign(p[1] - a[1])];
    const d2: Pt = [Math.sign(b[0] - p[0]), Math.sign(b[1] - p[1])];
    return { p, d1, d2, turn: d1[0] * d2[1] - d1[1] * d2[0] };
  }).filter(v => v.turn !== 0);
}

/** Outline moved inward by `inset`, with rounded corners. */
function outline(grid: Grid, S: number, pad: number, inset: number, radius: number) {
  const pts = corners(grid).map(({ p, d1, d2, turn }) => ({
    x: pad + p[0] * S - (d1[1] + d2[1]) * inset,
    y: pad + p[1] * S + (d1[0] + d2[0]) * inset,
    r: turn > 0 ? radius : radius * 0.5,
  }));
  const path = new Path2D();
  const last = pts[pts.length - 1];
  path.moveTo((last.x + pts[0].x) / 2, (last.y + pts[0].y) / 2);
  pts.forEach((q, i) => {
    const nxt = pts[(i + 1) % pts.length];
    path.arcTo(q.x, q.y, nxt.x, nxt.y, q.r);
  });
  path.closePath();
  return path;
}

function paint(ctx: CanvasRenderingContext2D, grid: Grid, crack: Pt[], S: number, pad: number, palette: BrickPalette) {
  const W = grid[0].length * S, H = grid.length * S;
  const rim = outline(grid, S, pad, 0, S * 0.14);
  const panel = outline(grid, S, pad, S * 0.17, S * 0.09);
  let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  ctx.lineJoin = ctx.lineCap = 'round';

  const stroke = (path: Path2D, color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(path);
  };
  // Colour band along the path's edge, on the side opposite the (dx, dy) shift.
  const band = (path: Path2D, dx: number, dy: number, color: string) => {
    ctx.save();
    ctx.clip(path);
    const area = new Path2D();
    area.rect(-S, -S, W + S * 3, H + S * 3);
    area.addPath(path, new DOMMatrix().translate(dx, dy));
    ctx.fillStyle = color;
    ctx.fill(area, 'evenodd');
    ctx.restore();
  };

  // 1. Dark navy rim
  stroke(rim, '#14233F', S * 0.13);

  // 2. Bevelled colour frame
  const body = ctx.createLinearGradient(pad, pad, pad + W, pad + H);
  body.addColorStop(0, palette.light);
  body.addColorStop(1, palette.dark);
  ctx.fillStyle = body;
  ctx.fill(rim);
  band(rim, S * 0.045, S * 0.045, palette.bevel);
  band(rim, -S * 0.045, -S * 0.045, palette.edge);

  // 3. Staggered bricks inside
  ctx.save();
  ctx.clip(panel);
  ctx.fillStyle = palette.panel;
  ctx.fillRect(pad, pad, W, H);
  const tones = palette.tones;
  const bh = S * 0.34;
  for (let y = pad; y < pad + H; y += bh) {
    let x = pad - rnd() * S * 0.4;
    while (x < pad + W) {
      const bw = S * (0.3 + rnd() * 0.3);
      const brick = new Path2D();
      brick.roundRect(x, y, bw, bh, S * 0.025);
      ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
      ctx.fill(brick);
      band(brick, S * 0.014, S * 0.014, 'rgba(255,224,120,.55)');
      stroke(brick, 'rgba(166,103,14,.45)', S * 0.012);
      x += bw;
    }
  }
  // A few small scratches
  ctx.strokeStyle = 'rgba(150,90,12,.5)';
  ctx.lineWidth = S * 0.012;
  for (let i = 0; i < 14; i++) {
    const x = pad + rnd() * W, y = pad + rnd() * H;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + S * 0.04, y + S * 0.015);
    ctx.lineTo(x + S * 0.055, y + S * 0.055);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Recessed lip around the panel
  band(panel, S * 0.035, S * 0.04, 'rgba(140,82,8,.75)');
  band(panel, -S * 0.02, -S * 0.02, palette.bevel);
  stroke(panel, palette.lip, S * 0.018);

  if (crack.length < 2) return;

  // 5. Jagged crack across the frame
  const base = crack.map(([x, y]) => [pad + x * S, pad + y * S] as Pt);
  const zig: Pt[] = [base[0]];
  for (let i = 1; i < base.length; i++) {
    const [ax, ay] = base[i - 1], [bx, by] = base[i];
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(2, Math.round(len / (S * 0.1)));
    for (let k = 1; k < steps; k++) {
      const j = (k % 2 ? 1 : -1) * S * (0.012 + rnd() * 0.022);
      zig.push([ax + (bx - ax) * k / steps - (by - ay) / len * j,
                ay + (by - ay) * k / steps + (bx - ax) / len * j]);
    }
    zig.push(base[i]);
  }
  const line = new Path2D();
  zig.forEach(([x, y], i) => i ? line.lineTo(x, y) : line.moveTo(x, y));

  ctx.save();
  ctx.clip(rim);
  ctx.translate(S * 0.022, S * 0.012);
  stroke(line, palette.bevel, S * 0.028);
  ctx.restore();
  stroke(line, '#14233F', S * 0.032);

  // 6. Chipped notches at both ends of the crack
  ctx.globalCompositeOperation = 'destination-out';
  ([[base[0], base[1]], [base[base.length - 1], base[base.length - 2]]] as [Pt, Pt][])
    .forEach(([[x, y], [nx, ny]]) => {
      const len = Math.hypot(nx - x, ny - y);
      const ux = (nx - x) / len, uy = (ny - y) / len;
      const ox = x - ux * S * 0.09, oy = y - uy * S * 0.09;
      ctx.beginPath();
      ctx.moveTo(x - ux * S * 0.02, y - uy * S * 0.02);
      ctx.lineTo(ox - uy * S * 0.035, oy + ux * S * 0.035);
      ctx.lineTo(ox + uy * S * 0.035, oy - ux * S * 0.035);
      ctx.fill();
    });
  ctx.globalCompositeOperation = 'source-over';
}

/** Draws pieces as pooled images, reused every frame. */
export class BrickLayer {
  private pool: Phaser.GameObjects.Image[] = [];
  private used = 0;
  // A container keeps the images at the display-list position where it was created.
  private layer: Phaser.GameObjects.Container;
  constructor(private scene: Phaser.Scene, parent?: Phaser.GameObjects.Container) {
    this.layer = scene.add.container();
    parent?.add(this.layer);
  }

  begin() { this.used = 0; }

  end() { for (let i = this.used; i < this.pool.length; i++) this.pool[i].setVisible(false); }

  /** Upright piece whose cells' top-left corners are at x + cx * size, y + cy * size. */
  upright(kind: Kind, cells: readonly Cell[], x: number, y: number, size: number, ficus = false) {
    const t = brickTexture(this.scene, kind, cells, ficus), k = size / BRICK_RES;
    this.image(t.key).setOrigin(0, 0).setRotation(0).setScale(k)
      .setPosition(x + t.minX * size - t.pad * k, y + t.minY * size - t.pad * k);
  }

  /** Piece turned by `angle`, with the centre of `anchor` (one of its cells) at (x, y). */
  rotated(kind: Kind, cells: readonly Cell[], anchor: Cell, x: number, y: number, angle: number, size: number, ficus = false) {
    const t = brickTexture(this.scene, kind, cells, ficus);
    const ox = t.pad + (anchor[0] - t.minX + 0.5) * BRICK_RES, oy = t.pad + (anchor[1] - t.minY + 0.5) * BRICK_RES;
    this.image(t.key).setOrigin(ox / t.width, oy / t.height).setRotation(angle).setScale(size / BRICK_RES).setPosition(x, y);
  }

  private image(key: string) {
    let img = this.pool[this.used];
    if (!img) {
      img = this.scene.make.image({ x: 0, y: 0, key }, false);
      this.layer.add(img);
      this.pool.push(img);
    }
    this.used++;
    return img.setTexture(key).setVisible(true);
  }
}
