import { GAME as G } from '../config';
import type { Cell, Point } from '../types';

/** Where a physics piece is: its first square's centre, its angle, the side of its squares, and each square's cell offset from the first in the piece's own frame. */
export interface Pose { origin: Point; angle: number; size: number; cells: Cell[]; }

export const centre = (outline: Point[]): Point => ({
  x: outline.reduce((s, v) => s + v.x, 0) / outline.length,
  y: outline.reduce((s, v) => s + v.y, 0) / outline.length,
});

/** Reads the pose back from the squares' outlines (corners in top-left, top-right, bottom-right, bottom-left order). */
export function pose(outlines: Point[][]): Pose {
  const [v0, v1] = outlines[0], angle = Math.atan2(v1.y - v0.y, v1.x - v0.x);
  const cos = Math.cos(angle), sin = Math.sin(angle), origin = centre(outlines[0]);
  const size = Math.round(Math.hypot(v1.x - v0.x, v1.y - v0.y) / G.cell) * G.cell;
  const cells = outlines.map(o => {
    const c = centre(o), dx = c.x - origin.x, dy = c.y - origin.y;
    return [Math.round((dx * cos + dy * sin) / size) || 0, Math.round((dy * cos - dx * sin) / size) || 0] as Cell;
  });
  return { angle, origin, size, cells };
}

const CORNERS: Cell[] = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];

/** The inverse of `pose`: the squares' outlines, in the same corner order. */
export function outlines({ origin, angle, size, cells }: Pose): Point[][] {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const toWorld = (lx: number, ly: number) => ({ x: origin.x + lx * cos - ly * sin, y: origin.y + lx * sin + ly * cos });
  return cells.map(([cx, cy]) => CORNERS.map(([ox, oy]) => toWorld((cx + ox) * size, (cy + oy) * size)));
}
