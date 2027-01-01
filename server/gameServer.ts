import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer, type RawData } from 'ws';
import { PHYSICS as P } from '../src/game/config';
import { STEPS_PER_FRAME, WS_PATH, type ClientMessage, type ServerMessage } from '../src/net/protocol';
import { Room, type Credentials, type RoomOptions } from './room';
import { isCommand } from './tower';

const HEARTBEAT_MS = 5_000;
/** How long a socket that already holds a session gets to answer a ping before a new tab may take the session over. */
const PROBE_MS = 1_000;
const MAX_COMMANDS = 30;

interface Connection { playerId: string | null; handshaking: boolean; alive: boolean; }

export interface GameServer { room: Room; close(): void; }

/** Serves the room on `WS_PATH` of an existing HTTP server (Vite's in dev, server/main.ts in production). */
export function attachGameServer(http: Server, options: RoomOptions = {}): GameServer {
  const room = new Room(options);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
  const connections = new Map<WebSocket, Connection>();
  /** The socket currently bound to each player. */
  const sockets = new Map<string, WebSocket>();

  const onUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    if (new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`).pathname !== WS_PATH) {return;}
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
  };
  http.on('upgrade', onUpgrade);

  const send = (ws: WebSocket, message: ServerMessage | string) => {
    if (ws.readyState === WebSocket.OPEN) {ws.send(typeof message === 'string' ? message : JSON.stringify(message));}
  };
  const broadcast = (message: ServerMessage) => {
    const data = JSON.stringify(message);
    for (const ws of sockets.values()) {send(ws, data);}
  };

  const bind = (ws: WebSocket, connection: Connection, { playerId, token }: Credentials) => {
    sockets.set(playerId, ws);
    connection.playerId = playerId;
    send(ws, { t: 'welcome', playerId, token });
    send(ws, { t: 'room', room: room.view() });
    const frame = room.frame();
    if (frame) {send(ws, { t: 'frame', frame });}
  };

  /**
   * A refreshed or reconnecting tab takes its session back. A duplicated tab arrives with a copy of
   * the same sessionStorage while the original is still connected, so it becomes a new player instead.
   */
  const hello = async (ws: WebSocket, connection: Connection, message: Extract<ClientMessage, { t: 'hello' }>) => {
    if (connection.playerId || connection.handshaking) {return;}
    connection.handshaking = true;
    try {
      const { playerId, token } = message;
      if (typeof playerId === 'string' && typeof token === 'string' && room.verify({ playerId, token })) {
        const previous = sockets.get(playerId);
        const inUse = previous !== undefined && await isAlive(previous);
        if (ws.readyState !== WebSocket.OPEN) {return;}
        const current = sockets.get(playerId);
        if (!inUse && (current === undefined || current === previous) && room.verify({ playerId, token })) {
          if (current) {
            // The old socket is dead but not closed yet: count it as a lost connection.
            sockets.delete(playerId);
            connections.get(current)!.playerId = null;
            room.disconnect(playerId);
            current.terminate();
          }
          room.reconnect(playerId);
          bind(ws, connection, { playerId, token });
          return;
        }
      }
      const created = room.join();
      if (created) {return bind(ws, connection, created);}
      send(ws, { t: 'rejected', reason: 'ROOM_FULL' });
      ws.close(1000, 'room full');
    } finally {
      connection.handshaking = false;
    }
  };

  const handle = (ws: WebSocket, connection: Connection, raw: RawData) => {
    const message = parse(raw);
    if (!message) {return;}
    if (message.t === 'hello') {return void hello(ws, connection, message);}
    const playerId = connection.playerId;
    if (!playerId) {return;}
    switch (message.t) {
      case 'ready': return room.setReady(playerId, message.ready);
      case 'input': return room.input(playerId, message.commands);
      case 'leave':
        sockets.delete(playerId);
        connection.playerId = null;
        room.leave(playerId);
        send(ws, { t: 'left' });
        ws.close(1000, 'left');
    }
  };

  wss.on('connection', (ws: WebSocket) => {
    const connection: Connection = { playerId: null, handshaking: false, alive: true };
    connections.set(ws, connection);
    ws.on('pong', () => { connection.alive = true; });
    ws.on('message', raw => handle(ws, connection, raw));
    ws.on('close', () => {
      connections.delete(ws);
      const playerId = connection.playerId;
      if (!playerId || sockets.get(playerId) !== ws) {return;}
      sockets.delete(playerId);
      room.disconnect(playerId);
    });
    ws.on('error', () => ws.terminate());
  });

  // Drops sockets that stopped answering, e.g. after the network went away without a close.
  const heartbeat = setInterval(() => {
    for (const [ws, connection] of connections) {
      if (!connection.alive) { ws.terminate(); continue; }
      connection.alive = false;
      ws.ping();
    }
  }, HEARTBEAT_MS);

  // Fixed 60 Hz steps, caught up from wall-clock time; a frame goes out every STEPS_PER_FRAME steps.
  let last = performance.now(), acc = 0, steps = 0, sentRevision = -1;
  const loop = setInterval(() => {
    const now = performance.now();
    acc += Math.min(now - last, 250);
    last = now;
    let frameDue = false;
    while (acc >= P.step) {
      acc -= P.step;
      const moving = room.state === 'PLAYING' || room.petrifying;
      room.step();
      if (moving && ++steps % STEPS_PER_FRAME === 0) {frameDue = true;}
    }
    if (room.revision !== sentRevision) {
      sentRevision = room.revision;
      broadcast({ t: 'room', room: room.view() });
      // Also covers the first frame of a match and the last one.
      frameDue = true;
    }
    const frame = frameDue ? room.frame() : null;
    if (frame) {broadcast({ t: 'frame', frame });}
  }, 4);

  return {
    room,
    close() {
      clearInterval(loop);
      clearInterval(heartbeat);
      http.off('upgrade', onUpgrade);
      for (const ws of connections.keys()) {ws.terminate();}
      wss.close();
    },
  };
}

function isAlive(ws: WebSocket): Promise<boolean> {
  if (ws.readyState !== WebSocket.OPEN) {return Promise.resolve(false);}
  return new Promise(resolve => {
    const done = (alive: boolean) => {
      clearTimeout(timer);
      ws.off('pong', onPong);
      ws.off('close', onClose);
      resolve(alive);
    };
    const onPong = () => done(true), onClose = () => done(false);
    const timer = setTimeout(() => done(false), PROBE_MS);
    ws.on('pong', onPong);
    ws.on('close', onClose);
    ws.ping();
  });
}

/** Messages come from untrusted clients: anything malformed is ignored. */
function parse(raw: RawData): ClientMessage | null {
  let data: unknown;
  try { data = JSON.parse(raw.toString()); } catch { return null; }
  if (typeof data !== 'object' || data === null) {return null;}
  const m = data as Record<string, unknown>;
  switch (m.t) {
    case 'hello':
      return { t: 'hello', playerId: typeof m.playerId === 'string' ? m.playerId : undefined, token: typeof m.token === 'string' ? m.token : undefined };
    case 'ready':
      return typeof m.ready === 'boolean' ? { t: 'ready', ready: m.ready } : null;
    case 'input':
      return Array.isArray(m.commands) && m.commands.length <= MAX_COMMANDS && m.commands.every(isCommand)
        ? { t: 'input', commands: m.commands } : null;
    case 'leave':
      return { t: 'leave' };
    default:
      return null;
  }
}
