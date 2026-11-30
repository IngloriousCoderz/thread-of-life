import { WORLD_PARAMETERS } from "../../../sim/parameters.js"

/**
 * Starting values for chapter 1's soup: the world's, plus replicators and
 * protocells. Points to tune with the batch runs, not decisions: see
 * docs/primordial-soup-technical-design.md.
 */
export const DEFAULT_PARAMETERS = {
  ...WORLD_PARAMETERS,

  // Replicators
  initialAgents: 50,
  initialSpread: 60, // around the first hot source
  initialParasites: 0, // of the first replicators, how many start without their replicase
  agentCapacity: 4096,
  wanderSpeed: 0.1, // typical speed of their own meandering
  wanderPersistence: 0.95, // how much of it carries over from tick to tick
  gatherRate: 1, // bricks of each type taken from the water per tick
  hotThreshold: 0.5, // warm enough to separate the strands
  coldThreshold: 0.2, // cool enough to assemble a copy
  baseCopyTicks: 60,
  mineralSpeedup: 2,
  baseError: 0.01,
  parasiteReach: 40, // a free parasite finds a replicase to copy it this far away: water mixes
  replicaseLoss: 0, // chance of a copy dropping the replicase, in errors per symbol: a parasite is born (on in the "parasites" tank)
  mutationReach: 2, // a wrong brick may come from this many cells around: 5 × 5
  fidelityEffect: 0.9,
  baseDecay: 0.0004,
  decayStabilityEffect: 0.8,
  birthRadius: 6,
  crowdRadius: 10,
  maxCrowd: 4, // replicators within the crowd radius, the parent included

  // Protocells
  cellCapacity: 512,
  lipidThreshold: 1, // lipids per cell above which a replicator may end up in a membrane
  encapsulationRate: 0.01, // chance per tick, times affinity, times lipids above the threshold
  membraneLipids: 3, // what a membrane is made of; a protocell needs twice as much to divide
  lipidUptake: 0.02, // lipids a membrane takes up from the water per tick, to grow
  cellDecay: 0.5, // replicators inside break down at this share of the rate outside
  permeability: 0.5, // bricks come in at this share of what the replicators inside would gather outside
  cellStore: 8, // bricks of each type a protocell keeps in store
  cellSplit: 8, // a protocell divides once it holds more replicators than this
  cellRadius: 8, // how far from the centre its replicators stay, with two inside; it grows with them
  cellWander: 0.3, // protocells are bigger, so they wander less
}
