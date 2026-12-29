import { GAME as G } from './config';
import type { Command } from './types';

type Shortcut = 'PAUSE' | 'RESTART';

const KEYS: Record<string, Command | Shortcut> = { KeyA: 'MOVE_LEFT', ArrowLeft: 'MOVE_LEFT', KeyD: 'MOVE_RIGHT', ArrowRight: 'MOVE_RIGHT',
  KeyW: 'ROTATE_CLOCKWISE', ArrowUp: 'ROTATE_CLOCKWISE', KeyQ: 'CAST_TREE_MAGIC', Space: 'DROP_PIECE',
  KeyP: 'PAUSE', KeyR: 'RESTART' };

/** Turns keys into commands. Listeners are attached once for the page's lifetime. */
export class InputController {
  private queue: Command[] = [];
  private held = new Map<string, { command: Command; wait: number }>();

  constructor(target: Pick<Window, 'addEventListener'>, shortcuts: Record<Shortcut, () => void>) {
    target.addEventListener('keydown', e => {
      const action = KEYS[e.code];
      if (!action) return;
      e.preventDefault();
      if (e.repeat) return;
      if (action === 'PAUSE' || action === 'RESTART') return shortcuts[action]();
      this.queue.push(action);
      if (action.startsWith('MOVE')) this.held.set(e.code, { command: action, wait: G.repeatDelay });
    });
    target.addEventListener('keyup', e => this.held.delete(e.code));
    target.addEventListener('blur', () => this.held.clear());
  }

  poll(dt: number): Command[] {
    for (const key of this.held.values()) {
      key.wait -= dt;
      if (key.wait > 0) continue;
      this.queue.push(key.command);
      key.wait = G.repeatRate;
    }
    return this.queue.splice(0);
  }

  clear() { this.queue = []; this.held.clear(); }
}
