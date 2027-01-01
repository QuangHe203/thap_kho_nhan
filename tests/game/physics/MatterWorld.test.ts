import { describe, expect, it } from 'vitest';
import { GAME, PHYSICS } from '../../../src/game/config';
import { hasSettled } from '../../../src/game/core/rules';
import type { Piece } from '../../../src/game/core/rules';
import { MatterWorld } from '../../../src/game/physics/MatterWorld';
import type { PieceBody } from '../../../src/game/physics/PhysicsWorld';

describe('MatterWorld landing stability', () => {
  const C = GAME.cell, top = GAME.platformY;
  const platformLeft = (GAME.boardWidth - GAME.platformCells * C) / 2;
  const make = () => {
    const world = new MatterWorld();
    world.addPlatform(GAME.boardWidth / 2, top + 8, GAME.platformCells * C, 16);
    return world;
  };
  const run = (world: MatterWorld, steps: number) => { for (let i = 0; i < steps; i++) {world.step(PHYSICS.step);} };
  const tilt = (piece: PieceBody) => {
    const [a, b] = piece.outlines()[0];
    return Math.abs(Math.atan2(b.y - a.y, b.x - a.x));
  };
  /** A horizontal I piece whose centre of mass is `beyond` px past the platform's left edge. */
  const overhang = (world: MatterWorld, beyond: number) =>
    world.addPiece([0, 1, 2, 3].map(i => ({ x: platformLeft - beyond + (i - 1.5) * C, y: top - C / 2 })), C);
  const block = (x: number, bottom: number) =>
    [[-0.5, -0.5], [0.5, -0.5], [-0.5, -1.5], [0.5, -1.5]].map(([dx, dy]) => ({ x: x + dx * C, y: bottom + dy * C }));

  it('stops a settled square without repeated vertical movement', () => {
    const world = make();
    const piece = world.addPiece([{ x: GAME.boardWidth / 2, y: top - 8 }], C);
    run(world, 180);
    const settledY = piece.y;
    run(world, 120);

    expect(Math.abs(piece.y - settledY)).toBeLessThan(0.25);
    expect(piece.speed()).toBeLessThan(PHYSICS.settleSpeed);
    expect(piece.spin()).toBeLessThan(PHYSICS.settleSpin);
  });

  it('keeps a mostly supported overhang standing and slowly tips a barely unbalanced one', () => {
    const balanced = make(), unbalanced = make();
    const stays = overhang(balanced, -2), tips = overhang(unbalanced, 1);
    run(balanced, 600);
    run(unbalanced, 600);

    expect(tilt(stays)).toBeLessThan(0.01);
    expect(tips.y).toBeGreaterThan(GAME.islandY);
  });

  it('tips a resting piece when weight is added to its overhanging end', () => {
    const world = make();
    const base = overhang(world, -6);
    run(world, 180);
    for (let level = 1; level <= 2; level++)
      {world.addPiece([{ x: platformLeft + 6 - 1.5 * C, y: top - C / 2 - level * C }], C);}
    run(world, 600);

    expect(base.y).toBeGreaterThan(GAME.islandY);
  });

  it('keeps a slightly staggered tower standing for a minute', () => {
    const world = make();
    const tower = Array.from({ length: 8 }, (_, i) => {
      const x = GAME.boardWidth / 2 + (i % 2 ? 4 : -4);
      const piece = world.addPiece(block(x, top - 2 * C * i), C);
      run(world, 90);
      return { piece, x };
    });
    run(world, 3600);

    for (const { piece, x } of tower) {
      const centreX = piece.outlines().flat().reduce((sum, v) => sum + v.x, 0) / 16;
      expect(Math.abs(centreX - x)).toBeLessThan(1.5);
    }
  });

  it('does not mark an unstable timeout piece as landed', () => {
    const unstablePiece = { age: PHYSICS.spawnTimeout, calm: 0 } as Piece;
    expect(hasSettled(unstablePiece)).toBe(false);
  });
});

describe('MatterWorld bound groups', () => {
  /** Matter's inertia (scaled by 4) of a solid w×h rectangle. */
  const rectInertia = (mass: number, w: number, h: number) => 4 * mass * (w * w + h * h) / 12;
  const row = (y: number) => [0, 1, 2, 3].map(i => ({ x: 100 + i * GAME.cell, y }));
  const groupBody = (piece: unknown) => (piece as { group: { body: { mass: number; inertia: number } } }).group.body;

  it('resists turning like one solid block once pieces are bound', () => {
    const world = new MatterWorld();
    const a = world.addPiece(row(100), GAME.cell), b = world.addPiece(row(100 + GAME.cell), GAME.cell);
    const single = groupBody(a);
    expect(single.inertia).toBeCloseTo(rectInertia(single.mass, 4 * GAME.cell, GAME.cell), 0);

    world.bind(a, b);
    const merged = groupBody(a);
    expect(merged.mass).toBeCloseTo(2 * single.mass);
    expect(merged.inertia).toBeCloseTo(rectInertia(merged.mass, 4 * GAME.cell, 2 * GAME.cell), 0);
  });
});
