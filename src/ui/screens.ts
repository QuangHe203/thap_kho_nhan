import type { ConnectionStatus } from '../game/events';
import { ROOM_SIZE, SLOT_TIMEOUT_MS, type PlayerStatus, type PlayerView, type RoomView } from '../net/protocol';

export type UiAction = 'ready' | 'unready' | 'leave' | 'retry' | 'controls';

export interface ScreenView { status: ConnectionStatus; room: RoomView | null; me: string | null; controlsOpen: boolean; }
/** dim: covers the game; banner: a strip at the top that leaves the towers visible. */
export interface Screen { style: '' | 'dim' | 'banner'; html: string; }

export const button = (action: UiAction, label: string) => `<button data-action="${action}">${label}</button>`;

export const escape = (text: string) => text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const STATUS_LABEL: Record<PlayerStatus, string> = {
  NOT_READY: 'Not ready', READY: 'Ready', PLAYING: 'Playing', ELIMINATED: 'Eliminated', DISCONNECTED: 'Disconnected',
};

const CONTROLS = '<p>A / ← and D / →: move<br>W / ↑: rotate clockwise<br>S / ↓: speed up falling<br>Space: hard drop<br>Q / E: cast the spell in that slot, shown above your mage; each works once<br>Tree magic: your next 3 pieces bind to what they touch<br>Giant spell: everyone\'s next 3 pieces double in size</p>';

export function screen(view: ScreenView): Screen {
  const { status, room, me } = view;
  if (status === 'rejected') {return { style: 'dim', html: `<h1>Tower Rush</h1><h2>The room is full</h2><p>All ${ROOM_SIZE} slots are taken. Try again later.</p>${button('retry', 'Try again')}` };}
  if (status === 'left') {return { style: 'dim', html: `<h1>Tower Rush</h1><h2>You left the room</h2>${button('retry', 'Join again')}` };}
  if (status === 'offline') {return { style: 'dim', html: '<h2>Connection lost</h2><p>Reconnecting…</p>' };}
  if (status === 'connecting' || !room) {return { style: 'dim', html: '<h2>Connecting…</h2>' };}

  const mine = room.players.find(p => p.id === me);
  if (room.state === 'PLAYING') {
    if (mine?.status === 'ELIMINATED') {return { style: 'banner', html: '<p>You are out. The match goes on without you.</p>' };}
    if (mine?.status !== 'PLAYING') {return { style: 'banner', html: '<p>A match is in progress. You will play in the next one.</p>' };}
    return { style: '', html: '' };
  }
  // Leave the towers in view until the lost ones have turned to stone.
  if (room.state === 'FINISHED' && room.petrifying) {return { style: 'banner', html: `<p>${result(room)}</p>` };}
  const heading = room.state === 'FINISHED' ? `<h2>${result(room)}</h2>` : '<h1>Tower Rush</h1>';
  const last = room.state === 'WAITING' && room.winners ? `<p class="last">Last match: ${result(room)}</p>` : '';
  return { style: 'dim', html: heading + last + lobby(room, mine, view.controlsOpen) };
}

function result(room: RoomView) {
  const names = (room.winners ?? []).map(id => escape(room.players.find(p => p.id === id)?.name ?? 'A player that left'));
  if (names.length === 0) {return 'Nobody reached the goal';}
  return names.length === 1 ? `🏆 ${names[0]} wins!` : `🏆 ${names.join(' and ')} win!`;
}

function lobby(room: RoomView, mine: PlayerView | undefined, controlsOpen: boolean) {
  const rows = Array.from({ length: ROOM_SIZE }, (_, slot) => {
    const p = room.players.find(player => player.slot === slot);
    if (!p) {return `<li class="empty"><span class="name">Open slot</span></li>`;}
    const you = p.id === mine?.id ? ' <em>(you)</em>' : '';
    return `<li class="${p.status.toLowerCase().replace('_', '-')}"><span class="name">${escape(p.name)}${you}</span><span class="status">${STATUS_LABEL[p.status]}</span></li>`;
  }).join('');
  const waitingFor = room.players.some(p => p.status === 'DISCONNECTED')
    ? `<p class="hint">Waiting for disconnected players to come back. Their slot is freed after ${SLOT_TIMEOUT_MS / 1000} s.</p>`
    : '<p class="hint">The match starts when everyone in the room is ready.</p>';
  const ready = mine?.status === 'READY' ? button('unready', 'Not ready') : button('ready', 'Ready');
  return `<ul class="players">${rows}</ul>${waitingFor}<div class="actions">${ready}${button('controls', 'Controls')}${button('leave', 'Leave room')}</div>` +
    (controlsOpen ? CONTROLS : '');
}
