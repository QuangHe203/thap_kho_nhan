import type Phaser from 'phaser';
import type { Point } from '../types';

type Graphics = Phaser.GameObjects.Graphics;

const VINE = {
  stem: 0x1f5a2a,
  stemLight: 0x355c23,
  leaf: [0x245227, 0x2e642c, 0x3a7532, 0x295b29],
  leafLight: 0x73af50,
  vein: 0x6fa355,
  root: 0x4a2e14,
  glow: 0x9dff7a,
  flowers: [0xff8fb0, 0xffe066],
};

const dist = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
const lerp = (p: Point, q: Point, t: number): Point => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });

/** Edges of the squares, without those shared by two squares of the same piece. */
function outerEdges(outlines: Point[][]): [Point, Point][] {
  const edges = outlines.flatMap(o => o.map((p, i) => [p, o[(i + 1) % o.length]] as [Point, Point]));
  const mids = edges.map(([p, q]) => lerp(p, q, 0.5));
  return edges.filter((_, i) => !mids.some((m, j) => j !== i && dist(m, mids[i]) < 2));
}

/** Vertex of `outlines` closest to any vertex of `other`. */
export function closestPoint(outlines: Point[][], other: Point[][]): Point {
  const near = other.flat();
  let best = outlines[0][0], bestDist = Infinity;
  for (const p of outlines.flat()) {
    for (const q of near) {
      const d = dist(p, q);
      if (d < bestDist) { best = p; bestDist = d; }
    }
  }
  return best;
}

export interface VineStyle {
  /** Magic pieces glow and bloom so they stand out from pieces the vines spread to. */
  magic: boolean;
  /** 0 to 1: how far the vines have crept from `origin`. */
  growth?: number;
  origin?: Point;
  scale?: number;
}

/** Wavy vines with leaves along the outer edges of a piece. */
export function drawVines(g: Graphics, outlines: Point[][], { magic, growth = 1, origin, scale = 1 }: VineStyle) {
  const edges = outerEdges(outlines);
  const reach = origin && growth < 1 ? growth * (Math.max(...outlines.flat().map(p => dist(p, origin))) + 2) : Infinity;
  const visible = (p: Point) => reach === Infinity || dist(p, origin!) <= reach;

  if (magic) {
    g.lineStyle(6 * scale, VINE.glow, 0.25);
    for (const [p, q] of edges) {g.lineBetween(p.x, p.y, q.x, q.y);}
  }
  edges.forEach(([p, q], e) => {
    const len = dist(p, q), n = Math.max(2, Math.ceil(len / (4 * scale)));
    const nx = -(q.y - p.y) / len, ny = (q.x - p.x) / len;
    const points: Point[] = [];
    for (let i = 0; i <= n; i++) {
      const base = lerp(p, q, i / n), wave = Math.sin(i * 1.3 + e * 2.1) * 1.6 * scale;
      points.push({ x: base.x + nx * wave, y: base.y + ny * wave });
    }
    strokeRuns(g, points, visible, scale);
    points.forEach((pt, i) => {
      if (!visible(pt)) {return;}
      const side = i % 2 ? 1 : -1;
      if ((i + e) % 3 === 0) {
        const dir = Math.atan2(q.y - p.y, q.x - p.x);
        drawFicusLeaf(g, pt.x + nx * side * 2.5 * scale, pt.y + ny * side * 2.5 * scale,
          dir + side * 0.75, 3.8 * scale, (i + e) % VINE.leaf.length);
      }
      if ((i + e) % 5 === 2) {
        const rootDir = Math.atan2(ny * side, nx * side);
        drawRoot(g, pt.x, pt.y, rootDir, scale);
      }
      if (magic && (i + e) % 7 === 3) {g.fillStyle(VINE.flowers[e % 2]).fillCircle(pt.x, pt.y, 1.7 * scale);}
    });
  });
}

function drawFicusLeaf(g: Graphics, x: number, y: number, angle: number, size: number, tone: number) {
  const rotate = (px: number, py: number): Point => ({
    x: x + px * Math.cos(angle) - py * Math.sin(angle),
    y: y + px * Math.sin(angle) + py * Math.cos(angle),
  });
  const points = [
    rotate(size * 0.06, 0),
    rotate(-size * 0.08, -size * 0.38),
    rotate(size * 0.30, -size * 0.42),
    rotate(size * 0.55, 0),
    rotate(size * 0.30, size * 0.42),
    rotate(-size * 0.08, size * 0.38),
  ];
  g.lineStyle(0.9 * size / 3.8, 0x0f2411, 0.95);
  g.fillStyle(VINE.leaf[tone], 1).fillPoints(points, true);
  g.strokePoints(points, true);
  g.lineStyle(0.55 * size / 3.8, VINE.vein, 0.9);
  const start = rotate(size * 0.02, 0), end = rotate(size * 0.48, 0);
  g.lineBetween(start.x, start.y, end.x, end.y);
  const mid = rotate(size * 0.22, 0);
  const leftUpper = rotate(size * 0.36, -size * 0.22);
  const leftLower = rotate(size * 0.36, size * 0.22);
  g.lineBetween(mid.x, mid.y, leftUpper.x, leftUpper.y);
  g.lineBetween(mid.x, mid.y, leftLower.x, leftLower.y);
}

function drawRoot(g: Graphics, x: number, y: number, angle: number, scale: number) {
  const len = 2.8 * scale;
  g.lineStyle(0.6 * scale, VINE.root, 1);
  g.lineBetween(x, y, x + Math.cos(angle) * len, y + Math.sin(angle) * len);
  g.lineBetween(x + Math.cos(angle) * len * 0.45, y + Math.sin(angle) * len * 0.45,
    x + Math.cos(angle + 0.7) * len * 0.75, y + Math.sin(angle + 0.7) * len * 0.75);
}

/** Strands joining two bound pieces where they meet; they grow from `a` towards `b`. */
export function drawStrands(g: Graphics, a: Point[][], b: Point[][], growth: number, scale = 1) {
  const pairs = a.flat()
    .map(p => { const q = closestPoint(b, [[p]]); return { p, q, d: dist(p, q) }; })
    .sort((x, y) => x.d - y.d);
  const picked: { p: Point; q: Point }[] = [];
  for (const pair of pairs) {
    if (picked.length === 3) {break;}
    if (picked.every(other => dist(other.p, pair.p) > 6 * scale)) {picked.push(pair);}
  }
  picked.forEach(({ p, q }, k) => {
    const len = Math.max(dist(p, q), 1), bulge = (k % 2 ? 1 : -1) * (5 + k * 2) * scale;
    const nx = -(q.y - p.y) / len, ny = (q.x - p.x) / len;
    const control = { x: (p.x + q.x) / 2 + nx * bulge, y: (p.y + q.y) / 2 + ny * bulge };
    const points: Point[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = (i / 8) * growth;
      points.push({
        x: (1 - t) ** 2 * p.x + 2 * (1 - t) * t * control.x + t * t * q.x,
        y: (1 - t) ** 2 * p.y + 2 * (1 - t) * t * control.y + t * t * q.y,
      });
    }
    strokeRuns(g, points, () => true, scale);
    const tip = points[points.length - 1];
    g.fillStyle(VINE.leafLight).fillCircle(tip.x, tip.y, 2.4 * scale);
  });
}

function strokeRuns(g: Graphics, points: Point[], visible: (p: Point) => boolean, scale: number) {
  let run: Point[] = [];
  const flush = () => {
    if (run.length > 1) {
      g.lineStyle(2.6 * scale, VINE.stem).strokePoints(run);
      g.lineStyle(1.1 * scale, VINE.stemLight).strokePoints(run);
    }
    run = [];
  };
  for (const p of points) {
    if (visible(p)) {run.push(p);}
    else {flush();}
  }
  flush();
}
