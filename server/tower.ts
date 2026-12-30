import { COMMANDS } from '../src/game/core/commands';
import { pose } from '../src/game/core/pose';
import { SevenBag, seededRandom } from '../src/game/core/randomizer';
import { Simulation } from '../src/game/core/simulation';
import { MatterWorld } from '../src/game/physics/MatterWorld';
import type { Command, GameState } from '../src/game/types';
import { LANDED, TREE_MAGIC, VINES, type TowerFrame } from '../src/net/protocol';

/** One player's tower as the room sees it. */
export interface MatchTower {
  readonly playerId: string;
  readonly name: string;
  /** READY and PLAYING are live; VICTORY and GAME_OVER are final. */
  readonly state: GameState;
  /** Still in the race: not frozen and not decided. */
  readonly live: boolean;
  /** Stops for good, e.g. when its owner leaves; the tower stays on screen as it was. */
  freeze(): void;
  input(commands: readonly Command[]): void;
  step(): void;
  frame(): TowerFrame;
}

/** Commands a client may queue between two steps; anything beyond is dropped. */
const MAX_QUEUED = 30;
const round = (value: number, places: number) => Math.round(value * 10 ** places) / 10 ** places;

export const isCommand = (value: unknown): value is Command => typeof value === 'string' && Object.hasOwn(COMMANDS, value);

/** Runs the same rules as single player, on the server. Every tower of a match gets the same seed, so the same pieces. */
export class ServerTower implements MatchTower {
  private simulation: Simulation;
  private queue: Command[] = [];
  private frozen = false;
  private actions = 0;
  private casts = 0;

  constructor(readonly playerId: string, readonly name: string, seed: number) {
    this.simulation = new Simulation(new MatterWorld(), new SevenBag(seededRandom(seed)));
  }

  get state() { return this.simulation.state; }
  get live() { return !this.frozen && (this.state === 'READY' || this.state === 'PLAYING'); }

  freeze() { this.frozen = true; this.queue = []; }

  input(commands: readonly Command[]) {
    if (this.frozen) return;
    this.queue.push(...commands.slice(0, MAX_QUEUED - this.queue.length));
  }

  step() {
    if (this.frozen) return;
    const sim = this.simulation, commands = this.queue.splice(0);
    // Same triggers the mage used in single player: any command with a piece in hand flashes the wand.
    if (commands.length > 0 && sim.active) this.actions++;
    if (commands.includes('CAST_TREE_MAGIC') && sim.active) this.casts++;
    for (const command of commands) sim.dispatch(command);
    sim.step();
  }

  frame(): TowerFrame {
    const sim = this.simulation, s = sim.snapshot();
    return {
      playerId: this.playerId, state: s.state, out: this.frozen,
      height: round(s.height, 2), lives: s.lives, placed: s.placed, time: round(s.time, 2), hold: round(s.hold, 2), vines: s.vines,
      next: sim.next, nextHasVines: sim.nextHasVines,
      active: sim.active && { ...sim.active, cells: sim.active.cells.map(c => [...c] as typeof c), vineGrowth: round(sim.active.vineGrowth, 3) },
      pieces: sim.pieces.map(p => {
        const { origin, angle, cells } = pose(p.body.outlines());
        return {
          id: p.blockId, kind: p.kind, x: round(origin.x, 2), y: round(origin.y, 2), angle: round(angle, 4),
          cells: cells.flat(),
          flags: (p.landed ? LANDED : 0) | (p.hasTreeMagic ? TREE_MAGIC : 0) | (p.hasVines ? VINES : 0),
          vineGrowth: round(p.vineGrowth, 3), vineSource: p.vineSource?.blockId ?? 0,
        };
      }),
      bonds: sim.bonds.map(b => [b.a.blockId, b.b.blockId, round(b.growth, 3)]),
      actions: this.actions, casts: this.casts,
    };
  }
}
