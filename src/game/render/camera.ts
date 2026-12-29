import type Phaser from 'phaser';

/** Eases the camera up so the active piece stays on screen. */
export function followPiece(camera: Phaser.Cameras.Scene2D.Camera, pieceY: number, delta: number) {
  const target = Math.min(0, pieceY - 160);
  camera.scrollY += (target - camera.scrollY) * (1 - Math.exp(-delta / 350));
}
