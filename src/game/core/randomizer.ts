import { SHAPES, type Kind } from '../types';

export interface PieceRandomizer { next(): Kind; }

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
