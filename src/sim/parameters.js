/**
 * Starting values for the world every chapter plays in: tank, current, heat, bricks,
 * lipids, sources and brush. Each chapter adds the parameters of its own life (see
 * `src/chapters/chapter-2/sim/parameters.js`).
 * The tank lies flat, as the engine's top-down games do:
 * `width` along x, `depth` along z, so a position is `v(x, 0, z)`.
 *
 * Distances are in tank units, speeds in tank units per tick, rates per tick. They are
 * points to tune with the batch runs, not decisions: see
 * docs/primordial-soup-technical-design.md.
 */
export const WORLD_PARAMETERS = {
  // Tank and time
  width: 800,
  depth: 600,
  ticksPerSecond: 30,
  gridColumns: 64, // 12.5-unit cells: 128 looks no better and is four times slower

  // Current
  backgroundSpeed: 0, // still water: a drift across the tank carried replicators to new sources unaided
  backgroundSwirls: 3,
  convectionRadius: 100, // the ring of water each hot source keeps turning
  convectionSpeed: 1,
  damping: 0.01,
  viscosity: 0.05,
  maxSpeed: 0.5, // in cells per tick, so concentrations never jump a cell
  pressureIterations: 20,

  // Temperature
  ambientTemperature: 0,
  cooling: 0.01,
  heatDiffusion: 0.1,

  // Bricks and lipids (amounts per cell)
  brickDiffusion: 0.05,
  brickDecay: 0.0005,
  lipidDiffusion: 0.02,
  lipidDecay: 0.0005,

  // Hot sources come and go. Those listed here are there from the start, at full
  // strength and `age` ticks into their life (0 if not given; below 0, born that
  // many ticks after the start), and live `lifespan` ticks, for ever if not given; new ones appear in free spots while fewer than
  // `sourcesAlive` are alive, with a random mix of bricks.
  sources: [
    {
      x: 200,
      z: 300,
      lifespan: 6000, // starts dying down after 2 minutes and 20 seconds at 1×
      proportions: [0.4, 0.3, 0.2, 0.1],
    },
    {
      x: 600,
      z: 300,
      lifespan: 15000,
      proportions: [0.1, 0.2, 0.3, 0.4],
    },
  ],
  sourcesAlive: 2,
  sourceLife: [9000, 18000], // ticks a new source lives: 5-10 minutes at 1×, 20-40 seconds at 16×
  sourceRamp: 1500, // ticks a new source takes to warm up
  sourceFade: 0.3, // the share of its life over which a source dies down
  sourceMargin: 80, // new sources keep this far from the walls
  sourceSpacing: 350, // and this far from each other, so nobody drifts to the next one unaided
  sourceRadius: 40,
  rivalChance: 0, // the chance that a new source is home to a rival colony: none in the game, see the "rivals" tank
  rivalAgents: 20,
  rivalSpread: 40, // around their source
  sourceHeat: 0.06,
  sourceBrickRate: 2,
  lipidZones: [{ x: 400, z: 520, radius: 80, rate: 0.5 }],
  minerals: [{ x: 400, z: 100, radius: 60 }],

  // Brush: a drag pushes the current by its length times the strength, around the
  // pointer, and fast drags are cut into pieces no longer than half the radius
  brushRadius: 40,
  brushStrength: 0.1, // a drag carries replicators about half its length; 0.15 scattered them
}
