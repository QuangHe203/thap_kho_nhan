import { SHAPES, type Kind } from '../types';

export interface PieceRandomizer { next(): Kind; }

/** Mulberry32: the same seed gives the same sequence, so every tower of a match can get the same pieces. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 7-bag: every shape appears once in each group of seven. */
export class SevenBag implements PieceRandomizer {
  private bag: Kind[] = [];
  constructor(private random: () => number = Math.random) {}

  next(): Kind {
    if (!this.bag.length) {
      this.bag = Object.keys(SHAPES) as Kind[];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop()!;
  }
}
