import { GAME as G, GIANT_SPELL } from '../config';
import { SHAPES, type Active, type Cell, type Kind, type Point } from '../types';

export function createActive(kind: Kind, x: number, y: number): Active {
  return { kind, cells: SHAPES[kind].map(c => [...c] as Cell), x, y, hardDrop: false, treeMagic: false, vineGrowth: 1, giant: false };
}

/** Side of one square of the piece, in px. */
export const cellSize = (a: Readonly<Active>) => G.cell * (a.giant ? GIANT_SPELL.scale : 1);

/** Grows the piece about the middle of its bottom edge, which stays where it is. */
export function enlarge(a: Active) {
  if (a.giant) {return;}
  const before = cellSize(a);
  a.giant = true;
  const grown = cellSize(a) - before;
  const xs = a.cells.map(c => c[0]);
  a.x -= (Math.min(...xs) + Math.max(...xs) + 1) / 2 * grown;
  a.y -= (Math.max(...a.cells.map(c => c[1])) + 1) * grown;
}

const clamp = (a: Active) => {
  // Enlarging can move x one step past the usual limit; without the slack, a move would jump back the other way.
  const margin = G.cell * 3 - (a.giant ? G.moveStep : 0);
  a.x = Math.max(margin, Math.min(G.boardWidth - margin, a.x));
};

export function shift(a: Active, dx: number) {
  a.x += dx;
  clamp(a);
}

/** Clockwise. */
export function rotate(a: Active) {
  // Rotate each cell's centre, then convert back to its top-left corner.
  a.cells = a.cells.map(([x, y]) => [-y - 1, x]);
  clamp(a);
}

export function cellCentres(a: Active): Point[] {
  const size = cellSize(a);
  return a.cells.map(([x, y]) => ({ x: a.x + (x + 0.5) * size, y: a.y + (y + 0.5) * size }));
}
