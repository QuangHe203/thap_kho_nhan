import type { Frame, RoomView } from '../net/protocol';
import type { Snapshot } from './types';

/** connecting: opening a socket; online: in the room; offline: lost, retrying; rejected: room full; left: left on purpose. */
export type ConnectionStatus = 'connecting' | 'online' | 'offline' | 'rejected' | 'left';

export interface GameEvents {
  status: ConnectionStatus;
  room: RoomView;
  frame: Frame;
  sessionReset: undefined;
  stateChanged: Snapshot | null;
}

export class EventBus<Events> {
  private listeners: { [K in keyof Events]?: ((payload: Events[K]) => void)[] } = {};

  on<K extends keyof Events>(type: K, listener: (payload: Events[K]) => void) {
    (this.listeners[type] ??= []).push(listener);
  }

  emit<K extends keyof Events>(type: K, payload: Events[K]) {
    this.listeners[type]?.forEach(listener => listener(payload));
  }
}
