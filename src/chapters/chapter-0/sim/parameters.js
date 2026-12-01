import { WORLD_PARAMETERS } from "../../../sim/parameters.js"

/**
 * Starting values for chapter 0's soup: the world's, zoomed in on single bricks, one
 * warm source and one mineral surface, plus the bricks and the rules that join them
 * into strands. Points to tune with the batch runs, not decisions: see
 * docs/primordial-soup-technical-design.md.
 */
export const DEFAULT_PARAMETERS = {
  ...WORLD_PARAMETERS,

  // One source that lasts, whose pore warms the water; its bricks are the
  // particles below, not the world's brick fields.
  sources: [{ x: 200, z: 300 }],
  sourcesAlive: 0,
  sourceBrickRate: 0,
  lipidZones: [],
  minerals: [{ x: 600, z: 300, radius: 60 }],

  // Bricks, each a particle; a strand is bricks bonded in a row
  brickCount: 150,
  wanderSpeed: 0.1, // as chapter 1's replicators
  wanderPersistence: 0.95,
  mineralGrip: 0, // the share of the current a mineral surface holds its bricks against (the "grip" tank tries it)
  contactRadius: 8, // two strands this close may bond end to end
  joinOnMineral: 0.05, // chance per tick that two strands in contact bond, on a mineral surface
  joinInPore: 0.02, // and in a source's warm pore; in open water they never bond
  breakInWater: 0.001, // chance per tick that each bond breaks in open water; minerals and pores shelter them
  goalLength: 32, // a strand this long starts copying itself: the chapter's goal, as long as chapter 1's genomes
}
