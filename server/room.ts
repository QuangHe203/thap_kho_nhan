import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Command } from '../src/game/types';
import {
  RESULT_MS, ROOM_SIZE, SLOT_TIMEOUT_MS,
  type Frame, type PlayerStatus, type RoomState, type RoomView, type TowerOwner,
} from '../src/net/protocol';
import { ServerTower, type MatchTower } from './tower';

interface Player {
  readonly id: string;
  readonly token: string;
  readonly slot: number;
  status: PlayerStatus;
  connected: boolean;
  disconnectedAt: number;
}

export interface Credentials { playerId: string; token: string; }

export interface RoomOptions {
  now?: () => number;
  random?: () => number;
  createTower?: (owner: TowerOwner, seed: number) => MatchTower;
}

const nameOf = (slot: number) => `Player ${slot + 1}`;

/**
 * The single room: up to four players, their statuses and the match. Knows nothing about sockets;
 * the server tells it who joined, left or lost connection, and steps it at 60 Hz.
 */
export class Room {
  /** Bumped on every change the clients should see in `view()`. */
  revision = 0;
  /** Bumped when a match starts. */
  match = 0;
  private current: RoomState = 'WAITING';
  private players = new Map<string, Player>();
  private towers: MatchTower[] = [];
  private winners: string[] | null = null;
  private finishedAt = 0;
  private now: () => number;
  private random: () => number;
  private createTower: (owner: TowerOwner, seed: number) => MatchTower;

  constructor(options: RoomOptions = {}) {
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
    this.createTower = options.createTower ?? ((owner, seed) => new ServerTower(owner.playerId, owner.name, seed));
  }

  get state() { return this.current; }

  /** A new player in the lowest free slot, or null when all four are taken. Joining mid-match means waiting for the next one. */
  join(): Credentials | null {
    if (this.players.size >= ROOM_SIZE) return null;
    const taken = new Set([...this.players.values()].map(p => p.slot));
    const slot = [...Array(ROOM_SIZE).keys()].find(s => !taken.has(s))!;
    const player: Player = { id: randomUUID(), token: randomBytes(16).toString('hex'), slot, status: 'NOT_READY', connected: true, disconnectedAt: 0 };
    this.players.set(player.id, player);
    this.changed();
    return { playerId: player.id, token: player.token };
  }

  /** Whether these credentials belong to a player still in the room. */
  verify({ playerId, token }: Credentials) {
    const player = this.players.get(playerId);
    if (!player || token.length !== player.token.length) return false;
    return timingSafeEqual(Buffer.from(token), Buffer.from(player.token));
  }

  /** The player is back with a valid session. One who was in the match stays eliminated. */
  reconnect(playerId: string) {
    const player = this.players.get(playerId);
    if (!player || player.connected) return;
    player.connected = true;
    if (player.status === 'DISCONNECTED') player.status = 'NOT_READY';
    this.changed();
  }

  /** Before a match the slot is kept (for SLOT_TIMEOUT_MS); during one the player is eliminated at once. */
  disconnect(playerId: string) {
    const player = this.players.get(playerId);
    if (!player?.connected) return;
    player.connected = false;
    player.disconnectedAt = this.now();
    if (player.status === 'PLAYING') this.eliminate(player);
    else if (player.status !== 'ELIMINATED') player.status = 'DISCONNECTED';
    this.changed();
  }

  /** Frees the slot right away. */
  leave(playerId: string) {
    const player = this.players.get(playerId);
    if (!player) return;
    if (player.status === 'PLAYING') this.eliminate(player);
    this.players.delete(playerId);
    this.changed();
    this.tryStart();
  }

  setReady(playerId: string, ready: boolean) {
    const player = this.players.get(playerId);
    if (!player?.connected || this.current === 'PLAYING') return;
    if (player.status !== 'NOT_READY' && player.status !== 'READY') return;
    const status = ready ? 'READY' : 'NOT_READY';
    if (player.status === status) return;
    player.status = status;
    this.changed();
    this.tryStart();
  }

  input(playerId: string, commands: readonly Command[]) {
    if (this.current !== 'PLAYING' || this.players.get(playerId)?.status !== 'PLAYING') return;
    this.towers.find(t => t.playerId === playerId)?.input(commands);
  }

  /** One fixed step of the match, plus the room's timers. */
  step() {
    if (this.current === 'PLAYING') this.stepMatch();
    if (this.current === 'FINISHED' && this.now() - this.finishedAt >= RESULT_MS) {
      this.current = 'WAITING';
      this.towers = [];
      this.changed();
    }
    this.releaseSlots();
  }

  view(): RoomView {
    return {
      state: this.current,
      players: [...this.players.values()].sort((a, b) => a.slot - b.slot)
        .map(({ id, slot, status, connected }) => ({ id, name: nameOf(slot), slot, status, connected })),
      towers: this.towers.map(({ playerId, name }) => ({ playerId, name })),
      winners: this.winners && [...this.winners],
    };
  }

  /** The towers of the current or just finished match, if any. */
  frame(): Frame | null {
    return this.towers.length ? { match: this.match, towers: this.towers.map(t => t.frame()) } : null;
  }

  private stepMatch() {
    for (const tower of this.towers) tower.step();
    for (const tower of this.towers) {
      const owner = this.players.get(tower.playerId);
      if (!tower.live && tower.state === 'GAME_OVER' && owner?.status === 'PLAYING') {
        owner.status = 'ELIMINATED';
        this.changed();
      }
    }
    const winners = this.towers.filter(t => t.state === 'VICTORY').map(t => t.playerId);
    if (winners.length > 0 || !this.towers.some(t => t.live)) this.finish(winners);
  }

  /** Starts once every player in the room is ready; a disconnected player holds everyone up until back or released. */
  private tryStart() {
    if (this.current === 'PLAYING' || this.players.size === 0) return;
    const players = [...this.players.values()];
    if (!players.every(p => p.status === 'READY')) return;
    const seed = Math.floor(this.random() * 2 ** 32);
    this.towers = players.sort((a, b) => a.slot - b.slot).map(p => {
      p.status = 'PLAYING';
      return this.createTower({ playerId: p.id, name: nameOf(p.slot) }, seed);
    });
    this.match++;
    this.winners = null;
    this.current = 'PLAYING';
    this.changed();
  }

  private finish(winners: string[]) {
    this.current = 'FINISHED';
    this.finishedAt = this.now();
    this.winners = winners;
    for (const player of this.players.values()) player.status = player.connected ? 'NOT_READY' : 'DISCONNECTED';
    this.changed();
  }

  private eliminate(player: Player) {
    player.status = 'ELIMINATED';
    this.towers.find(t => t.playerId === player.id)?.freeze();
  }

  private releaseSlots() {
    const now = this.now();
    let released = false;
    for (const player of [...this.players.values()]) {
      if (player.status !== 'DISCONNECTED' || now - player.disconnectedAt < SLOT_TIMEOUT_MS) continue;
      this.players.delete(player.id);
      released = true;
    }
    if (!released) return;
    this.changed();
    this.tryStart();
  }

  private changed() { this.revision++; }
}
