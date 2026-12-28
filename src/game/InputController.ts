import { GAME as G } from './config';
import type { Command } from './types';

const KEYS: Record<string, Command> = { KeyA: 'MOVE_LEFT', ArrowLeft: 'MOVE_LEFT', KeyD: 'MOVE_RIGHT', ArrowRight: 'MOVE_RIGHT',
  KeyW: 'ROTATE_CLOCKWISE', ArrowUp: 'ROTATE_CLOCKWISE', KeyQ: 'ROTATE_COUNTERCLOCKWISE', Space: 'DROP_PIECE' };

/** Turns keys into commands. Listeners are attached once for the page's lifetime. */
export class InputController {
  private queue: Command[] = [];
  private held = new Map<string, number>();
  constructor(onPause: () => void, onRestart: () => void) {
    window.addEventListener('keydown', e => {
      const command = KEYS[e.code];
      if (command || e.code === 'KeyP' || e.code === 'KeyR') e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'KeyP') onPause();
      else if (e.code === 'KeyR') onRestart();
      else if (command) {
        this.queue.push(command);
        if (command.startsWith('MOVE')) this.held.set(e.code, G.repeatDelay);
      }
    });
    window.addEventListener('keyup', e => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
  }
  poll(dt: number): Command[] {
    for (const [code, wait] of this.held) {
      const left = wait - dt;
      if (left <= 0) this.queue.push(KEYS[code]);
      this.held.set(code, left <= 0 ? G.repeatRate : left);
    }
    return this.queue.splice(0);
  }
  clear() { this.queue = []; this.held.clear(); }
}
