import { GAME as G } from '../config';
import type { Active, Command, SpellSlot } from '../types';
import { rotate, shift } from './activePiece';

/** What commands may act on. */
export interface CommandTarget {
  /** Changes the piece in hand, unless it is hard dropping or the result would overlap something. */
  steer(change: (active: Active) => void): void;
  hardDrop(): void;
  softDrop(): void;
  castSlot(slot: SpellSlot): void;
}

type CommandHandler = (target: CommandTarget) => void;

export const COMMANDS: Record<Command, CommandHandler> = {
  MOVE_LEFT: target => target.steer(a => shift(a, -G.moveStep)),
  MOVE_RIGHT: target => target.steer(a => shift(a, G.moveStep)),
  ROTATE_CLOCKWISE: target => target.steer(rotate),
  SOFT_DROP: target => target.softDrop(),
  DROP_PIECE: target => target.hardDrop(),
  // Spells work with or without a piece in hand.
  CAST_SLOT_Q: target => target.castSlot('Q'),
  CAST_SLOT_E: target => target.castSlot('E'),
};
