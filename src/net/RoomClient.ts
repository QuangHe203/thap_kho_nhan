import type { ConnectionStatus, EventBus, GameEvents } from '../game/events';
import type { Command } from '../game/types';
import type { ClientMessage, RoomView, ServerMessage } from './protocol';

/** Per tab: sessionStorage survives a refresh but not closing the tab, and a duplicated tab gets a copy the server will not accept twice. */
const SESSION_KEY = 'tower-rush.session';
const MAX_RETRY_MS = 5_000;

export interface Session { playerId: string; token: string; }

/** This tab's connection to the room. Reconnects with the same session after a drop. */
export class RoomClient {
  status: ConnectionStatus = 'connecting';
  room: RoomView | null = null;
  private ws: WebSocket | null = null;
  private retries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private url: string, private storage: Storage, private events: EventBus<GameEvents>) {}

  get playerId(): string | null { return this.session()?.playerId ?? null; }

  connect() {
    clearTimeout(this.retryTimer);
    if (this.ws) {return;}
    this.setStatus('connecting');
    const ws = new WebSocket(this.url);
    this.ws = ws;
    ws.onopen = () => this.send({ t: 'hello', ...this.session() });
    ws.onmessage = e => this.receive(JSON.parse(e.data as string) as ServerMessage);
    ws.onclose = () => {
      if (this.ws !== ws) {return;}
      this.ws = null;
      if (this.status === 'rejected' || this.status === 'left') {return;}
      this.setStatus('offline');
      this.retryTimer = setTimeout(() => this.connect(), Math.min(MAX_RETRY_MS, 500 * 2 ** this.retries++));
    };
  }

  /** Closes without retrying, e.g. when the page is being unloaded, so the server sees the tab go at once. */
  close() {
    clearTimeout(this.retryTimer);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  setReady(ready: boolean) { this.send({ t: 'ready', ready }); }
  input(commands: Command[]) { this.send({ t: 'input', commands }); }
  leave() { this.send({ t: 'leave' }); }

  private receive(message: ServerMessage) {
    switch (message.t) {
      case 'welcome':
        this.storage.setItem(SESSION_KEY, JSON.stringify({ playerId: message.playerId, token: message.token }));
        this.retries = 0;
        return this.setStatus('online');
      case 'rejected':
        // Either our session expired or it belongs to the tab this one was duplicated from.
        this.storage.removeItem(SESSION_KEY);
        return this.setStatus('rejected');
      case 'left':
        this.storage.removeItem(SESSION_KEY);
        this.room = null;
        return this.setStatus('left');
      case 'room':
        this.room = message.room;
        return this.events.emit('room', message.room);
      case 'frame':
        return this.events.emit('frame', message.frame);
    }
  }

  private session(): Session | null {
    try {
      const session = JSON.parse(this.storage.getItem(SESSION_KEY) ?? 'null') as Session | null;
      return session && typeof session.playerId === 'string' && typeof session.token === 'string' ? session : null;
    } catch {
      return null;
    }
  }

  private send(message: ClientMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) {this.ws.send(JSON.stringify(message));}
  }

  private setStatus(status: ConnectionStatus) {
    if (status === this.status) {return;}
    this.status = status;
    this.events.emit('status', status);
  }
}
