import { describe, expect, it } from 'vitest';
import type { GameState } from '../src/game/types';
import { RESULT_MS, SLOT_TIMEOUT_MS, type TowerFrame } from '../src/net/protocol';
import { Room } from './room';
import type { MatchTower } from './tower';

class FakeTower implements MatchTower {
  state: GameState = 'PLAYING';
  frozen = false;
  constructor(readonly playerId: string, readonly name: string) {}
  get live() { return !this.frozen && this.state === 'PLAYING'; }
  freeze() { this.frozen = true; }
  input() {}
  step() {}
  frame() { return { playerId: this.playerId } as TowerFrame; }
}

function setup() {
  let time = 0;
  const towers: FakeTower[] = [];
  const room = new Room({
    now: () => time,
    createTower: owner => { const t = new FakeTower(owner.playerId, owner.name); towers.push(t); return t; },
  });
  return { room, towers, advance: (ms: number) => { time += ms; room.step(); } };
}
const status = (room: Room, id: string) => room.view().players.find(p => p.id === id)?.status;

describe('Room', () => {
  it('takes four players and rejects a fifth', () => {
    const { room } = setup();
    const joined = [room.join(), room.join(), room.join(), room.join()];
    expect(joined.every(Boolean)).toBe(true);
    expect(room.view().players.map(p => p.slot)).toEqual([0, 1, 2, 3]);
    expect(room.join()).toBeNull();
  });

  it('starts once every player is ready, with one tower per player in slot order', () => {
    const { room, towers } = setup();
    const a = room.join()!, b = room.join()!;
    room.setReady(a.playerId, true);
    expect(room.state).toBe('WAITING');
    expect(towers).toHaveLength(0);
    room.setReady(b.playerId, true);
    expect(room.state).toBe('PLAYING');
    expect(room.view().towers.map(t => t.playerId)).toEqual([a.playerId, b.playerId]);
    expect(status(room, a.playerId)).toBe('PLAYING');
  });

  it('lets a single player start alone', () => {
    const { room, towers } = setup();
    const a = room.join()!;
    room.setReady(a.playerId, true);
    expect(room.state).toBe('PLAYING');
    expect(towers).toHaveLength(1);
  });

  it('keeps the slot of a player who drops before the match, blocking the start until the slot is released', () => {
    const { room, advance } = setup();
    const a = room.join()!, b = room.join()!;
    room.setReady(a.playerId, true);
    room.disconnect(b.playerId);
    expect(status(room, b.playerId)).toBe('DISCONNECTED');
    advance(SLOT_TIMEOUT_MS - 1);
    expect(room.state).toBe('WAITING');
    expect(room.verify(b)).toBe(true);
    advance(1);
    expect(room.verify(b)).toBe(false);
    expect(room.state).toBe('PLAYING');
  });

  it('gives a reconnecting player their slot back as not ready', () => {
    const { room, advance } = setup();
    const a = room.join()!;
    room.join();
    room.setReady(a.playerId, true);
    room.disconnect(a.playerId);
    advance(SLOT_TIMEOUT_MS / 2);
    room.reconnect(a.playerId);
    expect(status(room, a.playerId)).toBe('NOT_READY');
    advance(SLOT_TIMEOUT_MS);
    expect(room.verify(a)).toBe(true);
  });

  it('makes a player who arrives mid-match wait for the next one', () => {
    const { room, towers } = setup();
    const a = room.join()!;
    room.setReady(a.playerId, true);
    const late = room.join()!;
    room.setReady(late.playerId, true);
    expect(status(room, late.playerId)).toBe('NOT_READY');
    expect(towers).toHaveLength(1);
  });

  it('eliminates a player who drops mid-match and ends with no winner once nobody is left', () => {
    const { room, towers, advance } = setup();
    const a = room.join()!, b = room.join()!;
    room.setReady(a.playerId, true);
    room.setReady(b.playerId, true);
    room.disconnect(a.playerId);
    expect(status(room, a.playerId)).toBe('ELIMINATED');
    expect(towers[0].frozen).toBe(true);
    advance(1);
    expect(room.state).toBe('PLAYING');
    towers[1].state = 'GAME_OVER';
    advance(1);
    expect(room.state).toBe('FINISHED');
    expect(room.view().winners).toEqual([]);
    expect(status(room, a.playerId)).toBe('DISCONNECTED');
    expect(status(room, b.playerId)).toBe('NOT_READY');
  });

  it('ends when a tower wins, resets everyone to not ready and goes back to waiting', () => {
    const { room, towers, advance } = setup();
    const a = room.join()!, b = room.join()!;
    room.setReady(a.playerId, true);
    room.setReady(b.playerId, true);
    towers[1].state = 'VICTORY';
    advance(1);
    expect(room.state).toBe('FINISHED');
    expect(room.view().winners).toEqual([b.playerId]);
    expect(room.view().players.map(p => p.status)).toEqual(['NOT_READY', 'NOT_READY']);
    expect(room.frame()).not.toBeNull();
    advance(RESULT_MS);
    expect(room.state).toBe('WAITING');
    expect(room.frame()).toBeNull();
    expect(room.view().winners).toEqual([b.playerId]);
  });
});
