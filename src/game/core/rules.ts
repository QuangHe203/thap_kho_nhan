import { GAME as G, PHYSICS as P } from '../config';
import type { PieceBody } from '../physics/PhysicsWorld';
import type { Kind } from '../types';

export interface Piece {
  readonly blockId: number;
  kind: Kind; body: PieceBody; age: number; calm: number; landed: boolean;
  hasTreeMagic: boolean;
  hasVines: boolean;
  vineGrowth: number;
  vineSource: Piece | null;
  stone: boolean;
  /** Pieces bound directly to this one. */
  connectedBlocks: Piece[];
  readonly rigidGroupId: number;
}

const top = (p: Piece) => Math.min(...p.body.outlines().flatMap(outline => outline.map(v => v.y)));
export const bottom = (p: Piece) => Math.max(...p.body.outlines().flatMap(outline => outline.map(v => v.y)));
export const highestPoint = (pieces: Piece[]) => Math.min(G.platformY, ...pieces.map(top));
/** Height above the platform, in cells. */
export const towerHeight = (tower: Piece[]) => Math.max(0, ...tower.map(p => (G.platformY - top(p)) / G.cell));

export const isCalm = (p: Piece) => p.body.speed() < P.settleSpeed && p.body.spin() < P.settleSpin;
export const calmTime = (p: Piece, dt: number) => p.age > 0.3 && isCalm(p) ? p.calm + dt : 0;
export const hasSettled = (p: Piece) => p.calm >= P.settleTime;

export const isLost = (p: Piece) => p.body.y > G.islandY + 250;
export const isDefeat = (lost: number) => lost >= G.maxLost;

/** In cells, for solver overlap. */
const HEIGHT_TOLERANCE = 0.15;
/**
 * The win countdown runs from the moment the landed tower reaches the goal line until it drops
 * below it again.
 */
export const isHoldingTarget = (height: number) => height >= G.targetHeight - HEIGHT_TOLERANCE;
/** Towers within the tolerance of each other are tied. */
export const isTaller = (height: number, than: number) => height > than + HEIGHT_TOLERANCE;
export const isVictory = (hold: number) => hold >= G.holdToWin;
