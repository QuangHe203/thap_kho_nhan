import type { GameState, Snapshot } from '../game/types';

export type UiAction = 'play' | 'pause' | 'menu' | 'controls';

export interface ScreenView { snapshot: Snapshot | null; controlsOpen: boolean; }
export interface Screen { dim: boolean; html(view: ScreenView): string; }

export const button = (action: UiAction, label: string) => `<button data-action="${action}">${label}</button>`;

export const SCREENS: Record<GameState, Screen> = {
  MENU: {
    dim: true,
    html: ({ controlsOpen }) => `<h1>Tower Rush</h1>${button('play', 'Play')}${button('controls', 'Controls')}` +
      (controlsOpen ? '<p>A / ← and D / →: move<br>W / ↑: rotate clockwise<br>Q: tree magic, the next 3 pieces bind to what they touch<br>Space: release<br>P: pause, R: restart</p>' : ''),
  },
  READY: { dim: false, html: () => '<h2>Get ready</h2>' },
  PLAYING: { dim: false, html: () => '' },
  PAUSED: { dim: true, html: () => `<h2>Paused</h2>${button('pause', 'Resume')}${button('menu', 'Main menu')}` },
  VICTORY: {
    dim: true,
    html: ({ snapshot }) => `<h2>You built it!</h2><p>Final height ${snapshot!.height.toFixed(1)}<br>Time ${snapshot!.time.toFixed(1)} s</p>${button('play', 'Restart')}${button('menu', 'Main menu')}`,
  },
  GAME_OVER: {
    dim: true,
    html: ({ snapshot }) => `<h2>Game over</h2><p>Final height ${snapshot!.height.toFixed(1)}<br>Blocks placed ${snapshot!.placed}</p>${button('play', 'Retry')}${button('menu', 'Main menu')}`,
  },
};
