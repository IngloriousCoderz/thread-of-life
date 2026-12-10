import {
  cellsInCircle,
  createField,
} from "@inglorious/utils/data-structures/field.js"
import { measureFlow, transport } from "@inglorious/utils/physics/transport.js"

/**
 * Hydrogen, the simple food a pump turns into bricks: a field of its own, given off
 * by cool seeps (`params.seeps`) far from the hot source, carried by the current
 * like the bricks, and slowly lost. A cell's pumps take it from the water where the
 * cell is (`cells.js`), so a seep feeds a colony of a size, and the water between
 * the source and the seep feeds nobody. Seeps give no heat and keep no current
 * turning: the water about them is still.
 */

/** The field, and the grid cells each seep covers, sharing its rate among them. */
export function createHydrogen(grid, params) {
  return {
    field: createField(grid),
    seeps: params.seeps.map(({ x, z }) => {
      const { indices, weights } = cellsInCircle(
        grid,
        x,
        z,
        params.sourceRadius,
      )
      const sum = weights.reduce((total, weight) => total + weight, 0)
      return { x, z, indices, share: weights.map((weight) => weight / sum) }
    }),
  }
}

/** One tick: the seeps give off `seepRate`, the current carries it, `hydrogenDecay` of it goes. */
export function stepHydrogen({ fields, grid, hydrogen, params }) {
  const { field, seeps } = hydrogen
  for (const { indices, share } of seeps) {
    for (let cell = 0; cell < indices.length; cell++) {
      field[indices[cell]] += params.seepRate * share[cell]
    }
  }
  transport(field, measureFlow(fields.u, fields.v, grid), params.brickDiffusion)
  const keep = 1 - params.hydrogenDecay
  for (let index = 0; index < field.length; index++) field[index] *= keep
}
