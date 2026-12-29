export const GAME = {
  width: 800,
  height: 720,
  cell: 32,
  /** Top of the house roof, which is the surface pieces land on. */
  platformY: 470,
  /** Grass level of the island the house stands on; the sea sits just below it. */
  islandY: 600,
  platformCells: 8,
  targetHeight: 15,
  maxLost: 3,
  level: 1,
  holdToWin: 2,
  readyTime: 1,
  spawnGap: 5,
  moveStep: 16,
  repeatDelay: 0.17, repeatRate: 0.05
};
export const PHYSICS = {
  step: 1000 / 60, gravity: 1, friction: 0.8, frictionStatic: 1.2,
  restitution: 0, density: 0.002, frictionAir: 0.015, positionIterations: 12, velocityIterations: 10,
  maxSpeed: 12, settleSpeed: 0.15, settleSpin: 0.004, settleTime: 0.5, spawnTimeout: 6
};
export const TREE_MAGIC = {
  /** Pieces that get vines per cast. */
  charges: 3,
  /** Seconds for vines to cover a newly bound piece. */
  growTime: 0.6
};
