import { WORLD_PARAMETERS } from "../../../sim/parameters.js"

/**
 * Starting values for chapter 10's soup: still water, bacteria to eat, and eaters,
 * cells with a nucleus and mitochondria that steer where they like and swallow whole
 * whatever is smaller. Distances in tank units, speeds in units per tick, rates and
 * chances per tick, masses in new eaters: one is born with 1 and divides at 2.
 */
export const DEFAULT_PARAMETERS = {
  ...WORLD_PARAMETERS,

  // nothing in the world but the water
  sources: [],
  sourcesAlive: 0,
  sourceBrickRate: 0,
  lipidZones: [],
  minerals: [],

  // The eaters
  eaterRadius: 16, // of one of mass 1: its area grows with its mass
  swim: 2, // speed of one of mass 1
  slowing: 0.15, // the bigger the slower: speed falls as mass to this power; a little, so a big one still catches a small one
  turn: 0.14, // radians a tick, at most
  glide: 0.2, // the share of the gap to the speed it wants that it closes each tick
  divideAt: 2,
  starveAt: 0.5,
  upkeep: 0.0006, // the share of its mass it burns a tick: doing nothing, it lasts 38 s
  bigger: 1.15, // how many times another's mass it needs to swallow it
  eaterMeal: 0.5, // the share of a swallowed eater's mass that it keeps
  maxEaters: 24,

  // The others: strangers hunt by the same rules as the player's family
  strangers: 5, // new ones come in while there are fewer
  strangersMost: 7, // and no more are born
  strangerChance: 1 / 120, // that one comes in, at the wall farthest from the player
  strangerSizes: [0.7, 1.5], // the masses they come with: some to eat, some to fear
  strangerPace: 0.75, // of the player's speed: one can be outrun, or caught
  sight: 110,
  sisters: 1, // of the player's cell, at the start

  // The bacteria
  prey: 48, // as many as the water holds
  preyGrowth: 0.2, // chance of a new one, times the share of room left
  preyRadius: 5,
  preySwim: 0.5,
  preyMeal: 0.07, // the mass each gives
  greenShare: 0.2, // of them cyanobacteria

  // The goal, and each life
  divisionGoal: 3,
  dyingTicks: 40,
  mealTicks: 60, // how long a meal shows inside

  // The camera
  zoom: 1.9,
  cameraEase: 0.12,
}
