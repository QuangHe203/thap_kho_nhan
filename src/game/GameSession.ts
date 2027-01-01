import type { EventBus, GameEvents } from './events';
import type { Command, GameState, Snapshot, WorldView } from './types';

export interface GameSimulation extends WorldView {
  step(): void;
  dispatch(command: Command): void;
  togglePause(): void;
  snapshot(): Snapshot;
}

/** Owns the current game, if any, and announces what changes. */
export class GameSession {
  private simulation: GameSimulation | null = null;
  private published: GameState | null = null;

  constructor(private createSimulation: () => GameSimulation, private events: EventBus<GameEvents>) {}

  get world(): WorldView | null { return this.simulation; }
  snapshot(): Snapshot | null { return this.simulation?.snapshot() ?? null; }

  play() { this.replace(this.createSimulation()); }
  menu() { this.replace(null); }
  /** Does nothing in the menu. */
  restart() { if (this.simulation) {this.play();} }

  togglePause() {
    this.simulation?.togglePause();
    this.publish();
  }

  step(commands: Command[]) {
    const simulation = this.simulation;
    if (!simulation) {return;}
    for (const command of commands) {simulation.dispatch(command);}
    simulation.step();
    this.publish();
  }

  private replace(simulation: GameSimulation | null) {
    this.simulation = simulation;
    this.events.emit('sessionReset', undefined);
    this.publish();
  }

  private publish() {
    const snapshot = this.snapshot();
    const state = snapshot?.state ?? 'MENU';
    if (state === this.published) {return;}
    this.published = state;
    this.events.emit('stateChanged', snapshot);
  }
}
