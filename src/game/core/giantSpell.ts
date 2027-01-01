import { GIANT_SPELL } from '../config';
import type { Active } from '../types';
import { enlarge } from './activePiece';

/** Giant spell (E): one player's count of pieces still to be enlarged. */
export class GiantSpell {
  private charges = 0;

  get pending() { return this.charges; }

  /** A piece in hand is the first of them and grows at once. */
  cast(active: Active | null) {
    this.charges = GIANT_SPELL.charges;
    if (active) {this.apply(active);}
  }

  /** Spends a charge on a piece in hand, if one is left. */
  apply(active: Active) {
    if (this.charges === 0) {return;}
    this.charges--;
    enlarge(active);
  }
}
