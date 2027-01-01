import { describe, expect, it } from 'vitest';
import { FINISH_LINE, GAME as G } from '../../../src/game/config';
import { BOARD_SCALE } from '../../../src/game/render/lanes';
import {
  cameraScrollY,
  cameraViewport,
  dampCameraHeight,
  finishLineAlpha,
  targetCameraHeight,
  targetMatchCameraHeight,
  viewportTopWorldY,
} from '../../../src/game/render/camera';

describe('camera tracking', () => {
  it('tracks the tallest active tower and returns zero for no towers', () => {
    expect(targetMatchCameraHeight([4, 12])).toBe(12);
    expect(targetMatchCameraHeight([])).toBe(0);
  });

  it('follows the tower height upward and downward, clamped at ground level', () => {
    expect(targetCameraHeight(0)).toBe(0);
    expect(targetCameraHeight(-2)).toBe(0);
    expect(targetCameraHeight(12.5)).toBe(12.5);
    expect(targetCameraHeight(4)).toBe(4);
  });

  it('converts camera height to negative screen scrollY in lane space', () => {
    expect(cameraScrollY(0)).toBeCloseTo(0);
    expect(cameraScrollY(10)).toBeCloseTo(-10 * G.cell * BOARD_SCALE);
  });

  it('smoothly damps both rising and falling camera motion', () => {
    const rising = dampCameraHeight(0, 10, 16, 250);
    expect(rising).toBeGreaterThan(0);
    expect(rising).toBeLessThan(10);

    const falling = dampCameraHeight(10, 4, 16, 250);
    expect(falling).toBeLessThan(10);
    expect(falling).toBeGreaterThan(4);

    // Clamps extreme frame deltas so spikes do not snap the camera.
    expect(dampCameraHeight(0, 10, 5000, 250)).toBeCloseTo(dampCameraHeight(0, 10, 100, 250));
  });

  it('shifts viewport top upward with camera height', () => {
    const startTop = viewportTopWorldY(0);
    expect(viewportTopWorldY(8)).toBeCloseTo(startTop - 8 * G.cell);
  });

  it('tiles camera viewports across the full screen width with no static margins', () => {
    expect(cameraViewport(0, 1, 1280)).toEqual({ x: 0, width: 1280 });
    expect(cameraViewport(0, 1, 1600)).toEqual({ x: 0, width: 1600 });

    expect(cameraViewport(0, 2, 1280)).toEqual({ x: 0, width: 640 });
    expect(cameraViewport(1, 2, 1280)).toEqual({ x: 640, width: 640 });

    expect(cameraViewport(0, 3, 1280)).toEqual({ x: 0, width: 480 });
    expect(cameraViewport(1, 3, 1280)).toEqual({ x: 480, width: 320 });
    expect(cameraViewport(2, 3, 1280)).toEqual({ x: 800, width: 480 });

    expect(cameraViewport(0, 4, 1600)).toEqual({ x: 0, width: 480 });
    expect(cameraViewport(1, 4, 1600)).toEqual({ x: 480, width: 320 });
    expect(cameraViewport(2, 4, 1600)).toEqual({ x: 800, width: 320 });
    expect(cameraViewport(3, 4, 1600)).toEqual({ x: 1120, width: 480 });
  });
});

describe('finish line configuration and visibility', () => {
  it('uses a 10-second continuous hold and starts above the initial viewport', () => {
    expect(G.holdToWin).toBe(10);
    const finishY = G.platformY - G.targetHeight * G.cell;
    expect(finishY).toBeLessThan(viewportTopWorldY(0));
  });

  it('stays hidden at game start and fades in only when approaching the finish line', () => {
    const startFadeCells = G.targetHeight - FINISH_LINE.revealDistance / G.cell;
    const fullFadeCells = G.targetHeight - (FINISH_LINE.revealDistance - FINISH_LINE.fadeRange) / G.cell;

    expect(finishLineAlpha(0)).toBe(0);
    expect(finishLineAlpha(startFadeCells - 1)).toBe(0);
    expect(finishLineAlpha(startFadeCells)).toBe(0);

    const mid = finishLineAlpha((startFadeCells + fullFadeCells) / 2);
    expect(mid).toBeCloseTo(0.5);

    expect(finishLineAlpha(fullFadeCells)).toBe(1);
    expect(finishLineAlpha(G.targetHeight + 2)).toBe(1);

    // Collapsing back down hides the finish line again.
    expect(finishLineAlpha(startFadeCells - 2)).toBe(0);
  });
});
