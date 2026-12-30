import { describe, expect, it } from 'vitest';
import { GAME, PHYSICS } from '../config';
import { hasSettled } from '../core/rules';
import type { Piece } from '../core/rules';
import { MatterWorld } from './MatterWorld';

describe('MatterWorld landing stability', () => {
  it('stops a settled square without repeated vertical movement', () => {
    const world = new MatterWorld();
    world.addPlatform(GAME.boardWidth / 2, GAME.platformY + 8, GAME.platformCells * GAME.cell, 16);

    const piece = world.addPiece([{ x: GAME.boardWidth / 2, y: GAME.platformY - 8 }], GAME.cell);
    for (let frame = 0; frame < 180; frame++) world.step(PHYSICS.step);

    const settledY = piece.y;
    for (let frame = 0; frame < 120; frame++) world.step(PHYSICS.step);

    piece.sleep();

    expect(Math.abs(piece.y - settledY)).toBeLessThan(0.25);
    expect(piece.speed()).toBeLessThan(PHYSICS.settleSpeed);
    expect(piece.spin()).toBeLessThan(PHYSICS.settleSpin);
    expect(piece.isSleeping()).toBe(true);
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
