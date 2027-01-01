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
  targetHeight: 25,
  maxLost: 3,
  level: 1,
  holdToWin: 10,
  /** Seconds between pieces turning to stone, lowest first, once a tower is out of lives. */
  petrifyInterval: 0.4,
  readyTime: 0.5,
  spawnGap: 14,
  /** Fall speeds of the piece in hand, in px per second. It never accelerates. */
  activeFallSpeed: 24,
  softDropSpeed: 120,
  hardDropSpeed: 480,
  moveStep: 8,
  repeatDelay: 0.17, repeatRate: 0.05
};
export const PHYSICS = {
  step: 1000 / 60, gravity: 0.5, friction: 0.8, frictionStatic: 1.2,
  restitution: 0, density: 0.002, frictionAir: 0.015, positionIterations: 12, velocityIterations: 10,
  /** Overlap in pixels that the solver tolerates. */
  slop: 0.025,
  /** Solver updates per step. Fewer than 4 and stacked pieces creep sideways until the tower falls. */
  substeps: 4,
  maxSpeed: 6, settleSpeed: 0.075, settleSpin: 0.004, settleTime: 0.5, spawnTimeout: 6
};
/** Dust thrown up where the piece in hand lands. */
export const DUST = {
  /** Landing speeds below this (px per second) raise none; natural falling stays under it. */
  minSpeed: 60,
  /** Seconds a burst lasts, from the lightest landing to a full hard drop. */
  minLife: 0.2, maxLife: 0.45
};
export const GIANT_SPELL = {
  /** Pieces enlarged per player per cast. */
  charges: 3,
  /** Width and height multiplier; area, and so mass, grows by its square. */
  scale: 2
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
/** Per-player vertical camera tracking. */
export const CAMERA = {
  /** Exponential damping time constant (ms) when following the tower's highest block. */
  smoothMs: 250,
};
/** Checkered finish line visibility and geometry (in world pixels). */
export const FINISH_LINE = {
  /** Distance from the tower/camera height to the finish line at which it begins fading in. */
  revealDistance: 14 * GAME.cell,
  /** Distance over which the finish line fades from hidden (0) to fully visible (1). */
  fadeRange: 3 * GAME.cell,
  /** Side length of each black/white square (2 rows tall, spanning the full board width). */
  squareSize: 8,
};
