import type { Active, Command, GameState, Impact, Kind, SpellLoadout } from '../game/types';

/** Shared by the browser and the server: room rules and every message sent over the WebSocket. */
export const WS_PATH = '/ws';
export const ROOM_SIZE = 4;
/** A player who lost connection outside a match keeps their slot this long. */
export const SLOT_TIMEOUT_MS = 60_000;
/** How long the winner is shown over the final towers before the room goes back to waiting. */
export const RESULT_MS = 6_000;
/** Server physics steps per frame sent to the clients (60 Hz / 2 = 30 frames per second). */
export const STEPS_PER_FRAME = 2;

export type PlayerStatus = 'NOT_READY' | 'READY' | 'PLAYING' | 'ELIMINATED' | 'DISCONNECTED';
export type RoomState = 'WAITING' | 'PLAYING' | 'FINISHED';

export interface PlayerView { id: string; name: string; slot: number; status: PlayerStatus; connected: boolean; }
export interface TowerOwner { playerId: string; name: string; }
export interface RoomView {
  state: RoomState;
  /** Ordered by slot. */
  players: PlayerView[];
  /** Towers of the current or just finished match, in lane order; empty while waiting. */
  towers: TowerOwner[];
  /** Result of the last match: the winners' ids, empty when nobody won, null before any match ended. */
  winners: string[] | null;
  /** The match is over but a lost tower is still turning to stone. */
  petrifying: boolean;
}

/** Flags of a `PieceFrame`. */
export const LANDED = 1, TREE_MAGIC = 2, VINES = 4, GIANT = 8, STONE = 16;

/** A landed or falling piece, as its pose (see core/pose.ts). */
export interface PieceFrame {
  id: number; kind: Kind;
  x: number; y: number; angle: number;
  /** Cell offsets from the first square, flattened: [x0, y0, x1, y1, ...]. */
  cells: number[];
  flags: number;
  vineGrowth: number;
  /** blockId the vines spread from, or 0. */
  vineSource: number;
}

export interface TowerFrame {
  playerId: string;
  state: GameState;
  /** The owner was eliminated by leaving: the tower is frozen. */
  out: boolean;
  height: number; lives: number; placed: number; time: number; hold: number; vines: number; giants: number;
  spells: SpellLoadout;
  next: Kind; nextHasVines: boolean;
  active: Active | null;
  impact: Impact | null;
  pieces: PieceFrame[];
  /** [blockId a, blockId b, growth]. */
  bonds: [number, number, number][];
  /** Running counts of steps that handled commands and of this player's casts, so every client can replay the mage's effects. */
  actions: number; casts: number; giantCasts: number;
}

export interface Frame { match: number; towers: TowerFrame[]; }

export type ClientMessage =
  | { t: 'hello'; playerId?: string; token?: string }
  | { t: 'ready'; ready: boolean }
  | { t: 'input'; commands: Command[] }
  | { t: 'leave' };

export type ServerMessage =
  | { t: 'welcome'; playerId: string; token: string }
  | { t: 'rejected'; reason: 'ROOM_FULL' }
  | { t: 'left' }
  | { t: 'room'; room: RoomView }
  | { t: 'frame'; frame: Frame };
