import Phaser from 'phaser';
import './ui/styles.css';
import { GAME } from './game/config';
import { SevenBag } from './game/core/randomizer';
import { Simulation } from './game/core/simulation';
import { EventBus, type GameEvents } from './game/events';
import { GameScene } from './game/GameScene';
import { GameSession } from './game/GameSession';
import { InputController } from './game/InputController';
import { MatterWorld } from './game/physics/MatterWorld';
import { UI } from './ui/ui';

// Composition root: the only place that picks concrete implementations.
const element = (id: string) => document.getElementById(id)!;
const events = new EventBus<GameEvents>();
const session = new GameSession(() => new Simulation(new MatterWorld(), new SevenBag()), events);
const controls = new InputController(window, { PAUSE: () => session.togglePause(), RESTART: () => session.restart() });
const ui = new UI({ root: element('wrap'), hud: element('hud'), overlay: element('overlay') }, events,
  { play: () => session.play(), pause: () => session.togglePause(), menu: () => session.menu() });

new Phaser.Game({ type: Phaser.AUTO, parent: 'game', width: GAME.width, height: GAME.height,
  scene: new GameScene(session, controls, ui, events) });
