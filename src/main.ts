import Phaser from 'phaser';
import './ui/styles.css';
import { GAME } from './game/config';
import { EventBus, type GameEvents } from './game/events';
import { GameScene } from './game/GameScene';
import { InputController } from './game/InputController';
import { MatchFeed } from './net/MatchFeed';
import { WS_PATH } from './net/protocol';
import { RoomClient } from './net/RoomClient';
import { UI } from './ui/ui';

// Composition root: the only place that picks concrete implementations.
const element = (id: string) => document.getElementById(id)!;
const events = new EventBus<GameEvents>();
const client = new RoomClient(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${WS_PATH}`, sessionStorage, events);
const feed = new MatchFeed(client, events);
const controls = new InputController(window);
const ui = new UI({ root: element('wrap'), lanes: element('lanes'), overlay: element('overlay') }, events, {
  ready: () => client.setReady(true),
  unready: () => client.setReady(false),
  leave: () => client.leave(),
  retry: () => client.connect(),
}, () => client.playerId);

// Height stays fixed; the canvas widens to match the window so the game fills the screen.
const viewWidth = () => Math.max(GAME.width, Math.round(GAME.height * innerWidth / innerHeight));
const game = new Phaser.Game({ type: Phaser.AUTO, parent: 'game', width: viewWidth(), height: GAME.height,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: new GameScene(feed, controls, ui) });
addEventListener('resize', () => game.scale.setGameSize(viewWidth(), GAME.height));

// Closing the socket on the way out lets the server tell a refresh from a duplicated tab straight away.
addEventListener('pagehide', () => client.close());
addEventListener('pageshow', e => { if (e.persisted) {client.connect();} });
client.connect();
