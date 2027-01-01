import { describe, expect, it } from 'vitest';
import { GAME as G } from '../../../src/game/config';
import { MatterWorld } from '../../../src/game/physics/MatterWorld';
import { activeOutlines, rectOutline, sweepDown } from '../../../src/game/core/collision';
import { pose } from '../../../src/game/core/pose';
import { SevenBag, seededRandom } from '../../../src/game/core/randomizer';
import type { Piece } from '../../../src/game/core/rules';
import { Simulation } from '../../../src/game/core/simulation';
import { SpellBook, SpellSlots } from '../../../src/game/core/spells';

/** Always deals Q tree magic and E the giant spell. */
const rootAndEnlarge = () => new SpellSlots(() => 0);

function startSimulation(slots = rootAndEnlarge()) {
  const simulation = new Simulation(new MatterWorld(), new SevenBag(seededRandom(42)), new SpellBook(), slots);
  for (let i = 0; i < 60 && !simulation.active; i++) {simulation.step();}
  if (!simulation.active) {throw new Error('Expected an active piece after the ready countdown');}
  return simulation;
}

describe('active piece falling', () => {
  it('falls continuously and faster while soft drop is held', () => {
    const normal = startSimulation(), accelerated = startSimulation();
    const normalStart = normal.active!.y, acceleratedStart = accelerated.active!.y;

    for (let i = 0; i < 10; i++) {
      normal.step();
      accelerated.dispatch('SOFT_DROP');
      accelerated.step();
    }

    expect(normal.active!.y).toBeCloseTo(normalStart + G.activeFallSpeed / 6);
    expect(accelerated.active!.y).toBeCloseTo(acceleratedStart + G.softDropSpeed / 6);
  });

  it('releases the active piece automatically when it reaches the platform', () => {
    const simulation = startSimulation();
    const active = simulation.active!;
    const lowestCell = Math.max(...active.cells.map(([, y]) => y + 1));
    active.y = G.platformY - lowestCell * G.cell - 0.01;

    simulation.step();

    expect(simulation.active).toBeNull();
  });

  it('hard drops visibly, ignoring steering, and records one impact where it lands', () => {
    const simulation = startSimulation();
    const active = simulation.active!;
    const startX = active.x, startY = active.y;

    simulation.dispatch('DROP_PIECE');
    simulation.step();
    expect(active.y).toBeCloseTo(startY + G.hardDropSpeed / 60);
    simulation.dispatch('MOVE_LEFT');
    expect(active.x).toBe(startX);

    for (let i = 0; i < 60 && simulation.active; i++) {simulation.step();}
    expect(simulation.impact).toMatchObject({ id: 1, speed: G.hardDropSpeed });
    expect(simulation.impact!.y).toBeCloseTo(G.platformY);
    for (let i = 0; i < 90; i++) {simulation.step();}
    expect(simulation.impact!.id).toBe(1);
    expect(Math.max(...simulation.pieces[0].body.outlines().flat().map(v => v.y))).toBeCloseTo(G.platformY, 0);
  });

  it('blocks a move that would push the piece into the tower', () => {
    const simulation = startSimulation();
    simulation.dispatch('DROP_PIECE');
    for (let i = 0; i < 180 && (simulation.pieces.length < 1 || !simulation.active); i++) {simulation.step();}
    const tower = simulation.pieces[0].body.outlines().flat();
    const right = Math.max(...tower.map(v => v.x)), top = Math.min(...tower.map(v => v.y));
    const active = simulation.active!;
    // Beside the tower, level with its top row and just clear of it.
    active.x = right - Math.min(...active.cells.map(([x]) => x)) * G.cell;
    active.y = top - Math.min(...active.cells.map(([, y]) => y)) * G.cell;
    const x = active.x;

    simulation.dispatch('MOVE_LEFT');

    expect(active.x).toBe(x);
  });

  it('lets a piece that misses the platform fall off and be lost', () => {
    const simulation = startSimulation();
    simulation.active!.x = G.boardWidth;
    simulation.dispatch('DROP_PIECE');

    for (let i = 0; i < 180 && simulation.snapshot().lives === G.maxLost; i++) {simulation.step();}

    expect(simulation.snapshot().lives).toBe(G.maxLost - 1);
    expect(simulation.impact).toBeNull();
  });
});

describe('running out of lives', () => {
  const fallenPiece = () => ({
    body: { y: 1e4, remove() {}, capFallSpeed() {}, outlines: () => [] }, age: 0, landed: false,
  }) as unknown as Piece;

  it('counts every piece that falls at once, stopping at no lives', () => {
    const simulation = startSimulation();
    simulation.pieces.push(fallenPiece(), fallenPiece(), fallenPiece(), fallenPiece());

    simulation.step();

    expect(simulation.snapshot()).toMatchObject({ lives: 0, state: 'GAME_OVER' });
    expect(simulation.active).toBeNull();
  });

  it('turns the frozen tower to stone one piece at a time, lowest first', () => {
    const simulation = startSimulation();
    for (let n = 0; n < 2; n++) {
      simulation.dispatch('DROP_PIECE');
      for (let i = 0; i < 180 && (simulation.pieces.length <= n || !simulation.active); i++) {simulation.step();}
    }
    const [lower, upper] = simulation.pieces;
    simulation.pieces.push(fallenPiece(), fallenPiece(), fallenPiece());
    simulation.step();
    const frozen = simulation.pieces.map(p => p.body.outlines());
    const stoneAfter = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds * 60); i++) {simulation.step();}
      return [lower.stone, upper.stone];
    };

    expect(stoneAfter(G.petrifyInterval - 1 / 60)).toEqual([false, false]);
    expect(stoneAfter(1 / 60)).toEqual([true, false]);
    expect(stoneAfter(G.petrifyInterval)).toEqual([true, true]);
    expect(simulation.petrifying).toBe(false);
    expect(simulation.pieces.map(p => p.body.outlines())).toEqual(frozen);
  });
});

describe('giant spell', () => {
  const bounds = (squares: { x: number; y: number }[][]) => {
    const xs = squares.flat().map(v => v.x), ys = squares.flat().map(v => v.y);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    return { width: right - left, height: bottom - top, centre: (left + right) / 2, bottom };
  };
  const nextPiece = (simulation: Simulation) => {
    simulation.dispatch('DROP_PIECE');
    for (let i = 0; i < 600 && (simulation.active?.hardDrop ?? true); i++) {simulation.step();}
    return simulation.active!;
  };
  const pair = () => {
    const spells = new SpellBook();
    const make = () => new Simulation(new MatterWorld(), new SevenBag(seededRandom(42)), spells, rootAndEnlarge());
    const a = make(), b = make();
    for (const s of [a, b]) {for (let i = 0; i < 60 && !s.active; i++) {s.step();}}
    return { a, b };
  };

  it('doubles the piece in hand about its bottom edge, then exactly two more', () => {
    const simulation = startSimulation();
    const before = bounds(activeOutlines(simulation.active!));

    simulation.dispatch('CAST_SLOT_E');
    const after = bounds(activeOutlines(simulation.active!));
    expect(after).toEqual({ width: before.width * 2, height: before.height * 2, centre: before.centre, bottom: before.bottom });

    const giant = [simulation.active!.giant, nextPiece(simulation).giant, nextPiece(simulation).giant, nextPiece(simulation).giant];
    expect(giant).toEqual([true, true, true, false]);
    // The placed piece stays large: squares of twice the side, so four times the area and mass.
    expect(pose(simulation.pieces[0].body.outlines()).size).toBe(G.cell * 2);
  });

  it('reaches every tower of the match and does not stack', () => {
    const { a, b } = pair();

    a.dispatch('CAST_SLOT_E');
    nextPiece(b);
    b.dispatch('CAST_SLOT_E');

    expect([a.snapshot().giants, b.snapshot().giants]).toEqual([3, 2]);
    expect([a.giantCasts, b.giantCasts]).toEqual([1, 0]);
    // Only the cast that succeeded used up its spell.
    expect([a.loadout.E, b.loadout.E]).toEqual([null, 'ENLARGE']);
  });

  it('locks Q for everyone until the last tower has had its pieces, or its player leaves', () => {
    const { a, b } = pair();
    a.dispatch('CAST_SLOT_E');
    nextPiece(a);
    nextPiece(a);

    a.dispatch('CAST_SLOT_Q');
    expect(a.snapshot().vines).toBe(0);
    expect(a.loadout.Q).toBe('ROOT');

    b.retire();
    a.dispatch('CAST_SLOT_Q');
    expect(a.snapshot().vines).toBe(3);
    expect(a.loadout.Q).toBeNull();
  });

  it('cannot be cast while any tower still has vine pieces to come', () => {
    const { a, b } = pair();
    b.dispatch('CAST_SLOT_Q');

    a.dispatch('CAST_SLOT_E');
    expect(a.snapshot().giants).toBe(0);

    nextPiece(b);
    nextPiece(b);
    a.dispatch('CAST_SLOT_E');
    expect(a.snapshot().giants).toBe(3);
  });
});

describe('spell slots', () => {
  it('deals two different spells in random order', () => {
    expect(new SpellSlots(() => 0).loadout).toEqual({ Q: 'ROOT', E: 'ENLARGE' });
    expect(new SpellSlots(() => 0.99).loadout).toEqual({ Q: 'ENLARGE', E: 'ROOT' });
  });

  it('casts whichever spell the key holds, once', () => {
    const simulation = startSimulation(new SpellSlots(() => 0.99));

    simulation.dispatch('CAST_SLOT_Q');
    expect(simulation.loadout).toEqual({ Q: null, E: 'ROOT' });
    expect(simulation.snapshot()).toMatchObject({ giants: 3, vines: 0 });

    simulation.dispatch('CAST_SLOT_Q');
    expect(simulation.giantCasts).toBe(1);
    expect(simulation.loadout.E).toBe('ROOT');
  });

  it('grants into an empty slot, Q before E, never a second copy', () => {
    const simulation = startSimulation();
    expect(simulation.grantSpell('ROOT')).toBe(false);
    simulation.clearSpells();

    expect(simulation.grantSpell('ENLARGE')).toBe(true);
    expect(simulation.grantSpell('ENLARGE')).toBe(false);
    expect(simulation.grantSpell('ROOT')).toBe(true);
    expect(simulation.loadout).toEqual({ Q: 'ENLARGE', E: 'ROOT' });
  });

  it('drops unused spells when the tower is out, and grants no more', () => {
    const simulation = startSimulation();
    const fallen = { body: { y: 1e4, remove() {}, capFallSpeed() {}, outlines: () => [] }, age: 0, landed: false } as unknown as Piece;
    simulation.pieces.push(fallen, { ...fallen }, { ...fallen });

    simulation.step();

    expect(simulation.loadout).toEqual({ Q: null, E: null });
    expect(simulation.grantSpell('ROOT')).toBe(false);
  });
});

describe('sweepDown', () => {
  it('stops on the slanted face of a tilted square, not on its bounding box', () => {
    const tilted = [{ x: 16, y: 40 }, { x: 32, y: 56 }, { x: 16, y: 72 }, { x: 0, y: 56 }];
    const { distance, contact } = sweepDown([rectOutline(20, 0, 16, 16)], [tilted], 100);

    expect(distance).toBeCloseTo(28);
    expect(contact!.y).toBeCloseTo(44);
  });

  it('lands on the nearest surface even when the step is far longer than it is thick', () => {
    const { distance } = sweepDown([rectOutline(0, 0, 16, 16)], [rectOutline(0, 50, 16, 1), rectOutline(0, 80, 16, 16)], 500);

    expect(distance).toBe(34);
  });
});
