import type { Point } from '../types';

export interface PieceBody {
  /** Vertical position of this piece's centre of mass. */
  readonly y: number;
  /** Rigid group the piece belongs to; bound pieces share it. */
  readonly groupId: number;
  /** World-space outline of each square of the piece. */
  outlines(): Point[][];
  /** Speed and spin are those of the whole rigid group. */
  speed(): number;
  spin(): number;
  capFallSpeed(max: number): void;
  sleep(): void;
  isSleeping(): boolean;
  remove(): void;
}

export interface PhysicsWorld {
  addPlatform(centreX: number, centreY: number, width: number, height: number): void;
  /** Adds one rigid piece made of squares, given their centres. */
  addPiece(centres: Point[], size: number): PieceBody;
  step(ms: number): void;
  /** Pieces touching each other after the last step. Contacts with the platform are left out. */
  contacts(): [PieceBody, PieceBody][];
  /** Merges the rigid groups of both pieces into one, keeping positions, angles and momentum. */
  bind(a: PieceBody, b: PieceBody): void;
}