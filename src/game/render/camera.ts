import { CAMERA, FINISH_LINE, GAME as G } from '../config';
import { BOARD_SCALE, laneLeft, laneOf } from './lanes';

/**
 * Horizontal slice [x, width] owned by tower `index`'s camera viewport.
 * Neighbouring towers meet at the boundary between their lanes, and the outer cameras extend
 * to the screen edges so no mismatched static backdrop margins ever appear beside a rising tower.
 */
export function cameraViewport(index: number, count: number, screenWidth: number): { x: number; width: number } {
  const x = index === 0 ? 0 : laneLeft(screenWidth, laneOf(index, count));
  const right = index === count - 1 ? screenWidth : laneLeft(screenWidth, laneOf(index + 1, count));
  return { x, width: right - x };
}

/**
 * Target camera height (in cells above platformY) for a tower of `towerHeightCells`.
 * Tracks the highest block both upward and downward (not locked one-way), clamped at ground level (0).
 */
export const targetCameraHeight = (towerHeightCells: number) => Math.max(0, towerHeightCells);

/** The shared tracking target for all towers, clamped to ground level. */
export const targetMatchCameraHeight = (heights: readonly number[]) =>
  heights.reduce((tallest, height) => Math.max(tallest, height), 0);

/** Screen-space scrollY (px) for a camera at `cameraHeightCells`. Negative moves the camera up. */
export const cameraScrollY = (cameraHeightCells: number) => -cameraHeightCells * G.cell * BOARD_SCALE;

/** Smoothly eases `current` toward `target` with frame-rate-independent exponential damping. */
export function dampCameraHeight(current: number, target: number, deltaMs: number, smoothMs = CAMERA.smoothMs): number {
  const clampedDelta = Math.min(Math.max(deltaMs, 0), 100);
  return current + (target - current) * (1 - Math.exp(-clampedDelta / smoothMs));
}

/**
 * Opacity [0, 1] of the checkered finish line based on how close the camera height is to `G.targetHeight`.
 * Hidden (0) when the game starts and the tower is low; fades in once within `FINISH_LINE.revealDistance`.
 */
export function finishLineAlpha(cameraHeightCells: number): number {
  const distancePx = (G.targetHeight - cameraHeightCells) * G.cell;
  if (distancePx >= FINISH_LINE.revealDistance) {return 0;}
  if (distancePx <= FINISH_LINE.revealDistance - FINISH_LINE.fadeRange) {return 1;}
  return (FINISH_LINE.revealDistance - distancePx) / FINISH_LINE.fadeRange;
}

/** World Y coordinate of the top edge of the camera viewport at `cameraHeightCells`. */
export const viewportTopWorldY = (cameraHeightCells: number) =>
  G.platformY - G.platformScreenY / BOARD_SCALE - cameraHeightCells * G.cell;
