/**
 * Starting values for the soup. The tank lies flat, as the engine's top-down games do:
 * `width` along x, `depth` along z, so a position is `v(x, 0, z)`.
 *
 * Distances are in tank units, speeds in tank units per tick, rates per tick. They are
 * points to tune with the batch runs, not decisions: see
 * docs/brodo-primordiale-documento-tecnico.md.
 */
export const DEFAULT_PARAMETERS = {
  // Tank and time
  width: 800,
  depth: 600,
  ticksPerSecond: 30,
  gridColumns: 64, // 12.5-unit cells: 128 looks no better and is four times slower

  // Current
  backgroundSpeed: 0.3,
  backgroundSwirls: 3,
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

  // Layout
  sources: [
    {
      x: 200,
      z: 300,
      radius: 40,
      heat: 0.02,
      brickRate: 2,
      proportions: [0.4, 0.3, 0.2, 0.1],
    },
    {
      x: 600,
      z: 300,
      radius: 40,
      heat: 0.02,
      brickRate: 2,
      proportions: [0.1, 0.2, 0.3, 0.4],
    },
  ],
  lipidZones: [{ x: 400, z: 520, radius: 80, rate: 0.5 }],
  minerals: [{ x: 400, z: 100, radius: 60 }],

  // Brush: a drag pushes the current by its length times the strength, around the
  // pointer, and fast drags are cut into pieces no longer than half the radius
  brushRadius: 40,
  brushStrength: 0.15,

  // Agents
  initialAgents: 50,
  agentCapacity: 4096,
  brownianStep: 1.5,
}
