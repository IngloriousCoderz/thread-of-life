import { createRng } from "@inglorious/utils/math/rng.js"
import { v } from "@inglorious/utils/v.js"

import { DEFAULT_PARAMETERS } from "./parameters.js"

/**
 * The whole state of the soup, as plain numbers and typed arrays.
 *
 * The random generator's state lives here too, so the same seed and the same inputs
 * always lead to the same soup: that is what tests, batch runs and rewinding rely on.
 * Agents are kept as one typed array per property rather than one object with a `v()`
 * position per agent: a tick touches a few arrays instead of allocating thousands of
 * vectors, about 13 times faster with 5,000 agents. Outside the hot loops, read them
 * as vectors with `agentPosition`.
 */
export function createSoup({ seed = 0, parameters = {} } = {}) {
  const params = { ...DEFAULT_PARAMETERS, ...parameters }
  const rng = createRng(seed)

  const agents = {
    count: 0,
    x: new Float64Array(params.agentCapacity),
    z: new Float64Array(params.agentCapacity),
  }

  for (let index = 0; index < params.initialAgents; index++) {
    agents.x[index] = rng.random(0, params.width)
    agents.z[index] = rng.random(0, params.depth)
  }
  agents.count = params.initialAgents

  return { seed, tick: 0, params, rng: rng.getState(), agents }
}

/**
 * Moves the soup on by one tick.
 *
 * It changes the soup it is given, for speed: in the game the store has already
 * handed it a copy, and a batch run owns its soup. The result depends only on the
 * soup and the input.
 */
export function stepSoup(soup) {
  const rng = createRng({ state: soup.rng })

  moveAgents(soup, rng)

  soup.rng = rng.getState()
  soup.tick += 1
  return soup
}

/** Where an agent is, as an engine position. For use outside the hot loops. */
export function agentPosition({ agents }, index) {
  return v(agents.x[index], 0, agents.z[index])
}

/** The size of the tank, as an engine size. */
export function tankSize({ params }) {
  return v(params.width, 0, params.depth)
}

/** Moves the soup on by many ticks. */
export function runSoup(soup, ticks) {
  for (let tick = 0; tick < ticks; tick++) stepSoup(soup)
  return soup
}

/** Brownian motion, bounced off the walls of the tank. */
function moveAgents({ agents, params }, rng) {
  const { width, depth, diffusion } = params

  for (let index = 0; index < agents.count; index++) {
    agents.x[index] = reflect(
      agents.x[index] + rng.randomBinomial() * diffusion,
      width,
    )
    agents.z[index] = reflect(
      agents.z[index] + rng.randomBinomial() * diffusion,
      depth,
    )
  }
}

function reflect(value, size) {
  if (value < 0) return -value
  if (value > size) return 2 * size - value
  return value
}
