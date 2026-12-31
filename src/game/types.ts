export type GameState = 'MENU' | 'READY' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';
export type Command = 'MOVE_LEFT' | 'MOVE_RIGHT' | 'ROTATE_CLOCKWISE' | 'SOFT_DROP' | 'DROP_PIECE' | 'CAST_SLOT_Q' | 'CAST_SLOT_E';
/** Every spell a slot can be dealt: ROOT is tree magic, ENLARGE the giant spell. */
export const SPELL_KINDS = ['ROOT', 'ENLARGE'] as const;
export type SpellKind = typeof SPELL_KINDS[number];
/** A spell slot, named after the key that casts it. */
export type SpellSlot = 'Q' | 'E';
/** What each of a player's slots holds. */
export type SpellLoadout = Readonly<Record<SpellSlot, SpellKind | null>>;
export type Kind = 'I' | 'O' | 'T' | 'L' | 'J' | 'S' | 'Z';
export type Cell = [number, number];
/** Cell top-left corners, in cell units. */
export const SHAPES: Record<Kind, Cell[]> = {
  I: [[-2,0],[-1,0],[0,0],[1,0]], O: [[-1,-1],[0,-1],[-1,0],[0,0]], T: [[-1,0],[0,0],[1,0],[0,-1]],
  L: [[-1,0],[0,0],[1,0],[1,-1]], J: [[-1,-1],[-1,0],[0,0],[1,0]], S: [[-1,0],[0,0],[0,-1],[1,-1]],
  Z: [[-1,-1],[0,-1],[0,0],[1,0]] };
export interface Point { readonly x: number; readonly y: number; }
/**
 * hardDrop: falling fast after Space, no longer steerable.
 * treeMagic: the piece carries vines and binds to pieces it touches.
 * vineGrowth: up to 1 as vines spread from the piece's centre; below 0 while the cast's bolt is on its way.
 * giant: enlarged by the giant spell.
 */
export interface Active { kind: Kind; cells: Cell[]; x: number; y: number; hardDrop: boolean; treeMagic: boolean; vineGrowth: number; giant: boolean; }
/** The latest landing of a piece in hand. `id` counts up, so each landing is drawn once. */
export interface Impact { id: number; x: number; y: number; width: number; speed: number; }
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
  /** Turned to stone after its tower ran out of lives. */
  readonly stone: boolean;
  readonly body: { outlines(): Point[][] };
}
/** Vines joining two pieces that were bound together. */
export interface BondView { readonly a: PieceView; readonly b: PieceView; readonly growth: number; }
/** Read-only slice of a running game, enough to draw it. */
export interface WorldView {
  readonly pieces: readonly PieceView[]; readonly bonds: readonly BondView[];
  readonly active: Readonly<Active> | null; readonly next: Kind; readonly nextHasVines: boolean;
  readonly impact: Impact | null;
}
export interface Snapshot { state: GameState; height: number; lives: number; placed: number; time: number; next: Kind; hold: number;
  /** Pieces still to get vines, including the one in hand. */
  vines: number;
  /** Giant pieces still to be placed, including the one in hand. */
  giants: number; }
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
  readonly spells: SpellLoadout;
  /** Running counts of handled commands and of this player's casts; an increase plays the mage's effect. */
  readonly actions: number;
  readonly casts: number;
  readonly giantCasts: number;
}
