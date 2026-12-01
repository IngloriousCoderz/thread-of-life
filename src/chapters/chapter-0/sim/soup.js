import { createRng } from "@inglorious/utils/math/rng.js"

import { createWorld, stepWorld } from "../../../sim/world.js"
import { DEFAULT_PARAMETERS } from "./parameters.js"
import {
  breakStrands,
  checkGoal,
  createStrands,
  joinStrands,
  moveStrands,
  NOT_YET,
  scatterBricks,
} from "./strands.js"

/**
 * Chapter 0's soup: the world, zoomed in on bricks that bond into strands. Plain
 * numbers and typed arrays, with the random generator's state, like chapter 1's.
 */
export function createSoup({ seed = 0, parameters = {} } = {}) {
  const params = { ...DEFAULT_PARAMETERS, ...parameters }
  const rng = createRng(seed)
  const soup = createWorld({ seed, params }, rng)
  soup.strands = createStrands(params.brickCount)
  soup.longest = 1
  soup.copyingAt = NOT_YET
  soup.founder = null // the strand that reached the goal, once one has
  scatterBricks(soup, rng)
  soup.rng = rng.getState()
  return soup
}

const NO_INPUT = { strokes: [] }

/** Moves the soup on by one tick: the world first, then the bricks. */
export function stepSoup(soup, input = NO_INPUT) {
  const rng = createRng({ state: soup.rng })

  stepWorld(soup, input, rng)
  moveStrands(soup, rng)
  joinStrands(soup, rng)
  breakStrands(soup, rng)

  soup.rng = rng.getState()
  soup.tick += 1
  checkGoal(soup)
  return soup
}

/** Moves the soup on by many ticks; `inputs` maps a tick to what the player did before it. */
export function runSoup(soup, ticks, inputs = {}) {
  for (let tick = 0; tick < ticks; tick++) stepSoup(soup, inputs[soup.tick])
  return soup
}
