import type Phaser from 'phaser';
import { GAME as G } from '../config';
import { DriftingClouds } from './clouds';
import { SeaRipples } from './ripples';
import { SURFACE } from './water';

const publicImage = (path: string) => `${import.meta.env.BASE_URL}images/${path}`;

export const BACKGROUND_ASSETS = {
  daySea: publicImage('backgrounds/day-sea.png'),
  darkGraveyard: publicImage('backgrounds/dark-graveyard.png'),
} as const;

export const BACKGROUND_KEY = 'day-sea';
/** Colour of the image's top edge, shown above it when the camera climbs. */
export const BACKGROUND_COLOR = 0x3065da;
/** Row of the horizon in the 1536x1024 source image. */
const HORIZON = 708 / 1024;
const IMAGE_WIDTH = 1536;
/** Where the sea meets the sky: two thirds of the way down the screen. */
const HORIZON_Y = G.height * 2 / 3;
/** Drifting clouds fill the sky band between the top of the screen and just above the horizon. */
const CLOUD_COUNT = 5;
const CLOUD_TOP = 40;
const CLOUD_BOTTOM = HORIZON_Y - 40;

export const loadBackground = (scene: Phaser.Scene) => scene.load.image(BACKGROUND_KEY, BACKGROUND_ASSETS.daySea);

/**
 * Sky, horizon and sea backdrop. The camera background colour (`BACKGROUND_COLOR`) and clouds stay
 * with the shared camera vertically while the painted horizon, sea and ripples stay anchored to the world
 * bottom and scroll down off-screen as a tower rises.
 */
export class BackgroundRenderer {
  private image: Phaser.GameObjects.Image;
  private ripples: SeaRipples;
  private clouds: DriftingClouds;
  private viewWidth = G.width;
  private lastTime = 0;

  constructor(private scene: Phaser.Scene) {
    scene.cameras.main.setBackgroundColor(BACKGROUND_COLOR);
    // Added directly to the scene (not a container) so per-axis scrollFactor works independently per camera.
    this.image = scene.add.image(0, HORIZON_Y, BACKGROUND_KEY)
      .setOrigin(0.5, HORIZON)
      .setScrollFactor(1, 1)
      .setDepth(0);
    this.ripples = new SeaRipples(scene);
    this.ripples.graphics.setDepth(1);
    this.clouds = new DriftingClouds(scene, CLOUD_COUNT, CLOUD_TOP, CLOUD_BOTTOM);
    for (const cloud of this.clouds.images) {cloud.setDepth(2);}
    this.layout();
  }

  /** Re-fit the image whenever the screen width changes. */
  private layout() {
    this.viewWidth = this.scene.scale.width;
    // At least 1 so the painted sea reaches the bottom edge.
    this.image.setX(this.viewWidth / 2).setScale(Math.max(1, this.viewWidth / IMAGE_WIDTH));
    this.ripples.layout(this.viewWidth);
    this.clouds.layout(0, this.viewWidth);
  }

  update(time: number) {
    if (this.scene.scale.width !== this.viewWidth) {this.layout();}
    this.clouds.update(Math.min(time - this.lastTime, 100) / 1000);
    this.lastTime = time;
    // The ripples sit on the painted sea between the horizon and where the front water covers it at rest.
    const seaBottom = HORIZON_Y + this.image.displayHeight * (1 - HORIZON);
    const bottom = Math.min(seaBottom, this.scene.scale.height * SURFACE);
    this.ripples.draw(0, this.viewWidth, HORIZON_Y, bottom, time / 1000);
  }
}
