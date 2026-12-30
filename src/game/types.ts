export type GameState = 'MENU' | 'READY' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';
export type Command = 'MOVE_LEFT' | 'MOVE_RIGHT' | 'ROTATE_CLOCKWISE' | 'DROP_PIECE' | 'CAST_TREE_MAGIC';
export type Kind = 'I' | 'O' | 'T' | 'L' | 'J' | 'S' | 'Z';
export type Cell = [number, number];
/** Cell top-left corners, in cell units. */
export const SHAPES: Record<Kind, Cell[]> = {
  I: [[-2,0],[-1,0],[0,0],[1,0]], O: [[-1,-1],[0,-1],[-1,0],[0,0]], T: [[-1,0],[0,0],[1,0],[0,-1]],
  L: [[-1,0],[0,0],[1,0],[1,-1]], J: [[-1,-1],[-1,0],[0,0],[1,0]], S: [[-1,0],[0,0],[0,-1],[1,-1]],
  Z: [[-1,-1],[0,-1],[0,0],[1,0]] };
export interface Point { readonly x: number; readonly y: number; }
/**
 * treeMagic: the piece carries vines and binds to pieces it touches.
 * vineGrowth: up to 1 as vines spread from the piece's centre; below 0 while the cast's bolt is on its way.
 */
export interface Active { kind: Kind; cells: Cell[]; x: number; y: number; treeMagic: boolean; vineGrowth: number; }
export interface PieceView {
  readonly blockId: number;
  readonly kind: Kind;
  readonly landed: boolean;
  /** One of the pieces a cast was spent on; only these start new bonds. */
  readonly hasTreeMagic: boolean;
  /** Covered in vines, by a cast or by a bond. */
  readonly hasVines: boolean;
  /** 0 to 1 while vines spread over the piece. */
  readonly vineGrowth: number;
  /** Piece the vines spread from, if any. */
  readonly vineSource: PieceView | null;
  readonly body: { outlines(): Point[][] };
}
/** Vines joining two pieces that were bound together. */
export interface BondView { readonly a: PieceView; readonly b: PieceView; readonly growth: number; }
/** Read-only slice of a running game, enough to draw it. */
export interface WorldView {
  readonly pieces: readonly PieceView[]; readonly bonds: readonly BondView[];
  readonly active: Readonly<Active> | null; readonly next: Kind; readonly nextHasVines: boolean;
}
export interface Snapshot { state: GameState; height: number; lives: number; placed: number; time: number; next: Kind; hold: number;
  /** Pieces still to get vines, including the one in hand. */
  vines: number; }
/** One player's tower as drawn on screen. */
export interface TowerView {
  readonly playerId: string;
  readonly name: string;
  /** Controlled from this tab. */
  readonly local: boolean;
  /** Lost its pieces or its owner left; no longer in the race. */
  readonly eliminated: boolean;
  readonly winner: boolean;
  readonly world: WorldView;
  readonly snapshot: Snapshot;
  /** Running counts of handled commands and tree magic casts; an increase plays the mage's effect. */
  readonly actions: number;
  readonly casts: number;
}
