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
  /** Pieces bound directly to this one. */
  connectedBlocks: Piece[];
  readonly rigidGroupId: number;
}

const top = (p: Piece) => Math.min(...p.body.outlines().flatMap(outline => outline.map(v => v.y)));
export const highestPoint = (pieces: Piece[]) => Math.min(G.platformY, ...pieces.map(top));
/** Height above the platform, in cells. */
export const towerHeight = (tower: Piece[]) => Math.max(0, ...tower.map(p => (G.platformY - top(p)) / G.cell));

export const isCalm = (p: Piece) => p.body.speed() < P.settleSpeed && p.body.spin() < P.settleSpin;
export const calmTime = (p: Piece, dt: number) => p.age > 0.3 && isCalm(p) ? p.calm + dt : 0;
export const hasSettled = (p: Piece) => p.calm >= P.settleTime;

export const isLost = (p: Piece) => p.body.y > G.islandY + 250;
export const isDefeat = (lost: number) => lost >= G.maxLost;

/**
 * The win countdown runs from the moment the landed tower reaches the goal line until it drops
 * below it again. Small tolerance for solver overlap.
 */
export const isHoldingTarget = (height: number) => height >= G.targetHeight - 0.15;
export const isVictory = (hold: number) => hold >= G.holdToWin;
