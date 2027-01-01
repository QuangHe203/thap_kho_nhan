import { COMMANDS } from '../src/game/core/commands';
import { pose } from '../src/game/core/pose';
import { SevenBag, seededRandom } from '../src/game/core/randomizer';
import { Simulation } from '../src/game/core/simulation';
import type { SpellBook, SpellSlots } from '../src/game/core/spells';
import { GAME } from '../src/game/config';
import { MatterWorld } from '../src/game/physics/MatterWorld';
import type { Command, GameState } from '../src/game/types';
import { GIANT, LANDED, STONE, TREE_MAGIC, VINES, type TowerFrame } from '../src/net/protocol';

/** One player's tower as the room sees it. */
export interface MatchTower {
  readonly playerId: string;
  readonly name: string;
  /** READY and PLAYING are live; VICTORY and GAME_OVER are final. */
  readonly state: GameState;
  /** Still in the race: not frozen and not decided. */
  readonly live: boolean;
  /** Frozen because its owner left, so it cannot win. */
  readonly forfeited: boolean;
  /** Height above the platform, in cells. */
  readonly height: number;
  /** Out of lives and not yet all stone; `step` carries on the change. */
  readonly petrifying: boolean;
  /** Stops for good, e.g. when its owner leaves; the tower stays on screen as it was. */
  freeze(): void;
  /** Drops the unused spells, when the match is over. */
  clearSpells(): void;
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

  constructor(readonly playerId: string, readonly name: string, seed: number, spells?: SpellBook, slots?: SpellSlots) {
    this.simulation = new Simulation(new MatterWorld(), new SevenBag(seededRandom(seed)), spells, slots);
  }

  get state() { return this.simulation.state; }
  get live() { return !this.frozen && (this.state === 'READY' || this.state === 'PLAYING'); }
  get forfeited() { return this.frozen; }
  get height() { return this.simulation.snapshot().height; }
  get petrifying() { return this.simulation.petrifying; }

  freeze() { this.frozen = true; this.queue = []; this.simulation.retire(); }

  clearSpells() { this.simulation.clearSpells(); }

  input(commands: readonly Command[]) {
    if (this.frozen) {return;}
    this.queue.push(...commands.slice(0, MAX_QUEUED - this.queue.length));
  }

  step() {
    if (this.frozen) {return;}
    const sim = this.simulation, commands = this.queue.splice(0);
    // Moving the piece in hand flashes the wand, and so does tree magic; a spell key that casts nothing does not.
    const moved = sim.active && commands.some(command => command !== 'SOFT_DROP' && !command.startsWith('CAST_'));
    const treeCasts = sim.treeCasts;
    for (const command of commands) {sim.dispatch(command);}
    if (moved || sim.treeCasts > treeCasts) {this.actions++;}
    sim.step();
  }

  frame(): TowerFrame {
    const sim = this.simulation, s = sim.snapshot();
    return {
      playerId: this.playerId, state: s.state, out: this.frozen,
      height: round(s.height, 2), lives: s.lives, placed: s.placed, time: round(s.time, 2), hold: round(s.hold, 2), vines: s.vines, giants: s.giants,
            spells: sim.loadout,
      next: sim.next, nextHasVines: sim.nextHasVines,
      active: sim.active && { ...sim.active, cells: sim.active.cells.map(c => [...c] as typeof c), vineGrowth: round(sim.active.vineGrowth, 3) },
      impact: sim.impact,
      pieces: sim.pieces.map(p => {
        const { origin, angle, size, cells } = pose(p.body.outlines());
        return {
          id: p.blockId, kind: p.kind, x: round(origin.x, 2), y: round(origin.y, 2), angle: round(angle, 4),
          cells: cells.flat(),
          flags: (p.landed ? LANDED : 0) | (p.hasTreeMagic ? TREE_MAGIC : 0) | (p.hasVines ? VINES : 0) | (size > GAME.cell ? GIANT : 0) | (p.stone ? STONE : 0),
          vineGrowth: round(p.vineGrowth, 3), vineSource: p.vineSource?.blockId ?? 0,
        };
      }),
      bonds: sim.bonds.map(b => [b.a.blockId, b.b.blockId, round(b.growth, 3)]),
      actions: this.actions, casts: sim.treeCasts, giantCasts: sim.giantCasts,
    };
  }
}
