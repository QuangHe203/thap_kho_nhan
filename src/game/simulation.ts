import Matter from 'matter-js';
import { GAME as G, PHYSICS as P } from './config';
import { SHAPES, type Cell, type Command, type GameState, type Kind, type Snapshot } from './types';
const { Engine, Bodies, Body, Composite } = Matter;

export interface Piece { kind: Kind; body: Matter.Body; age: number; calm: number; landed: boolean; }
export interface Active { kind: Kind; cells: Cell[]; x: number; y: number; }

/** Rules and physics only: no rendering, DOM or input. */
export class Simulation {
  private engine = Engine.create({ positionIterations: P.positionIterations, velocityIterations: P.velocityIterations });
  readonly platform = Bodies.rectangle(G.width / 2, G.platformY + 20, G.platformCells * G.cell, 40,
    { isStatic: true, friction: P.friction, frictionStatic: P.frictionStatic });
  pieces: Piece[] = [];
  active: Active | null = null;
  state: GameState = 'READY';
  private bag: Kind[] = [];
  private next: Kind;
  private falling: Piece | null = null;
  private ready = G.readyTime;
  private time = 0; private hold = 0; private lost = 0; private placed = 0; private height = 0;

  constructor(private random: () => number = Math.random) {
    this.engine.gravity.y = P.gravity;
    Composite.add(this.engine.world, this.platform);
    this.next = this.draw();
  }

  /** 7-bag: every shape appears once in each group of seven. */
  private draw(): Kind {
    if (!this.bag.length) {
      this.bag = Object.keys(SHAPES) as Kind[];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop()!;
  }

  private top(p: Piece) { return Math.min(...p.body.parts.slice(1).flatMap(part => part.vertices.map(v => v.y))); }

  private spawn() {
    const highest = Math.min(G.platformY, ...this.pieces.map(p => this.top(p)));
    this.active = { kind: this.next, cells: SHAPES[this.next].map(c => [...c] as Cell), x: G.width / 2, y: highest - G.spawnGap * G.cell };
    this.next = this.draw();
  }

  togglePause() {
    if (this.state === 'PLAYING') {this.state = 'PAUSED';}
    else if (this.state === 'PAUSED') {this.state = 'PLAYING';}
  }

  dispatch(command: Command) {
    const a = this.active;
    if (this.state !== 'PLAYING' || !a) {return;}
    if (command === 'DROP_PIECE') {return this.drop(a);}
    if (command === 'MOVE_LEFT') {a.x -= G.moveStep;}
    else if (command === 'MOVE_RIGHT') {a.x += G.moveStep;}
    else {
      const cw = command === 'ROTATE_CLOCKWISE';
      // Rotate each cell's centre, then convert back to its top-left corner.
      a.cells = a.cells.map(([x, y]) => cw ? [-y - 1, x] : [y, -x - 1]);
    }
    a.x = Math.max(G.cell * 3, Math.min(G.width - G.cell * 3, a.x));
  }

  private drop(a: Active) {
    const material = { friction: P.friction, frictionStatic: P.frictionStatic, restitution: P.restitution, density: P.density };
    const parts = a.cells.map(([x, y]) => Bodies.rectangle(a.x + (x + 0.5) * G.cell, a.y + (y + 0.5) * G.cell, G.cell, G.cell, material));
    const body = Body.create({ parts, ...material, frictionAir: P.frictionAir });
    Composite.add(this.engine.world, body);
    this.falling = { kind: a.kind, body, age: 0, calm: 0, landed: false };
    this.pieces.push(this.falling);
    this.active = null;
  }

  private isCalm(p: Piece) { return Body.getSpeed(p.body) < P.settleSpeed && Body.getAngularSpeed(p.body) < P.settleSpin; }

  /** Advance exactly one fixed step. */
  step() {
    const dt = P.step / 1000;
    if (this.state === 'READY') {
      if ((this.ready -= dt) <= 0) { this.state = 'PLAYING'; this.spawn(); }
      return;
    }
    if (this.state !== 'PLAYING') {return;}
    this.time += dt;
    Engine.update(this.engine, P.step);

    for (const p of [...this.pieces]) {
      p.age += dt;
      const v = Body.getVelocity(p.body);
      if (v.y > P.maxSpeed) {Body.setVelocity(p.body, { x: v.x, y: P.maxSpeed });}
      if (p.body.position.y > G.platformY + 160) { // lost: removed, so counted once
        Composite.remove(this.engine.world, p.body);
        this.pieces.splice(this.pieces.indexOf(p), 1);
        if (p.landed) {this.placed--;}
        if (p === this.falling) {this.falling = null;}
        this.lost++;
        continue;
      }
      p.calm = p.age > 0.3 && this.isCalm(p) ? p.calm + dt : 0;
    }
    if (this.lost >= G.maxLost) { this.state = 'GAME_OVER'; this.active = null; return; }

    const f = this.falling;
    if (f && (f.calm >= P.settleTime || f.age >= P.spawnTimeout)) { f.landed = true; this.placed++; this.falling = null; }

    const tower = this.pieces.filter(p => p.landed);
    this.height = Math.max(0, ...tower.map(p => (G.platformY - this.top(p)) / G.cell));
    // Small tolerance for solver overlap.
    const reached = this.height >= G.targetHeight - 0.15 && tower.every(p => this.isCalm(p));
    this.hold = reached ? this.hold + dt : 0;
    if (this.hold >= G.holdToWin) { this.state = 'VICTORY'; this.active = null; return; }

    if (!this.active && !this.falling) {this.spawn();}
  }

  snapshot(): Snapshot {
    return { state: this.state, height: this.height, lives: G.maxLost - this.lost, placed: this.placed, time: this.time, next: this.next, hold: this.hold, vines: 0, giants: 0 };
  }
}
