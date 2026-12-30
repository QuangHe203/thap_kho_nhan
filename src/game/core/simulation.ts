import { GAME as G, PHYSICS as P } from '../config';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { Active, Command, GameState, Kind, Snapshot, WorldView } from '../types';
import { cellCentres, createActive } from './activePiece';
import { COMMANDS, type CommandTarget } from './commands';
import type { PieceRandomizer } from './randomizer';
import { calmTime, hasSettled, highestPoint, isCalm, isDefeat, isHoldingTarget, isLost, isVictory, towerHeight, type Piece } from './rules';
import { Ready, type Outcome, type SimulationContext, type SimulationState } from './states';
import { TreeMagic, type Bond } from './treeMagic';

/** Rules only: no rendering, DOM, input or physics engine. */
export class Simulation implements WorldView {
  readonly pieces: Piece[] = [];
  active: Active | null = null;
  next: Kind;
  private current: SimulationState = new Ready();
  private falling: Piece | null = null;
  private time = 0; private hold = 0; private lost = 0; private placed = 0; private height = 0; private blocks = 0;
  private lostThisStep = false;
  private readonly magic: TreeMagic;
  private readonly context: SimulationContext = {
    spawn: () => this.spawn(),
    execute: command => this.execute(command),
    advance: dt => this.advance(dt),
    transition: next => { this.current = next; },
  };
  private readonly target: CommandTarget = {
    active: () => this.active,
    release: active => this.release(active),
    castTreeMagic: () => this.magic.cast(this.active),
  };

  constructor(private physics: PhysicsWorld, private randomizer: PieceRandomizer) {
    const thickness = G.cell * 1.25;
    physics.addPlatform(G.boardWidth / 2, G.platformY + thickness / 2, G.platformCells * G.cell, thickness);
    this.magic = new TreeMagic(physics);
    this.next = randomizer.next();
  }

  get state(): GameState { return this.current.name; }
  get bonds(): readonly Bond[] { return this.magic.bonds; }
  get nextHasVines() { return this.magic.pending > 0; }

  /** Advance exactly one fixed step. */
  step() { this.current.step(this.context, P.step / 1000); }
  dispatch(command: Command) { this.current.dispatch(this.context, command); }
  togglePause() { this.current.togglePause(this.context); }

  snapshot(): Snapshot {
    return { state: this.state, height: this.height, lives: G.maxLost - this.lost, placed: this.placed, time: this.time, next: this.next, hold: this.hold,
      vines: this.magic.pending + (this.active?.treeMagic ? 1 : 0) };
  }

  private spawn() {
    this.active = createActive(this.next, G.boardWidth / 2, highestPoint(this.pieces) - G.spawnGap * G.cell);
    this.next = this.randomizer.next();
    this.active.treeMagic = this.magic.claim();
  }

  private execute(command: Command) {
    COMMANDS[command](this.target);
  }

  private release(active: Active) {
    const body = this.physics.addPiece(cellCentres(active), G.cell);
    const magic = active.treeMagic;
    this.falling = { blockId: ++this.blocks, kind: active.kind, body, age: 0, calm: 0, landed: false,
      hasTreeMagic: magic, hasVines: magic, vineGrowth: magic ? Math.max(0, active.vineGrowth) : 1, vineSource: null, connectedBlocks: [],
      get rigidGroupId() { return body.groupId; } };
    this.pieces.push(this.falling);
    this.active = null;
  }

  private advance(dt: number): Outcome | null {
    this.time += dt;
    this.physics.step(P.step);
    this.updatePieces(dt);
    if (isDefeat(this.lost)) return this.finish('GAME_OVER');
    this.settleFalling();
    this.magic.bindTouching(this.pieces);
    this.magic.grow(this.pieces, this.active, dt);
    this.updateProgress(dt);
    if (isVictory(this.hold)) return this.finish('VICTORY');
    if (!this.active && !this.falling) this.spawn();
    return null;
  }

  private updatePieces(dt: number) {
    for (const p of [...this.pieces]) {
      p.age += dt;
      p.body.capFallSpeed(P.maxSpeed);
      if (isLost(p)) this.discard(p);
      else p.calm = calmTime(p, dt);
    }
  }

  /** Removes a fallen piece, so it is counted once. */
  private discard(p: Piece) {
    p.body.remove();
    this.pieces.splice(this.pieces.indexOf(p), 1);
    this.magic.forget(p);
    if (p.landed) this.placed--;
    if (p === this.falling) this.falling = null;
    this.lost++;
    // A piece falling off means the tower was not stable: the countdown starts over.
    this.lostThisStep = true;
  }

  private settleFalling() {
    const f = this.falling;
    if (!f || !hasSettled(f)) return;
    f.landed = true;
    if (isCalm(f)) f.body.sleep();
    this.placed++;
    this.falling = null;
  }

  private updateProgress(dt: number) {
    const tower = this.pieces.filter(p => p.landed);
    this.height = towerHeight(tower);
    this.hold = isHoldingTarget(this.height) && !this.lostThisStep ? this.hold + dt : 0;
    this.lostThisStep = false;
  }

  private finish(outcome: Outcome) {
    this.active = null;
    return outcome;
  }
}
