import { GAME as G } from '../config';
import type { Active, Command } from '../types';
import { rotate, shift } from './activePiece';

/** What commands may act on. */
export interface CommandTarget {
  active(): Active | null;
  release(active: Active): void;
  castTreeMagic(): void;
}

type CommandHandler = (target: CommandTarget) => void;

const withActive = (handler: (active: Active, target: CommandTarget) => void): CommandHandler => target => {
  const active = target.active();
  if (active) handler(active, target);
};

export const COMMANDS: Record<Command, CommandHandler> = {
  MOVE_LEFT: withActive(a => shift(a, -G.moveStep)),
  MOVE_RIGHT: withActive(a => shift(a, G.moveStep)),
  ROTATE_CLOCKWISE: withActive(a => rotate(a)),
  DROP_PIECE: withActive((a, target) => target.release(a)),
  // Works with or without a piece in hand.
  CAST_TREE_MAGIC: target => target.castTreeMagic(),
};