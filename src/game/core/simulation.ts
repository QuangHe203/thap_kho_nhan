import { GAME as G, PHYSICS as P } from '../config';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { Active, Command, GameState, Impact, Kind, Snapshot, SpellKind, SpellLoadout, WorldView } from '../types';
import { cellCentres, cellSize, createActive } from './activePiece';
import { activeOutlines, overlaps, rectOutline, sweepDown } from './collision';
import { COMMANDS, type CommandTarget } from './commands';
import { GiantSpell } from './giantSpell';
import { SpellBook, SpellSlots, type SpellTarget } from './spells';
import type { PieceRandomizer } from './randomizer';
import { bottom, calmTime, hasSettled, highestPoint, isDefeat, isHoldingTarget, isLost, isVictory, towerHeight, type Piece } from './rules';
import { Ready, type Outcome, type SimulationContext, type SimulationState } from './states';
import { TreeMagic, type Bond } from './treeMagic';

/** Rules only: no rendering, DOM, input or physics engine. */
export class Simulation implements WorldView {
  readonly pieces: Piece[] = [];
  active: Active | null = null;
  next: Kind;
  impact: Impact | null = null;
  /** Successful casts, for the mage's effects. Tree magic counts only when its bolt has a piece to strike. */
  treeCasts = 0;
  giantCasts = 0;
  private current: SimulationState = new Ready();
  private falling: Piece | null = null;
  private time = 0; private hold = 0; private lost = 0; private placed = 0; private height = 0; private blocks = 0;
  private lostThisStep = false;
  private softDrop = false;
  /** Pieces still to turn to stone, lowest first. */
  private petrifyQueue: Piece[] = [];
  private petrifyClock = 0;
  private readonly platform: ReturnType<typeof rectOutline>;
  private readonly magic: TreeMagic;
  private readonly giant = new GiantSpell();
  private readonly spellTarget: SpellTarget;
  private readonly context: SimulationContext = {
    spawn: () => this.spawn(),
    execute: command => this.execute(command),
    advance: dt => this.advance(dt),
    petrify: dt => this.petrify(dt),
    transition: next => { this.current = next; },
  };
  private readonly target: CommandTarget = {
    steer: change => this.steer(change),
    hardDrop: () => { if (this.active) {this.active.hardDrop = true;} },
    softDrop: () => { this.softDrop = true; },
    castSlot: slot => this.slots.use(slot, kind => this.casters[kind]()),
  };
  /** How each spell is cast; false when it cannot be right now. */
  private readonly casters: Record<SpellKind, () => boolean> = {
    ROOT: () => {
      if (this.spells.giantActive) {return false;}
      this.magic.cast(this.active);
      if (this.active) {this.treeCasts++;}
      return true;
    },
    ENLARGE: () => {
      if (!this.spells.castGiant()) {return false;}
      this.giantCasts++;
      return true;
    },
  };

  /** Simulations of one match share a `SpellBook`; on its own, a simulation has one to itself. */
  constructor(private physics: PhysicsWorld, private randomizer: PieceRandomizer, private spells = new SpellBook(), private slots = new SpellSlots()) {
    const inPlay = () => this.state !== 'VICTORY' && this.state !== 'GAME_OVER';
    const vinesPending = () => this.magic.pending > 0;
    const giantPending = () => this.giant.pending > 0;
    this.spellTarget = {
      get inPlay() { return inPlay(); },
      get vinesPending() { return vinesPending(); },
      get giantPending() { return giantPending(); },
      receiveGiant: () => this.giant.cast(this.active),
    };
    spells.join(this.spellTarget);
    const width = G.platformCells * G.cell, thickness = G.cell * 1.25;
    physics.addPlatform(G.boardWidth / 2, G.platformY + thickness / 2, width, thickness);
    this.platform = rectOutline((G.boardWidth - width) / 2, G.platformY, width, thickness);
    this.magic = new TreeMagic(physics);
    this.next = randomizer.next();
  }

  get state(): GameState { return this.current.name; }
  get bonds(): readonly Bond[] { return this.magic.bonds; }
  get nextHasVines() { return this.magic.pending > 0; }
  get petrifying() { return this.petrifyQueue.length > 0; }
  get loadout(): SpellLoadout { return this.slots.loadout; }

  /** Advance exactly one fixed step. */
  step() {
    this.current.step(this.context, P.step / 1000);
    this.softDrop = false;
  }
  dispatch(command: Command) { this.current.dispatch(this.context, command); }
  togglePause() { this.current.togglePause(this.context); }
  /** For spells earned during play. False if this tower is done or has no room for it. */
  grantSpell(kind: SpellKind): boolean { return this.spellTarget.inPlay && this.slots.grant(kind); }
  /** Drops the unused spells. */
  clearSpells() { this.slots.clear(); }
  /** The player is gone: their spells go, and spells in force stop waiting for this tower. */
  retire() {
    this.clearSpells();
    this.spells.leave(this.spellTarget);
  }

  snapshot(): Snapshot {
    // Several pieces can fall in one step, more than there were lives left.
    return { state: this.state, height: this.height, lives: Math.max(0, G.maxLost - this.lost), placed: this.placed, time: this.time, next: this.next, hold: this.hold,
      vines: this.magic.pending + (this.active?.treeMagic ? 1 : 0),
      giants: this.giant.pending + (this.active?.giant ? 1 : 0) };
  }

  private spawn() {
    this.active = createActive(this.next, G.boardWidth / 2, highestPoint(this.pieces) - G.spawnGap * G.cell);
    this.next = this.randomizer.next();
    this.active.treeMagic = this.magic.claim();
    this.giant.apply(this.active);
  }

  private execute(command: Command) {
    COMMANDS[command](this.target);
  }

  private release(active: Active) {
    const body = this.physics.addPiece(cellCentres(active), cellSize(active));
    const magic = active.treeMagic;
    this.falling = { blockId: ++this.blocks, kind: active.kind, body, age: 0, calm: 0, landed: false,
      hasTreeMagic: magic, hasVines: magic, vineGrowth: magic ? Math.max(0, active.vineGrowth) : 1, vineSource: null, stone: false, connectedBlocks: [],
      get rigidGroupId() { return body.groupId; } };
    this.pieces.push(this.falling);
    this.active = null;
  }

  private advance(dt: number): Outcome | null {
    this.time += dt;
    this.physics.step(P.step);
    this.updatePieces(dt);
    this.fallActive(dt);
    if (isDefeat(this.lost)) {return this.finish('GAME_OVER');}
    this.settleFalling();
    this.magic.bindTouching(this.pieces);
    this.magic.grow(this.pieces, this.active, dt);
    this.updateProgress(dt);
    if (isVictory(this.hold)) {return this.finish('VICTORY');}
    if (!this.active && !this.falling) {this.spawn();}
    return null;
  }

  /** The piece in hand is moved here, outside the physics world, so gravity never speeds it up or presses it into the tower. */
  private fallActive(dt: number) {
    const active = this.active;
    if (!active) {return;}
    let speed: number;
    if (active.hardDrop) {speed = G.hardDropSpeed;}
    else {speed = this.softDrop ? G.softDropSpeed : G.activeFallSpeed;}
    const squares = activeOutlines(active);
    const { distance, contact } = sweepDown(squares, this.obstacles(), speed * dt);
    active.y += distance;
    if (contact) {this.impact = { id: (this.impact?.id ?? 0) + 1, speed, ...contact };}
    // Nothing can catch a piece that has passed the platform: physics takes it into the water.
    else if (Math.min(...squares.map(s => s[0].y)) + distance <= this.platform[2].y) {return;}
    this.release(active);
  }

  private steer(change: (active: Active) => void) {
    const active = this.active;
    if (!active || active.hardDrop) {return;}
    const moved = { ...active };
    change(moved);
    if (!overlaps(activeOutlines(moved), this.obstacles())) {Object.assign(active, moved);}
  }

  private obstacles() {
    return [this.platform, ...this.pieces.flatMap(p => p.body.outlines())];
  }

  private updatePieces(dt: number) {
    for (const p of [...this.pieces]) {
      p.age += dt;
      p.body.capFallSpeed(P.maxSpeed);
      if (isLost(p)) {this.discard(p);}
      else {p.calm = calmTime(p, dt);}
    }
  }

  /** Removes a fallen piece, so it is counted once. */
  private discard(p: Piece) {
    p.body.remove();
    this.pieces.splice(this.pieces.indexOf(p), 1);
    this.magic.forget(p);
    if (p.landed) {this.placed--;}
    if (p === this.falling) {this.falling = null;}
    this.lost++;
    // A piece falling off means the tower was not stable: the countdown starts over.
    this.lostThisStep = true;
  }

  private settleFalling() {
    const f = this.falling;
    if (!f || !hasSettled(f)) {return;}
    f.landed = true;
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
    this.clearSpells();
    if (outcome === 'GAME_OVER') {this.petrifyQueue = [...this.pieces].sort((a, b) => bottom(b) - bottom(a));}
    return outcome;
  }

  private petrify(dt: number) {
    if (!this.petrifying) {return;}
    this.petrifyClock += dt;
    // Tolerance keeps summed steps from slipping one step late.
    if (this.petrifyClock < G.petrifyInterval - 1e-9) {return;}
    this.petrifyClock = 0;
    this.petrifyQueue.shift()!.stone = true;
  }
}
