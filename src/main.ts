import Phaser from 'phaser';
import './ui/styles.css';
import { GAME } from './game/config';
import { GameScene } from './game/GameScene';

new Phaser.Game({ type: Phaser.AUTO, parent: 'game', width: GAME.width, height: GAME.height, scene: GameScene });
