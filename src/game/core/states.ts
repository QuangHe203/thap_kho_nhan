import { GAME as G } from '../config';
import type { Command, GameState } from '../types';

export type Outcome = 'VICTORY' | 'GAME_OVER';

/** What a state may ask of the simulation. */
export interface SimulationContext {
  spawn(): void;
  execute(command: Command): void;
  /** Runs one step of play; returns the outcome once the game is decided. */
  advance(dt: number): Outcome | null;
  /** Runs one step of a lost tower turning to stone. */
  petrify(dt: number): void;
  transition(next: SimulationState): void;
}

export interface SimulationState {
  readonly name: GameState;
  step(context: SimulationContext, dt: number): void;
  dispatch(context: SimulationContext, command: Command): void;
  togglePause(context: SimulationContext): void;
}

/** Ignores everything; states override only what they react to. */
abstract class IdleState implements SimulationState {
  abstract readonly name: GameState;
  step(_context: SimulationContext, _dt: number) {}
  dispatch(_context: SimulationContext, _command: Command) {}
  togglePause(_context: SimulationContext) {}
}

export class Ready extends IdleState {
  readonly name = 'READY';
  private remaining = G.readyTime;
  step(context: SimulationContext, dt: number) {
    if ((this.remaining -= dt) > 0) {return;}
    context.transition(new Playing());
    context.spawn();
  }
  /** Spells may be cast before the first piece appears. */
  dispatch(context: SimulationContext, command: Command) {
    if (command === 'CAST_SLOT_Q' || command === 'CAST_SLOT_E') {context.execute(command);}
  }
}

export class Playing extends IdleState {
  readonly name = 'PLAYING';
  step(context: SimulationContext, dt: number) {
    const outcome = context.advance(dt);
    if (outcome) {context.transition(new Ended(outcome));}
  }
  dispatch(context: SimulationContext, command: Command) { context.execute(command); }
  togglePause(context: SimulationContext) { context.transition(new Paused()); }
}

export class Paused extends IdleState {
  readonly name = 'PAUSED';
  togglePause(context: SimulationContext) { context.transition(new Playing()); }
}

export class Ended extends IdleState {
  constructor(readonly name: Outcome) { super(); }
  step(context: SimulationContext, dt: number) {
    if (this.name === 'GAME_OVER') {context.petrify(dt);}
  }
}
