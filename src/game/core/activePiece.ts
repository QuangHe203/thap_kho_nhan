import { GAME as G } from '../config';
import { SHAPES, type Active, type Cell, type Kind, type Point } from '../types';

export function createActive(kind: Kind, x: number, y: number): Active {
  return { kind, cells: SHAPES[kind].map(c => [...c] as Cell), x, y, treeMagic: false, vineGrowth: 1 };
}

const clamp = (a: Active) => { a.x = Math.max(G.cell * 3, Math.min(G.boardWidth - G.cell * 3, a.x)); };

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
  return a.cells.map(([x, y]) => ({ x: a.x + (x + 0.5) * G.cell, y: a.y + (y + 0.5) * G.cell }));
}
