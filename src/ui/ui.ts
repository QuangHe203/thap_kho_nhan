import { GAME as G } from '../game/config';
import type { Snapshot } from '../game/types';

/** DOM screens and HUD. Reads snapshots; never touches physics. */
export class UI {
  private hud = document.getElementById('hud')!;
  private overlay = document.getElementById('overlay')!;
  private shown = '';
  private hudText = '';
  private controlsOpen = false;
  constructor(play: () => void, pause: () => void, menu: () => void) {
    document.getElementById('wrap')!.addEventListener('click', e => {
      const button = (e.target as HTMLElement).closest('button');
      if (!button) return;
      button.blur(); // so Space drops a piece instead of pressing the button again
      const action = button.dataset.action;
      if (action === 'play') play();
      else if (action === 'pause') pause();
      else if (action === 'menu') menu();
      else { this.controlsOpen = !this.controlsOpen; this.shown = ''; }
    });
  }
  render(s: Snapshot | null) {
    const state = s?.state ?? 'MENU';
    const hud = !s ? '' : `<span>Height <b>${s.height.toFixed(1)}</b> / ${G.targetHeight}</span><span>Lives <b>${'♥'.repeat(Math.max(0, s.lives))}</b></span><span>Level ${G.level}</span><span>${s.hold > 0 ? `Hold steady ${(G.holdToWin - s.hold).toFixed(1)}` : 'Next ↗'}</span><button data-action="pause">${state === 'PAUSED' ? 'Resume' : 'Pause'}</button>`;
    if (hud !== this.hudText) this.hud.innerHTML = this.hudText = hud;
    if (state === this.shown) return;
    this.shown = state;
    const b = (action: string, label: string) => `<button data-action="${action}">${label}</button>`;
    let html = '';
    if (state === 'MENU') html = `<h1>Tower Rush</h1>${b('play', 'Play')}${b('controls', 'Controls')}` +
      (this.controlsOpen ? '<p>A / ← and D / →: move<br>W / ↑: rotate clockwise<br>Q: rotate counterclockwise<br>Space: release<br>P: pause, R: restart</p>' : '');
    else if (state === 'READY') html = '<h2>Get ready</h2>';
    else if (state === 'PAUSED') html = `<h2>Paused</h2>${b('pause', 'Resume')}${b('menu', 'Main menu')}`;
    else if (state === 'VICTORY') html = `<h2>You built it!</h2><p>Final height ${s!.height.toFixed(1)}<br>Time ${s!.time.toFixed(1)} s</p>${b('play', 'Restart')}${b('menu', 'Main menu')}`;
    else if (state === 'GAME_OVER') html = `<h2>Game over</h2><p>Final height ${s!.height.toFixed(1)}<br>Blocks placed ${s!.placed}</p>${b('play', 'Retry')}${b('menu', 'Main menu')}`;
    this.overlay.innerHTML = html;
    this.overlay.className = html && state !== 'READY' ? 'dim' : '';
  }
}
