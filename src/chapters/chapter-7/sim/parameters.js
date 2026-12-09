import { WORLD_PARAMETERS } from "../../../sim/parameters.js"

/**
 * Starting values for chapter 7's soup: the world's water, still, with one weak vent
 * in a corner, and on it cells that swim by run and tumble, food as single bricks,
 * and the viruses that float between them. Tuned with the run-and-tumble mockup
 * (`mockups/run-and-tumble.js`, 60 frames a second), here per tick (30 a second): see
 * docs/cell-phase-technical-design.md.
 *
 * Distances in tank units, speeds in units per tick, rates and chances per tick.
 */
export const DEFAULT_PARAMETERS = {
  ...WORLD_PARAMETERS,

  // still water: the hand has moved from the water to the cell, and nothing stirs
  convectionSpeed: 0,
  sources: [{ x: 90, z: 80 }], // the vent, bottom left, warming its corner
  sourcesAlive: 0,
  sourceBrickRate: 0, // its bricks are the food below, not the world's fields
  lipidZones: [],
  minerals: [],

  // Cells: a rod with a flagellum behind, as long as the genome says (0 to 6)
  cellRadius: 9,
  swim: 1.6, // speed while running with a full flagellum
  // the share of the gap to the speed it wants that a cell closes each tick, as its
  // flagella spin up into a bundle (about 0.3 s to full speed) and when they stop
  // (about 0.1 s; a real bacterium stops in a millionth of a second, coasting less
  // than an atom's width: the tenth of a second is a liberty, so stopping does not
  // feel mechanical)
  spinUp: 0.28,
  spinDown: 0.6,
  drift: 0.057, // the heading's wander per tick while running, radians
  jiggle: 0.085, // movement per tick at rest, Brownian
  tumbleEvery: [18, 35], // ticks between the player's tumbles while not running
  tumbleMean: 1.2, // radians, about 70°, as E. coli's tumbles
  twistSpeed: 0.2, // radians per tick: a tumble is a slow twist, not a flip
  upkeep: 0.0006, // store per tick
  swimCost: 0.0016, // store per tick while running, with a full flagellum
  bite: 0.025, // store per brick eaten
  tasteRadius: 40,
  tasteMemory: 15, // ticks: richer than this long ago is better
  inFood: 10, // ticks since its last bite: a cell in food keeps turning
  mutation: 0.02, // chance per symbol that a daughter's copy changes
  cellsAtStart: 30, // besides the player's
  maxCells: 140, // more stop dividing, all but the player's

  // How the other cells steer, chance of a tumble per tick: often in food, so they
  // stay in the patch (area-restricted search); seldom while food rises, more often
  // while it falls
  tumbleInFood: 0.24,
  tumbleRising: 0.01,
  tumbleFalling: 0.12,
  tumbleAnyway: 0.05,

  // Food: single bricks, from the vent, sprinkled thin everywhere, in patches now and
  // then, and from every cell that dies; they wear away
  maxFood: 5000,
  ventRate: 0.4, // bricks per tick
  ventSpread: 20,
  sprinkle: 3, // bricks per tick anywhere
  patchEvery: 50, // ticks
  patchSize: 34,
  patchBricks: 90,
  patchesAtStart: 8,
  deathBricks: 25,
  deathSpread: 18,
  foodWander: 0.42,
  foodDecay: 1 / 1200,

  // Viruses: carried, never swimming; one touching a cell gets in, the cell makes
  // copies of it, stops dividing and bursts; in the water they wear out
  infectionTicks: 75,
  phageBurst: 4,
  phageBurstSpeed: 1.8,
  phageDamping: 0.88,
  phageWander: 0.17,
  phageDecay: 1 / 300,
  phageInflux: 1 / 60, // chance per tick one drifts in from elsewhere
  phagesAtStart: 12,
  maxPhages: 600,

  // Each life
  divisionGoal: 3, // the goal: divide this many times before the cell dies
  choiceTicks: 45, // the other daughter stays ringed this long, to switch to it
  dyingTicks: 40, // the burst, close up, before the camera pulls back
  burstTicks: 35,

  // The camera, which follows the player's cell
  zoom: 2.6,
  cameraEase: 0.12,
}
