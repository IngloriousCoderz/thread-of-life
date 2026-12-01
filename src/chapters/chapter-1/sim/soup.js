import { createRng } from "@inglorious/utils/math/rng.js"
import { v } from "@inglorious/utils/v.js"

import { createWorld, stepWorld } from "../../../sim/world.js"
import { DEFAULT_PARAMETERS } from "./parameters.js"
import { createCells, liveCells, moveCells } from "./protocells.js"
import {
  createAgents,
  liveAgents,
  moveAgents,
  seedAgents,
  settleRivals,
} from "./replicators.js"

/**
 * Chapter 1's soup: the world, with replicators and the protocells they may end up
 * in. The whole state is plain numbers and typed arrays. A `founder`, the strand
 * built in chapter 0, gives the first replicators its genome.
 *
 * The random generator's state lives here too, so the same seed and the same inputs
 * always lead to the same soup: that is what tests, batch runs and rewinding rely on.
 * Agents are kept as one typed array per property rather than one object with a `v()`
 * position per agent: a tick touches a few arrays instead of allocating thousands of
 * vectors, about 13 times faster with 5,000 agents. Outside the hot loops, read them
 * as vectors with `agentPosition`.
 */
export function createSoup({ seed = 0, parameters = {}, founder = null } = {}) {
  const params = { ...DEFAULT_PARAMETERS, ...parameters }
  const rng = createRng(seed)
  const soup = createWorld({ seed, params }, rng)
  soup.agents = createAgents(params.agentCapacity)
  soup.cells = createCells(params.cellCapacity)
  seedAgents(soup, rng, founder)
  settleRivals(soup, rng)
  soup.rng = rng.getState()
  return soup
}

const NO_INPUT = { strokes: [] }

/**
 * Moves the soup on by one tick: the world first, then its life.
 *
 * It changes the soup it is given, for speed: in the game the store has already
 * handed it a copy, and a batch run owns its soup. The result depends only on the
 * soup and the input.
 *
 * @param {Object} soup
 * @param {{ strokes: { x: number, z: number, dx: number, dz: number }[] }} [input] - What
 *   the player did since the last tick: brush strokes, from `strokesAlong`.
 */
export function stepSoup(soup, input = NO_INPUT) {
  const rng = createRng({ state: soup.rng })

  stepWorld(soup, input, rng)
  settleRivals(soup, rng)
  moveCells(soup, rng)
  moveAgents(soup, rng)
  liveAgents(soup, rng)
  liveCells(soup, rng)

  soup.rng = rng.getState()
  soup.tick += 1
  return soup
}

/**
 * Moves the soup on by many ticks. `inputs` maps a tick number to what the player did
 * just before it, so a recorded game plays back exactly.
 */
export function runSoup(soup, ticks, inputs = {}) {
  for (let tick = 0; tick < ticks; tick++) stepSoup(soup, inputs[soup.tick])
  return soup
}

/** Where an agent is, as an engine position. For use outside the hot loops. */
export function agentPosition({ agents }, index) {
  return v(agents.x[index], 0, agents.z[index])
}
