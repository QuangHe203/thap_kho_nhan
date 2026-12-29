import type Phaser from 'phaser';
import type { Point } from '../types';

type Graphics = Phaser.GameObjects.Graphics;

const VINE = { stem: 0x1f5a2a, light: 0x6fd84a, leaf: 0x3fa142, leafLight: 0xa6ee6a, glow: 0x9dff7a, flowers: [0xff8fb0, 0xffe066] };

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
    for (const [p, q] of edges) g.lineBetween(p.x, p.y, q.x, q.y);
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
      if (!visible(pt)) return;
      const side = i % 2 ? 1 : -1;
      if ((i + e) % 3 === 0) {
        g.fillStyle(side > 0 ? VINE.leaf : VINE.leafLight).fillCircle(pt.x + nx * side * 2.5 * scale, pt.y + ny * side * 2.5 * scale, 2.2 * scale);
      }
      if (magic && (i + e) % 7 === 3) g.fillStyle(VINE.flowers[e % 2]).fillCircle(pt.x, pt.y, 1.7 * scale);
    });
  });
}

/** Strands joining two bound pieces where they meet; they grow from `a` towards `b`. */
export function drawStrands(g: Graphics, a: Point[][], b: Point[][], growth: number) {
  const pairs = a.flat()
    .map(p => { const q = closestPoint(b, [[p]]); return { p, q, d: dist(p, q) }; })
    .sort((x, y) => x.d - y.d);
  const picked: { p: Point; q: Point }[] = [];
  for (const pair of pairs) {
    if (picked.length === 3) break;
    if (picked.every(other => dist(other.p, pair.p) > 6)) picked.push(pair);
  }
  picked.forEach(({ p, q }, k) => {
    const len = Math.max(dist(p, q), 1), bulge = (k % 2 ? 1 : -1) * (5 + k * 2);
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
    strokeRuns(g, points, () => true, 1);
    const tip = points[points.length - 1];
    g.fillStyle(VINE.leafLight).fillCircle(tip.x, tip.y, 2.4);
  });
}

function strokeRuns(g: Graphics, points: Point[], visible: (p: Point) => boolean, scale: number) {
  let run: Point[] = [];
  const flush = () => {
    if (run.length > 1) {
      g.lineStyle(2.6 * scale, VINE.stem).strokePoints(run);
      g.lineStyle(1.1 * scale, VINE.light).strokePoints(run);
    }
    run = [];
  };
  for (const p of points) {
    if (visible(p)) run.push(p);
    else flush();
  }
  flush();
}
