import type { Snapshot } from './types';

export interface GameEvents {
  /** The snapshot is null in the main menu. */
  stateChanged: Snapshot | null;
  sessionReset: void;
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
