import {
  createField,
  createGrid,
  sample,
} from "@inglorious/utils/data-structures/field.js"
import { createRng } from "@inglorious/utils/math/rng.js"
import { v } from "@inglorious/utils/v.js"

import { BRICK_TYPES, createEnvironment, feed, wear } from "./environment.js"
import { pushCurrent, stepCurrent } from "./fluid.js"
import { DEFAULT_PARAMETERS } from "./parameters.js"
import { measureFlow, transport } from "./transport.js"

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
  const grid = createGrid(params.width, params.depth, params.gridColumns)
  const environment = createEnvironment(grid, params, rng)

  const fields = {
    u: Float64Array.from(environment.backgroundU),
    v: Float64Array.from(environment.backgroundV),
    temperature: createField(grid).fill(params.ambientTemperature),
    bricks: Array.from({ length: BRICK_TYPES }, () => createField(grid)),
    lipids: createField(grid),
  }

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

  return {
    seed,
    tick: 0,
    params,
    grid,
    environment,
    fields,
    rng: rng.getState(),
    agents,
  }
}

const NO_INPUT = { strokes: [] }

/**
 * Moves the soup on by one tick.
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

  brush(soup, input.strokes)
  stepCurrent(soup)
  feed(soup)
  carry(soup)
  wear(soup)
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

/**
 * Moves the soup on by many ticks. `inputs` maps a tick number to what the player did
 * just before it, so a recorded game plays back exactly.
 */
export function runSoup(soup, ticks, inputs = {}) {
  for (let tick = 0; tick < ticks; tick++) stepSoup(soup, inputs[soup.tick])
  return soup
}

/** Each stroke pushes the current along the drag, around where it passed. */
function brush(soup, strokes) {
  const { brushRadius, brushStrength } = soup.params
  for (const { x, z, dx, dz } of strokes) {
    pushCurrent(soup, {
      x,
      z,
      dx: dx * brushStrength,
      dz: dz * brushStrength,
      radius: brushRadius,
    })
  }
}

/** The current carries heat, bricks and lipids, and each spreads at its own pace. */
function carry({ fields, grid, params }) {
  const { u, v, temperature, bricks, lipids } = fields
  const flow = measureFlow(u, v, grid)
  transport(temperature, flow, params.heatDiffusion)
  for (const field of bricks) transport(field, flow, params.brickDiffusion)
  transport(lipids, flow, params.lipidDiffusion)
}

/** Agents drift with the current where they are, plus Brownian motion, and bounce off the walls. */
function moveAgents({ agents, fields, grid, params }, rng) {
  const { width, depth, brownianStep } = params
  const { u, v } = fields

  for (let index = 0; index < agents.count; index++) {
    const x = agents.x[index]
    const z = agents.z[index]
    agents.x[index] = reflect(
      x + sample(u, grid, x, z) + rng.randomBinomial() * brownianStep,
      width,
    )
    agents.z[index] = reflect(
      z + sample(v, grid, x, z) + rng.randomBinomial() * brownianStep,
      depth,
    )
  }
}

function reflect(value, size) {
  if (value < 0) return -value
  if (value > size) return 2 * size - value
  return value
}
