import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { outlines, pose } from '../../src/game/core/pose';
import { SpellBook, SpellSlots } from '../../src/game/core/spells';
import { WS_PATH, type ServerMessage } from '../../src/net/protocol';
import { attachGameServer, type GameServer } from '../../server/gameServer';
import { ServerTower } from '../../server/tower';

describe('pose', () => {
  it.each([16, 32])('rebuilds the outlines it was read from, with %i px squares', size => {
    const squares = outlines({ origin: { x: 100, y: 200 }, angle: 0.7, size, cells: [[0, 0], [1, 0], [1, -1], [2, -1]] });
    const read = pose(squares);
    expect(read.size).toBe(size);
    expect(read.cells).toEqual([[0, 0], [1, 0], [1, -1], [2, -1]]);
    outlines(read).flat().forEach((v, i) => {
      expect(v.x).toBeCloseTo(squares.flat()[i].x, 6);
      expect(v.y).toBeCloseTo(squares.flat()[i].y, 6);
    });
  });
});

describe('ServerTower', () => {
  it('runs a tower from commands and frames its pieces', () => {
    const tower = new ServerTower('p', 'Player 1', 42);
    for (let i = 0; i < 70; i++) {tower.step();}
    expect(tower.frame().active).not.toBeNull();
    tower.input(['ROTATE_CLOCKWISE', 'DROP_PIECE']);
    tower.step();
    expect(tower.frame().pieces).toHaveLength(0);
    for (let i = 0; i < 60 && tower.frame().pieces.length === 0; i++) {tower.step();}
    const frame = tower.frame();
    expect(frame.pieces).toHaveLength(1);
    expect(frame.pieces[0].cells).toHaveLength(8);
    expect(frame.actions).toBe(1);
    expect(frame.impact).toMatchObject({ id: 1 });
    expect(new ServerTower('q', 'Player 2', 42).frame().next).toBe(frame.pieces[0].kind);
  });

  it('frames the spell slots, ignoring repeated and empty-slot presses', () => {
    // Deals Q tree magic.
    const tower = new ServerTower('p', 'Player 1', 42, new SpellBook(), new SpellSlots(() => 0));
    for (let i = 0; i < 70; i++) {tower.step();}
    expect(tower.frame().spells).toEqual({ Q: 'ROOT', E: 'ENLARGE' });

    tower.input(['CAST_SLOT_Q', 'CAST_SLOT_Q']);
    tower.step();
    expect(tower.frame()).toMatchObject({ spells: { Q: null, E: 'ENLARGE' }, casts: 1, actions: 1, vines: 3 });

    tower.input(['CAST_SLOT_Q']);
    tower.step();
    expect(tower.frame()).toMatchObject({ casts: 1, actions: 1, vines: 3 });

    tower.freeze();
    expect(tower.frame().spells).toEqual({ Q: null, E: null });
  });
});

describe('game server sessions', () => {
  let http: Server, server: GameServer, sockets: WebSocket[] = [];
  afterEach(() => { sockets.forEach(ws => ws.terminate()); sockets = []; server?.close(); http?.close(); });

  async function start() {
    http = createServer();
    server = attachGameServer(http);
    http.listen(0);
    await once(http, 'listening');
  }

  /** Opens a tab: says hello with the given session and resolves with the server's answer. */
  async function open(session: { playerId?: string; token?: string } = {}) {
    const ws = new WebSocket(`ws://127.0.0.1:${(http.address() as AddressInfo).port}${WS_PATH}`);
    sockets.push(ws);
    await once(ws, 'open');
    const reply = new Promise<ServerMessage>(resolve => ws.once('message', data => resolve(JSON.parse(data.toString()))));
    ws.send(JSON.stringify({ t: 'hello', ...session }));
    return { ws, reply: await reply };
  }

  it('lets a refreshed tab keep its player but gives a duplicated tab a new one', async () => {
    await start();
    const first = await open();
    if (first.reply.t !== 'welcome') {throw new Error('not welcomed');}
    const session = { playerId: first.reply.playerId, token: first.reply.token };

    const duplicate = await open(session);
    expect(duplicate.reply.t).toBe('welcome');
    expect(duplicate.reply.t === 'welcome' && duplicate.reply.playerId).not.toBe(session.playerId);

    first.ws.close();
    await once(first.ws, 'close');
    const refreshed = await open(session);
    expect(refreshed.reply).toMatchObject({ t: 'welcome', playerId: session.playerId });
    expect(server.room.view().players).toHaveLength(2);
  });

  it('rejects a fifth tab', async () => {
    await start();
    for (let i = 0; i < 4; i++) {expect((await open()).reply.t).toBe('welcome');}
    expect((await open()).reply).toEqual({ t: 'rejected', reason: 'ROOM_FULL' });
  });
});
