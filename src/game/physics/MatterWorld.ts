import Matter from 'matter-js';
import { PHYSICS as P } from '../config';
import type { Point } from '../types';
import type { PhysicsWorld, PieceBody } from './PhysicsWorld';
const { Engine, Bodies, Body, Composite, Sleeping } = Matter;

const MATERIAL = { friction: P.friction, frictionStatic: P.frictionStatic, restitution: P.restitution, density: P.density, slop: P.slop };

/** One Matter.js compound body holding the squares of every piece in it. */
class RigidGroup {
  readonly members = new Set<MatterPiece>();
  constructor(readonly id: number, public body: Matter.Body) {}
}

class MatterPiece implements PieceBody {
  removed = false;
  constructor(private world: MatterWorld, readonly parts: Matter.Body[], public group: RigidGroup) {}
  get groupId() { return this.group.id; }
  get y() { return this.parts.reduce((sum, part) => sum + part.position.y, 0) / this.parts.length; }
  outlines(): Point[][] { return this.parts.map(part => part.vertices); }
  speed() { return Body.getSpeed(this.group.body); }
  spin() { return Body.getAngularSpeed(this.group.body); }
  sleep() { Sleeping.set(this.group.body, true); }
  isSleeping() { return this.group.body.isSleeping; }
  capFallSpeed(max: number) {
    const body = this.group.body, v = Body.getVelocity(body);
    if (v.y > max) Body.setVelocity(body, { x: v.x, y: max });
  }
  /** The group's body leaves the world once all its pieces are removed. */
  remove() {
    if (this.removed) return;
    this.removed = true;
    this.group.members.delete(this);
    if (this.group.members.size === 0) this.world.removeGroup(this.group);
  }
}

/** The only module that knows about Matter.js. */
export class MatterWorld implements PhysicsWorld {
  private engine = Engine.create({
    positionIterations: P.positionIterations,
    velocityIterations: P.velocityIterations,
    enableSleeping: true,
  });
  private owners = new Map<Matter.Body, MatterPiece>();
  private groups = 0;

  constructor() { this.engine.gravity.y = P.gravity; }

  addPlatform(centreX: number, centreY: number, width: number, height: number) {
    Composite.add(this.engine.world, Bodies.rectangle(centreX, centreY, width, height,
      { isStatic: true, friction: P.friction, frictionStatic: P.frictionStatic, slop: P.slop }));
  }

  addPiece(centres: Point[], size: number): PieceBody {
    const parts = centres.map(({ x, y }) => Bodies.rectangle(x, y, size, size, MATERIAL));
    const group = new RigidGroup(++this.groups, this.compound(parts));
    const piece = new MatterPiece(this, parts, group);
    group.members.add(piece);
    parts.forEach(part => this.owners.set(part, piece));
    return piece;
  }

  step(ms: number) { Engine.update(this.engine, ms); }

  contacts(): [PieceBody, PieceBody][] {
    const found: [PieceBody, PieceBody][] = [];
    for (const pair of this.engine.pairs.list as Matter.Pair[]) {
      if (!pair.isActive) continue;
      const a = this.owners.get(pair.bodyA), b = this.owners.get(pair.bodyB);
      if (a && b && a !== b && !a.removed && !b.removed) found.push([a, b]);
    }
    return found;
  }

  bind(a: PieceBody, b: PieceBody) {
    const keep = (a as MatterPiece).group, other = (b as MatterPiece).group;
    if (keep === other) return;
    const old = [keep.body, other.body];
    const mass = old.reduce((sum, body) => sum + body.mass, 0);
    const velocity = old.reduce((sum, body) => {
      const v = Body.getVelocity(body);
      return { x: sum.x + v.x * body.mass / mass, y: sum.y + v.y * body.mass / mass };
    }, { x: 0, y: 0 });
    const olds = old.map(body => ({
      position: { ...body.position }, velocity: Body.getVelocity(body),
      spin: Body.getAngularVelocity(body), mass: body.mass, inertia: body.inertia,
    }));

    old.forEach(body => Composite.remove(this.engine.world, body));
    // The squares keep their world-space vertices, so nothing moves or turns when merged.
    keep.body = this.compound(old.flatMap(body => body.parts.slice(1)));
    const centre = keep.body.position;
    // Angular momentum about the new centre, including each group's motion around it.
    const momentum = olds.reduce((sum, o) => {
      const rx = o.position.x - centre.x, ry = o.position.y - centre.y;
      const vx = o.velocity.x - velocity.x, vy = o.velocity.y - velocity.y;
      return sum + o.inertia * o.spin + INERTIA_SCALE * o.mass * (rx * vy - ry * vx);
    }, 0);
    Body.setVelocity(keep.body, velocity);
    Body.setAngularVelocity(keep.body, momentum / keep.body.inertia);
    for (const piece of other.members) {
      piece.group = keep;
      keep.members.add(piece);
    }
    this.refreshPairParents();
  }

  /**
   * Matter reuses cached collisions for touching parts without refreshing their parents, so
   * after a merge they would keep pushing the removed bodies and the new one sinks through.
   */
  private refreshPairParents() {
    for (const pair of this.engine.pairs.list as Matter.Pair[]) {
      const collision = pair.collision as Matter.Collision & { parentA: Matter.Body; parentB: Matter.Body };
      collision.parentA = collision.bodyA.parent;
      collision.parentB = collision.bodyB.parent;
    }
  }

  removeGroup(group: RigidGroup) {
    Composite.remove(this.engine.world, group.body);
    group.body.parts.slice(1).forEach(part => this.owners.delete(part));
  }

  private compound(parts: Matter.Body[]) {
    // Matter adopts the array and inserts the parent body into it, so hand it a copy.
    const body = Body.create({
      parts: [...parts],
      ...MATERIAL,
      frictionAir: P.frictionAir,
      sleepThreshold: P.sleepThreshold,
    });
    Body.setInertia(body, compoundInertia(body));
    Composite.add(this.engine.world, body);
    return body;
  }
}

/** Matter scales every body's true inertia by this factor for solver stability. */
const INERTIA_SCALE = 4;

/**
 * Matter sums only the parts' own inertia, leaving out the parallel-axis term, so a big
 * merged group would turn as easily as a single square.
 */
function compoundInertia(body: Matter.Body) {
  return body.parts.slice(1).reduce((sum, part) => {
    const dx = part.position.x - body.position.x, dy = part.position.y - body.position.y;
    return sum + part.inertia + INERTIA_SCALE * part.mass * (dx * dx + dy * dy);
  }, 0);
}