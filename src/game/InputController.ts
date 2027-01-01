import { GAME as G } from './config';
import type { Command } from './types';

const KEYS: Record<string, Command> = { KeyA: 'MOVE_LEFT', ArrowLeft: 'MOVE_LEFT', KeyD: 'MOVE_RIGHT', ArrowRight: 'MOVE_RIGHT',
  KeyW: 'ROTATE_CLOCKWISE', ArrowUp: 'ROTATE_CLOCKWISE', KeyS: 'SOFT_DROP', ArrowDown: 'SOFT_DROP',
  KeyQ: 'CAST_SLOT_Q', KeyE: 'CAST_SLOT_E', Space: 'DROP_PIECE' };

/** Turns keys into commands. Listeners are attached once for the page's lifetime. */
export class InputController {
  private queue: Command[] = [];
  private held = new Map<string, { command: Command; wait: number }>();

  constructor(target: Pick<Window, 'addEventListener'>) {
    target.addEventListener('keydown', e => {
      const action = KEYS[e.code];
      if (!action) {return;}
      e.preventDefault();
      if (e.repeat) {return;}
      this.queue.push(action);
      if (action.startsWith('MOVE') || action === 'SOFT_DROP')
        {this.held.set(e.code, { command: action, wait: G.repeatDelay });}
    });
    target.addEventListener('keyup', e => this.held.delete(e.code));
    target.addEventListener('blur', () => this.held.clear());
  }

  poll(dt: number): Command[] {
    for (const key of this.held.values()) {
      if (key.command === 'SOFT_DROP') {
        this.queue.push(key.command);
        continue;
      }
      key.wait -= dt;
      if (key.wait > 0) {continue;}
      this.queue.push(key.command);
      key.wait = G.repeatRate;
    }
    return this.queue.splice(0);
  }

  clear() { this.queue = []; this.held.clear(); }
}
