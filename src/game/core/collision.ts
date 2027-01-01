import type { Active, Point } from '../types';
import { cellSize } from './activePiece';

/** Overlap in px that still counts as touching, so solver drift does not block a snug gap. */
const SKIN = 0.5;

export const rectOutline = (x: number, y: number, width: number, height: number): Point[] =>
  [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }];

export const activeOutlines = (active: Readonly<Active>) => {
  const size = cellSize(active);
  return active.cells.map(([cx, cy]) => rectOutline(active.x + cx * size, active.y + cy * size, size, size));
};

const edges = (outline: Point[]) => outline.map((p, i) => [p, outline[(i + 1) % outline.length]]);

function project(outline: Point[], x: number, y: number) {
  const dots = outline.map(p => p.x * x + p.y * y);
  return [Math.min(...dots), Math.max(...dots)];
}

/** Separating axis test for two convex outlines. */
const penetrates = (a: Point[], b: Point[]) => [...edges(a), ...edges(b)].every(([p, q]) => {
  const length = Math.hypot(q.x - p.x, q.y - p.y);
  const x = (p.y - q.y) / length, y = (q.x - p.x) / length;
  const [a0, a1] = project(a, x, y), [b0, b1] = project(b, x, y);
  return Math.min(a1, b1) - Math.max(a0, b0) > SKIN;
});

export const overlaps = (squares: Point[][], obstacles: Point[][]) =>
  squares.some(s => obstacles.some(o => penetrates(s, o)));

/** Top and bottom of a convex outline on the vertical line through x. */
function column(outline: Point[], x: number) {
  const ys = edges(outline).flatMap(([p, q]) => {
    if (x < Math.min(p.x, q.x) || x > Math.max(p.x, q.x)) {return [];}
    return p.x === q.x ? [p.y, q.y] : [p.y + (q.y - p.y) * (x - p.x) / (q.x - p.x)];
  });
  return { top: Math.min(...ys), bottom: Math.max(...ys) };
}

/** How far `a` can move straight down before it meets `b`, and the stretch of x where they would touch. */
function reach(a: Point[], b: Point[]) {
  const ax = a.map(p => p.x), bx = b.map(p => p.x);
  const left = Math.max(Math.min(...ax), Math.min(...bx)), right = Math.min(Math.max(...ax), Math.max(...bx));
  if (right - left <= SKIN) {return null;}
  // Both outlines are convex, so the smallest gap is at an end of the stretch or at a corner inside it.
  const columns = [left, right, ...[...ax, ...bx].filter(x => x > left && x < right)]
    .map(x => ({ moving: column(a, x), still: column(b, x) }));
  const closest = columns.reduce((best, c) => c.still.top - c.moving.bottom < best.still.top - best.moving.bottom ? c : best);
  if (closest.still.bottom <= closest.moving.top + SKIN) {return null;}
  return { gap: Math.max(0, closest.still.top - closest.moving.bottom), left, right, bottom: closest.moving.bottom };
}

/** Where the piece meets what it lands on: centre and width of the contact, and its height. */
export interface Contact { x: number; y: number; width: number; }

/** Moves squares down by up to `distance`, stopping exactly at the first obstacle, so nothing is skipped at any speed. */
export function sweepDown(squares: Point[][], obstacles: Point[][], distance: number): { distance: number; contact: Contact | null } {
  const hits = squares.flatMap(s => obstacles.flatMap(o => reach(s, o) ?? [])).filter(hit => hit.gap <= distance);
  if (hits.length === 0) {return { distance, contact: null };}
  const gap = Math.min(...hits.map(h => h.gap));
  const touching = hits.filter(h => h.gap <= gap + SKIN);
  const left = Math.min(...touching.map(h => h.left)), right = Math.max(...touching.map(h => h.right));
  const y = Math.max(...touching.map(h => h.bottom)) + gap;
  return { distance: gap, contact: { x: (left + right) / 2, y, width: right - left } };
}
