import { WORLD_PARAMETERS } from "../../../sim/parameters.js"

/**
 * Starting values for chapter 6's soup: the world's, with its sources coming and
 * going, a cool seep giving off hydrogen far from them, and on it cells that eat the
 * sources' bricks and may make their own from the hydrogen with a pump (cell phase
 * technical design, Rules and Parameters). Points to tune with
 * the batches, not decisions.
 *
 * Distances in tank units, amounts in bricks, rates and chances per tick.
 */
export const DEFAULT_PARAMETERS = {
  ...WORLD_PARAMETERS,

  // three quarters of the page, drawn a third larger, as chapter 2's: fewer,
  // bigger cells
  width: 600,
  depth: 450,
  gridColumns: 48,

  // no lipids or minerals: cells have their membranes, and copy their own genome
  lipidZones: [],
  minerals: [],
  // a source richer than the soup phase's, its bricks lasting a tenth as long: food
  // for a crowd of about 70 round it, none halfway to the seep
  sourceBrickRate: 8,
  brickDecay: 0.003,
  // one source, dying down from the first tick (its bricks falling with it, and
  // the crowd), dead after 90 seconds at 1×: no new one comes, so the line
  // migrates to the seep or dies out
  sourcesAlive: 0,
  sourceFade: 1,
  sources: [{ x: 150, z: 225, lifespan: 2700 }],
  // A cool seep across the tank, giving off hydrogen as the source gives bricks,
  // lost as fast: food for pumps round it, none halfway to the source. Between the
  // two nobody lives: only the brush carries cells across.
  seeps: [{ x: 470, z: 225 }],
  seepRate: 6, // hydrogen per tick, in bricks it can make: a colony of about 25
  hydrogenDecay: 0.003,

  // Cells
  cellsAtStart: 30, // around the first source, all from one founder
  pumpedAtStart: 2, // of them, copies with one symbol of pump: the few to find
  cellSpread: 90, // room for them side by side
  maxCells: 2048,
  wanderSpeed: 0.1, // a replicator's, as chapter 2
  wanderPersistence: 0.95,
  cellWander: 0.3, // cells are bigger, so they wander less
  eatRate: 0.5, // bricks taken from the water per tick, at most
  // One pump (of 6) makes the upkeep and a little more, where there is hydrogen
  // enough; elsewhere pumps only cost
  makeRate: 0.6, // bricks made per tick from hydrogen, with a full pump
  upkeep: 0.075, // bricks spent per tick on living
  bodyBricks: 32, // a division needs this, more with each trait
  traitCost: 1, // a full trait doubles what a division needs
  baseError: 0.003, // chance per symbol that a copy changes: a new pump is rare
  baseDeath: 0.0002, // chance per tick of dying anyway
  cellRadius: 9, // cells are solid: two never overlap
  crowdRadius: 40, // a hundred or so cells round a source, few enough to tell apart
  maxCrowd: 4, // a cell does not divide with this many others within the crowd radius
  // by trait, the share of the founder's region that is its symbol: the line
  // arrives without a pump, but for `pumpedAtStart` cells
  initialTraits: { pump: 0 },
}
