import { SPELL_KINDS, type SpellKind, type SpellLoadout, type SpellSlot } from '../types';

/** In the order an empty slot is filled. */
const SLOTS: readonly SpellSlot[] = ['Q', 'E'];

/** The spells one player holds: one per slot, each good for a single successful cast. */
export class SpellSlots {
  private held: Record<SpellSlot, SpellKind | null>;

  /** Deals each slot a different spell. */
  constructor(random: () => number = Math.random) {
    const pool: SpellKind[] = [...SPELL_KINDS];
    const draw = () => pool.splice(Math.floor(random() * pool.length), 1)[0];
    this.held = { Q: draw(), E: draw() };
  }

  get loadout(): SpellLoadout { return { ...this.held }; }

  /** Casts the slot's spell, if it holds one. The slot empties only if `cast` succeeds. */
  use(slot: SpellSlot, cast: (kind: SpellKind) => boolean) {
    const kind = this.held[slot];
    if (kind && cast(kind)) {this.held[slot] = null;}
  }

  /** Puts a spell in the first empty slot. Refused when none is empty or the spell is already held. */
  grant(kind: SpellKind): boolean {
    const empty = SLOTS.find(slot => !this.held[slot]);
    if (!empty || SLOTS.some(slot => this.held[slot] === kind)) {return false;}
    this.held[empty] = kind;
    return true;
  }

  clear() { this.held = { Q: null, E: null }; }
}

/** A player's tower, as far as spells care. */
export interface SpellTarget {
  /** Still playing; one that is out no longer holds spells up. */
  readonly inPlay: boolean;
  /** Pieces still to get the spell. */
  readonly vinesPending: boolean;
  readonly giantPending: boolean;
  receiveGiant(): void;
}

/**
 * The spells in force across one match. A spell is in force while any tower still has pieces to
 * get it, and meanwhile tree magic and the giant spell lock each other out for everyone.
 */
export class SpellBook {
  private targets = new Set<SpellTarget>();

  join(target: SpellTarget) { this.targets.add(target); }
  /** For a player who left: nothing waits for their pieces any more. */
  leave(target: SpellTarget) { this.targets.delete(target); }

  get giantActive() { return this.anyInPlay(t => t.giantPending); }

  /** Gives every tower the giant spell, unless a spell is already in force. */
  castGiant(): boolean {
    if (this.giantActive || this.anyInPlay(t => t.vinesPending)) {return false;}
    for (const target of this.targets) {if (target.inPlay) {target.receiveGiant();}}
    return true;
  }

  private anyInPlay(test: (target: SpellTarget) => boolean) {
    return [...this.targets].some(t => t.inPlay && test(t));
  }
}
