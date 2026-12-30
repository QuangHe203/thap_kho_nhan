import type Phaser from 'phaser';
import { GAME as G } from '../config';

/**
 * Camera zoom also shrinks scroll-factor-0 objects around the camera origin. This undoes that for an object
 * that draws in screen pixels from its own origin, so backdrop layers keep filling the screen while zooming.
 */
export function cancelZoom<T extends Phaser.GameObjects.Components.Transform>(obj: T, camera: Phaser.Cameras.Scene2D.Camera): T {
  const inv = 1 / camera.zoom;
  obj.setScale(inv);
  obj.setPosition(camera.width * camera.originX * (1 - inv), camera.height * camera.originY * (1 - inv));
  return obj;
}

/** Keeps the play field fixed for the whole game; the view never zooms. */
export function updateTowerView(camera: Phaser.Cameras.Scene2D.Camera) {
  camera.scrollY = 0;
  camera.setOrigin(0.5, G.islandY / camera.height);
  camera.zoom = 1;
}
