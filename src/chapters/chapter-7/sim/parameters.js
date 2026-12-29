import { WORLD_PARAMETERS } from "../../../sim/parameters.js"

/**
 * Starting values for chapter 7's soup: the world's water, still, with one weak vent
 * in a corner, and on it cells that swim by run and tumble, food as single bricks,
 * and the viruses that float between them. Tuned with the run-and-tumble mockup
 * (60 frames a second, since removed), here per tick (30 a second): see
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
  offCourse: 0.6, // radians: this far off where the player points, their cell stops and tumbles
  tumbleEvery: [18, 35], // ticks between the player's tumbles with nowhere to go
  tumbleMean: 1.2, // radians, about 70°, as E. coli's tumbles
  twistSpeed: 0.2, // radians per tick: a tumble is a slow twist, not a flip
  upkeep: 0.0012, // store per tick: a cell at rest starves in about 14 s from half full
  swimCost: 0.0016, // store per tick while running, with a full flagellum
  bite: 0.05, // store per brick eaten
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

  // Food: hydrogen sprinkled thin everywhere and in patches now and then; bricks
  // from the vent and from every cell that dies; they wear away
  maxFood: 5000,
  ventRate: 0.4, // bricks per tick
  ventSpread: 20,
  sprinkle: 2, // hydrogen per tick anywhere
  patchEvery: 100, // ticks
  patchSize: 34,
  patchBricks: 20, // a store's worth: one division at most, not a feast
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
  phageDecay: 1 / 400,
  phageInflux: 1 / 45, // chance per tick one drifts in from elsewhere
  phagesAtStart: 40, // enough to meet one in the first seconds
  maxPhages: 600,

  // Oxygen, chapter 8's: none without mats to give it off (`oxygen.js`)
  mats: [],
  oxygenRise: 600, // ticks the mats take to fill their own water: 20 seconds at 1×
  oxygenDiffusion: 0.25, // the share of a grid cell passed to each neighbour per tick: the most there can be
  oxygenHarm: 0.008, // store per tick, in water full of it, for a cell with no tolerance
  oxygenFelt: 0.05, // how much it hurts, 0 to 1, before a cell turns away from more
  oxygenTicks: 5400, // the chapter's time: 3 minutes at 1×
  familyGoal: 0, // the player's descendants alive when it is up, 0 for no such goal

  // Partners, chapter 9's (`partners.js`): none in the others
  oxygenAtStart: 0, // 0 to 1, everywhere
  partners: 0, // how many, always
  partnerRadius: 5,
  partnerSwim: 0.35, // slower than any cell with some flagellum, so it can be kept near
  partnerLeak: 0.03, // hydrogen each leaks a tick
  engulfing: 1 / 90, // chance per tick that one touching a cell ends up inside
  lodgersMost: 4,
  lodgerCopying: 1 / 90, // chance per tick and lodger
  breath: 0.001, // store a tick per lodger, in water full of oxygen

  // How near an infected cell the others keep away, warned by its distress: 0 for
  // none, as in chapter 7
  distressRadius: 0,

  // Each life
  cycleTicks: 150, // a cell divides no sooner than this after its own birth: copying its genome takes time (5 s: a daughter does not idle long on half a store)
  divisionGoal: 3, // the goal: divide this many times before the cell dies
  dyingTicks: 40, // the burst, close up, before the camera pulls back
  burstTicks: 35,

  // The camera, which follows the player's cell
  zoom: 2.6,
  cameraEase: 0.12,
}
