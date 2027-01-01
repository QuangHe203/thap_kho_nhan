import { GAME as G, GIANT_SPELL, PHYSICS as P } from '../game/config';
import type { EventBus, GameEvents } from '../game/events';
import type { MatchSource } from '../game/GameScene';
import { outlines } from '../game/core/pose';
import type { Active, BondView, Cell, Command, PieceView, TowerView } from '../game/types';
import { GIANT, LANDED, STEPS_PER_FRAME, STONE, TREE_MAGIC, VINES, type Frame, type PieceFrame, type TowerFrame } from './protocol';
import type { RoomClient } from './RoomClient';

const FRAME_MS = STEPS_PER_FRAME * P.step;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Along the shorter way round. */
const lerpAngle = (a: number, b: number, t: number) => a + (((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * t;
const pairs = (flat: number[]): Cell[] => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]);
const sameCells = (a: Active, b: Active) => a.cells.every(([x, y], i) => x === b.cells[i][0] && y === b.cells[i][1]);

type MutablePiece = { -readonly [K in keyof PieceView]: PieceView[K] };

/**
 * The towers the server sends, ready to draw. Frames arrive at 30 Hz; drawing eases from the previous
 * frame to the latest over one frame interval, so motion stays smooth at 60 fps.
 */
export class MatchFeed implements MatchSource {
  private previous: Frame | null = null;
  private latest: Frame | null = null;
  private receivedAt = 0;

  constructor(private client: RoomClient, events: EventBus<GameEvents>, private clock: () => number = () => performance.now()) {
    events.on('frame', frame => this.push(frame));
    events.on('room', room => { if (room.towers.length === 0) {this.previous = this.latest = null;} });
    events.on('status', status => { if (status === 'left' || status === 'rejected') {this.previous = this.latest = null;} });
  }

  get match() { return this.latest?.match ?? 0; }

  canControl() {
    const room = this.client.room, me = this.client.playerId;
    return room?.state === 'PLAYING' && room.players.some(p => p.id === me && p.status === 'PLAYING');
  }

  send(commands: Command[]) { this.client.input(commands); }

  towers(): TowerView[] {
    const latest = this.latest;
    if (!latest) {return [];}
    const t = this.previous ? Math.min(1, (this.clock() - this.receivedAt) / FRAME_MS) : 1;
    const room = this.client.room, me = this.client.playerId;
    return latest.towers.map(tower => {
      const before = this.previous?.towers.find(p => p.playerId === tower.playerId);
      const owner = room?.players.find(p => p.id === tower.playerId);
      return {
        playerId: tower.playerId,
        name: room?.towers.find(o => o.playerId === tower.playerId)?.name ?? 'Player',
        local: tower.playerId === me,
        eliminated: tower.out || tower.state === 'GAME_OVER' || owner?.status === 'ELIMINATED',
        winner: room?.winners?.includes(tower.playerId) ?? false,
        world: world(before, tower, t),
        snapshot: { state: tower.state, height: tower.height, lives: tower.lives, placed: tower.placed, time: tower.time,
          next: tower.next, hold: tower.hold, vines: tower.vines, giants: tower.giants },
        spells: tower.spells,
        actions: tower.actions, casts: tower.casts, giantCasts: tower.giantCasts,
      };
    });
  }

  private push(frame: Frame) {
    this.previous = this.latest?.match === frame.match ? this.latest : null;
    this.latest = frame;
    this.receivedAt = this.clock();
  }
}

function world(before: TowerFrame | undefined, now: TowerFrame, t: number) {
  const earlier = new Map(before?.pieces.map(p => [p.id, p]));
  const views = new Map<number, MutablePiece>();
  for (const p of now.pieces) {views.set(p.id, piece(earlier.get(p.id), p, t));}
  for (const p of now.pieces) {views.get(p.id)!.vineSource = views.get(p.vineSource) ?? null;}
  const bonds: BondView[] = [];
  for (const [a, b, growth] of now.bonds) {
    const va = views.get(a), vb = views.get(b);
    if (va && vb) {bonds.push({ a: va, b: vb, growth });}
  }
  return { pieces: [...views.values()], bonds, active: active(before?.active ?? null, now.active, t), next: now.next, nextHasVines: now.nextHasVines, impact: now.impact };
}

function piece(before: PieceFrame | undefined, now: PieceFrame, t: number): MutablePiece {
  const origin = before ? { x: lerp(before.x, now.x, t), y: lerp(before.y, now.y, t) } : { x: now.x, y: now.y };
  const angle = before ? lerpAngle(before.angle, now.angle, t) : now.angle;
  const size = G.cell * (now.flags & GIANT ? GIANT_SPELL.scale : 1);
  const squares = outlines({ origin, angle, size, cells: pairs(now.cells) });
  return {
    blockId: now.id, kind: now.kind,
    landed: (now.flags & LANDED) !== 0, hasTreeMagic: (now.flags & TREE_MAGIC) !== 0, hasVines: (now.flags & VINES) !== 0,
    vineGrowth: now.vineGrowth, vineSource: null, stone: (now.flags & STONE) !== 0,
    body: { outlines: () => squares },
  };
}

/** A piece in hand eases between frames; a new piece, turn or enlargement shows at once. */
function active(before: Active | null, now: Active | null, t: number): Active | null {
  if (!now || !before || before.kind !== now.kind || before.giant !== now.giant || !sameCells(before, now)) {return now;}
  return { ...now, x: lerp(before.x, now.x, t), y: lerp(before.y, now.y, t) };
}
