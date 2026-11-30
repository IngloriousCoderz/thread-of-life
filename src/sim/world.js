import {
  createField,
  createGrid,
} from "@inglorious/utils/data-structures/field.js"
import { v } from "@inglorious/utils/v.js"

import {
  BRICK_TYPES,
  createEnvironment,
  feed,
  updateSources,
  wear,
} from "./environment.js"
import { pushCurrent, stepCurrent } from "./fluid.js"
import { measureFlow, transport } from "./transport.js"

/**
 * The world every chapter plays in: the tank, its current, heat, bricks and lipids,
 * the hot sources and the player's brush. A chapter builds its soup on top of it,
 * adding its own life (see `src/chapters/chapter-1/sim/soup.js`), and shares one
 * random generator with it within a tick.
 *
 * @param {{ seed: number, params: Object }} options - `params` complete, as a chapter's defaults merged with a tank's.
 * @param {Object} rng - From `createRng`; the chapter saves its state in the soup.
 */
export function createWorld({ seed, params }, rng) {
  const grid = createGrid(params.width, params.depth, params.gridColumns)
  const environment = createEnvironment(grid, params, rng)

  return {
    seed,
    tick: 0,
    params,
    grid,
    environment,
    fields: {
      u: Float64Array.from(environment.backgroundU),
      v: Float64Array.from(environment.backgroundV),
      temperature: createField(grid).fill(params.ambientTemperature),
      bricks: Array.from({ length: BRICK_TYPES }, () => createField(grid)),
      lipids: createField(grid),
    },
  }
}

/**
 * Moves the world on by one tick: sources come and go, the brush pushes, the current
 * settles and carries heat, bricks and lipids, and they wear away. It changes the
 * soup it is given; the chapter moves its life and the tick on afterwards.
 *
 * @param {Object} soup
 * @param {{ strokes: { x: number, z: number, dx: number, dz: number }[] }} input - Brush strokes, from `strokesAlong`.
 * @param {Object} rng
 */
export function stepWorld(soup, input, rng) {
  updateSources(soup, rng)
  brush(soup, input.strokes)
  stepCurrent(soup)
  feed(soup)
  carry(soup)
  wear(soup)
}

/** The size of the tank, as an engine size. */
export function tankSize({ params }) {
  return v(params.width, 0, params.depth)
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
