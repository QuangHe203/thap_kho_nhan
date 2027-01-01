import { TREE_MAGIC as T } from '../config';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { Active } from '../types';
import type { Piece } from './rules';

export interface Bond { a: Piece; b: Piece; growth: number; }

/** Tree magic (Q): hands out vine charges and binds pieces that touch a magic piece into one rigid group. */
export class TreeMagic {
  readonly bonds: Bond[] = [];
  private charges = 0;

  constructor(private physics: PhysicsWorld) {}

  /** Pieces still to be spawned with vines. */
  get pending() { return this.charges; }

  /** Resets to a full set of charges; a piece in hand is the first of them. */
  cast(active: Active | null) {
    this.charges = T.charges;
    if (!active) {return;}
    if (!active.treeMagic) {active.vineGrowth = -T.boltTime / T.castGrowTime;}
    active.treeMagic = true;
    this.charges--;
  }

  /** Spends a charge on a newly spawned piece, if one is left. */
  claim(): boolean {
    if (this.charges === 0) {return false;}
    this.charges--;
    return true;
  }

  /**
   * Vines spread only between pieces that have both landed, so a piece still falling or
   * bouncing never sticks on first touch. Only magic pieces start bonds, so vines never
   * spread further on their own.
   */
  bindTouching(pieces: readonly Piece[]) {
    const byBody = new Map(pieces.filter(p => p.landed).map(p => [p.body, p]));
    for (const [x, y] of this.physics.contacts()) {
      const a = byBody.get(x), b = byBody.get(y);
      if (!a || !b || !(a.hasTreeMagic || b.hasTreeMagic) || a.rigidGroupId === b.rigidGroupId) {continue;}
      this.physics.bind(a.body, b.body);
      this.link(a.hasTreeMagic ? a : b, a.hasTreeMagic ? b : a);
    }
  }

  grow(pieces: readonly Piece[], active: Active | null, dt: number) {
    const step = dt / T.growTime;
    if (active) {active.vineGrowth = Math.min(1, active.vineGrowth + dt / T.castGrowTime);}
    for (const p of pieces) {p.vineGrowth = Math.min(1, p.vineGrowth + step);}
    for (const bond of this.bonds) {bond.growth = Math.min(1, bond.growth + step);}
  }

  /** Drops the bonds of a piece that left the game. */
  forget(piece: Piece) {
    for (let i = this.bonds.length - 1; i >= 0; i--) {
      const { a, b } = this.bonds[i];
      if (a === piece || b === piece) {this.bonds.splice(i, 1);}
    }
  }

  private link(source: Piece, target: Piece) {
    source.connectedBlocks.push(target);
    target.connectedBlocks.push(source);
    if (!target.hasVines) {Object.assign(target, { hasVines: true, vineGrowth: 0, vineSource: source });}
    this.bonds.push({ a: source, b: target, growth: 0 });
  }
}
