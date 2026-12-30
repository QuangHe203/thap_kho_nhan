export const GAME = {
  /** Design screen size; it is split into `lanes` side-by-side columns, one per player. */
  width: 1280,
  height: 720,
  lanes: 4,
  /** Width of one player's board in world pixels. Each board is scaled up to fill its lane. */
  boardWidth: 240,
  /** Screen y of the house roof (platformY) once the board is scaled into its lane. */
  platformScreenY: 405,
  cell: 16,
  /** Top of the house roof, which is the surface pieces land on. It puts the house's front lawn at islandY. */
  platformY: 432,
  /** Grass level of the island the house stands on (its front lawn). */
  islandY: 507,
  platformCells: 6,
  targetHeight: 15,
  maxLost: 3,
  level: 1,
  holdToWin: 3,
  readyTime: 1,
  spawnGap: 5,
  moveStep: 8,
  repeatDelay: 0.17, repeatRate: 0.05
};
export const PHYSICS = {
  step: 1000 / 60, gravity: 0.5, friction: 0.8, frictionStatic: 1.2,
  restitution: 0, density: 0.002, frictionAir: 0.015, positionIterations: 12, velocityIterations: 10,
  /** Overlap in pixels that the solver tolerates. */
  slop: 0.025, sleepThreshold: 30,
  maxSpeed: 6, settleSpeed: 0.075, settleSpin: 0.004, settleTime: 0.5, spawnTimeout: 6
};
export const TREE_MAGIC = {
  /** Pieces that get vines per cast. */
  charges: 3,
  /** Seconds for vines to cover a newly bound piece. */
  growTime: 0.6,
  /** Seconds for the wand's bolt to reach the piece in hand; its vines start growing then. */
  boltTime: 0.04,
  /** Seconds for vines to burst over the piece in hand once the bolt strikes. */
  castGrowTime: 0.22
};
