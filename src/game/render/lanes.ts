import type Phaser from 'phaser';
import { GAME as G } from '../config';

export const LANE_WIDTH = G.width / G.lanes;
/** Screen pixels per world pixel of a board. */
export const BOARD_SCALE = LANE_WIDTH / G.boardWidth;

/** Left edge of lane `index` on screen; the lanes stay centred however wide the screen is. */
export const laneLeft = (screenWidth: number, index: number) => (screenWidth - G.width) / 2 + index * LANE_WIDTH;

/** Lane of tower `index` out of `count`. The towers stay centred, so a single tower sits halfway between lanes 2 and 3. */
export const laneOf = (index: number, count: number) => (G.lanes - count) / 2 + index;

/** Scales a board drawn in world coordinates so it fills lane `index`, its house centred in the lane. */
export function placeBoard(board: Phaser.GameObjects.Container, screenWidth: number, index: number) {
  board.setScale(BOARD_SCALE).setPosition(laneLeft(screenWidth, index), G.platformScreenY - G.platformY * BOARD_SCALE);
}
