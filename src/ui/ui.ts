import { GAME as G } from '../game/config';
import type { ConnectionStatus, EventBus, GameEvents } from '../game/events';
import { laneOf } from '../game/render/lanes';
import type { TowerView } from '../game/types';
import type { RoomView } from '../net/protocol';
import { escape, screen, type UiAction } from './screens';

export interface UiElements { root: HTMLElement; lanes: HTMLElement; overlay: HTMLElement; }
export type UiActions = Record<Exclude<UiAction, 'controls'>, () => void>;

interface Lane { hud: HTMLElement; count: HTMLElement; hudText: string; countText: string; }

/** DOM screens and one HUD per tower. Reads what the server sent; never touches physics. */
export class UI {
  private status: ConnectionStatus = 'connecting';
  private room: RoomView | null = null;
  private controlsOpen = false;
  private lanes: Lane[] = [];
  private lanesKey = '';

  constructor(private elements: UiElements, events: EventBus<GameEvents>, actions: UiActions, private me: () => string | null) {
    const handlers: Record<UiAction, () => void> = {
      ...actions,
      controls: () => { this.controlsOpen = !this.controlsOpen; this.renderScreen(); },
    };
    elements.root.addEventListener('click', e => {
      const clicked = (e.target as HTMLElement).closest('button');
      if (!clicked) {return;}
      clicked.blur(); // so Space drops a piece instead of pressing the button again
      handlers[clicked.dataset.action as UiAction]?.();
    });
    events.on('status', status => { this.status = status; this.renderScreen(); });
    events.on('room', room => { this.room = room; this.renderScreen(); });
    this.renderScreen();
  }

  renderHud(towers: readonly TowerView[]) {
    this.syncLanes(towers);
    towers.forEach((tower, i) => this.renderLane(this.lanes[i], tower));
  }

  private syncLanes(towers: readonly TowerView[]) {
    const key = towers.map(t => t.playerId).join();
    if (key === this.lanesKey) {return;}
    this.lanesKey = key;
    this.elements.lanes.innerHTML = towers.map((tower, i) =>
      `<div class="lane${tower.local ? ' local' : ''}" style="--i:${laneOf(i, towers.length)}"><div class="lane-hud"></div><div class="lane-count"></div></div>`).join('');
    this.lanes = Array.from(this.elements.lanes.children, el => ({
      hud: el.querySelector<HTMLElement>('.lane-hud')!, count: el.querySelector<HTMLElement>('.lane-count')!, hudText: '', countText: '',
    }));
  }

  private renderLane(lane: Lane, tower: TowerView) {
    const s = tower.snapshot;
    const name = `<b class="name">${escape(tower.name)}${tower.local ? ' (you)' : ''}</b>`;
    let badge = '';
    if (tower.winner) {badge = '<span class="badge win">🏆 Winner</span>';}
    else if (tower.eliminated) {badge = '<span class="badge out">Out</span>';}
    const hud = `${name}${badge}` +
      (s.vines > 0 ? `<span class="vines">Vines <b>${s.vines}</b></span>` : '') +
      (s.giants > 0 ? `<span class="giants">Giant <b>${s.giants}</b></span>` : '') + (s.hold > 0 && !tower.eliminated ? '<span>Hold steady!</span>' : '');
    if (hud !== lane.hudText) {lane.hud.innerHTML = lane.hudText = hud;}
    this.renderCountdown(lane, tower);
  }

  /** "Get ready" before the first piece, then 3, 2, 1 in the middle of the lane while the tower holds at the goal line. */
  private renderCountdown(lane: Lane, { snapshot: s, eliminated }: TowerView) {
    let text = '';
    if (!eliminated) {
      if (s.state === 'READY') {text = 'Get ready';}
      else if (s.hold > 0 && s.state === 'PLAYING') {text = String(Math.max(1, Math.ceil(G.holdToWin - s.hold)));}
    }
    if (text === lane.countText) {return;}
    lane.countText = text;
    // A fresh element restarts the pop animation for each number.
    lane.count.innerHTML = text && `<span class="${s.state === 'READY' ? 'get-ready' : ''}">${text}</span>`;
  }

  private renderScreen() {
    const { style, html } = screen({ status: this.status, room: this.room, me: this.me(), controlsOpen: this.controlsOpen });
    this.elements.overlay.innerHTML = html;
    this.elements.overlay.className = style;
  }
}
