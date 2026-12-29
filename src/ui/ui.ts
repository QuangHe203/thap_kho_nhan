import { GAME as G } from '../game/config';
import type { EventBus, GameEvents } from '../game/events';
import type { Snapshot } from '../game/types';
import { button, SCREENS, type UiAction } from './screens';

export interface UiElements { root: HTMLElement; hud: HTMLElement; overlay: HTMLElement; }
export type UiActions = Record<Exclude<UiAction, 'controls'>, () => void>;

/** DOM screens and HUD. Reads snapshots; never touches physics. */
export class UI {
  private snapshot: Snapshot | null = null;
  private hudText = '';
  private controlsOpen = false;

  constructor(private elements: UiElements, events: EventBus<GameEvents>, actions: UiActions) {
    const handlers: Record<UiAction, () => void> = {
      ...actions,
      controls: () => { this.controlsOpen = !this.controlsOpen; this.renderScreen(); },
    };
    elements.root.addEventListener('click', e => {
      const clicked = (e.target as HTMLElement).closest('button');
      if (!clicked) return;
      clicked.blur(); // so Space drops a piece instead of pressing the button again
      handlers[clicked.dataset.action as UiAction]();
    });
    events.on('stateChanged', snapshot => { this.snapshot = snapshot; this.renderScreen(); });
  }

  renderHud(s: Snapshot | null) {
    const hud = !s ? '' : `<span>Height <b>${s.height.toFixed(1)}</b> / ${G.targetHeight}</span><span>Lives <b>${'♥'.repeat(Math.max(0, s.lives))}</b></span><span>Level ${G.level}</span>${s.vines > 0 ? `<span class="vines">Vines <b>${s.vines}</b></span>` : ''}<span>${s.hold > 0 ? `Hold steady ${(G.holdToWin - s.hold).toFixed(1)}` : 'Next ↗'}</span>${button('pause', s.state === 'PAUSED' ? 'Resume' : 'Pause')}`;
    if (hud !== this.hudText) this.elements.hud.innerHTML = this.hudText = hud;
  }

  private renderScreen() {
    const screen = SCREENS[this.snapshot?.state ?? 'MENU'];
    this.elements.overlay.innerHTML = screen.html({ snapshot: this.snapshot, controlsOpen: this.controlsOpen });
    this.elements.overlay.className = screen.dim ? 'dim' : '';
  }
}
