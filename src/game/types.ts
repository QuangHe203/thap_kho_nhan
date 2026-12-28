export type GameState = 'MENU' | 'READY' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';
export type Command = 'MOVE_LEFT' | 'MOVE_RIGHT' | 'ROTATE_CLOCKWISE' | 'ROTATE_COUNTERCLOCKWISE' | 'DROP_PIECE';
export type Kind = 'I' | 'O' | 'T' | 'L' | 'J' | 'S' | 'Z';
export type Cell = [number, number];
/** Cell top-left corners, in cell units. */
export const SHAPES: Record<Kind, Cell[]> = {
  I: [[-2,0],[-1,0],[0,0],[1,0]], O: [[-1,-1],[0,-1],[-1,0],[0,0]], T: [[-1,0],[0,0],[1,0],[0,-1]],
  L: [[-1,0],[0,0],[1,0],[1,-1]], J: [[-1,-1],[-1,0],[0,0],[1,0]], S: [[-1,0],[0,0],[0,-1],[1,-1]],
  Z: [[-1,-1],[0,-1],[0,0],[1,0]] };
export const COLORS: Record<Kind, number> = { I: 0x35c9e8, O: 0xffd23f, T: 0xb45cf0, L: 0xff8a2a, J: 0x4d7cff, S: 0x55d66b, Z: 0xff4f6d };
export interface Snapshot { state: GameState; height: number; lives: number; placed: number; time: number; next: Kind; hold: number; }
