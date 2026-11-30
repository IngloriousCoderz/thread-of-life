import { scratch } from "@inglorious/utils/data-structures/scratch.js"

/**
 * Works out, once per tick, how fast the current crosses each face between two cells,
 * in cells per tick, and how much each cell would send downstream. Every field carried
 * that tick shares these.
 */
export function measureFlow(u, v, grid) {
  const { columns, rows, cellSize, cells } = grid
  const half = 0.5 / cellSize
  const across = scratch("flow-across", cells) // face between a cell and the one on its right
  const up = scratch("flow-up", cells) // face between a cell and the one above it
  const outflow = scratch("flow-out", cells)
  const faces = scratch("flow-faces", cells)

  outflow.fill(0)
  faces.fill(0)

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column

      if (column < columns - 1) {
        const speed = (u[index] + u[index + 1]) * half
        across[index] = speed
        if (speed > 0) outflow[index] += speed
        else outflow[index + 1] -= speed
        faces[index]++
        faces[index + 1]++
      }

      if (row < rows - 1) {
        const above = index + columns
        const speed = (v[index] + v[above]) * half
        up[index] = speed
        if (speed > 0) outflow[index] += speed
        else outflow[above] -= speed
        faces[index]++
        faces[above]++
      }
    }
  }

  return { grid, across, up, outflow, faces }
}

/**
 * Carries a concentration along the current and spreads it out, without creating or
 * losing any of it.
 *
 * Every shared face between two cells passes an amount from one cell to the other: the
 * current pushes it downstream (upwind), diffusion moves a share both ways. What leaves
 * one cell is exactly what enters its neighbour, and nothing crosses the walls, so the
 * total only changes through sources and decay. A cell never gives away more than it
 * holds: when its outflows add up to more than all of it, they are scaled down.
 *
 * @param {Float64Array} field - Amount per cell, changed in place.
 * @param {Object} flow - From `measureFlow`.
 * @param {number} diffusion - Share of a cell passed to each neighbour per tick.
 */
export function transport(field, flow, diffusion) {
  const { grid, across, up, outflow, faces } = flow
  const { columns, rows, cells } = grid
  const share = scratch("transport-share", cells)
  const next = scratch("transport-next", cells)

  for (let index = 0; index < cells; index++) {
    const out = outflow[index] + faces[index] * diffusion
    share[index] = out > 1 ? field[index] / out : field[index]
  }

  // Each cell loses what it sends through its faces and gains what its neighbours send
  // it. Summing per cell rather than per face never writes a cell twice.
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column
      let amount =
        field[index] -
        share[index] * (outflow[index] + faces[index] * diffusion)

      if (column > 0) {
        const speed = across[index - 1]
        amount += ((speed > 0 ? speed : 0) + diffusion) * share[index - 1]
      }
      if (column < columns - 1) {
        const speed = across[index]
        amount += ((speed < 0 ? -speed : 0) + diffusion) * share[index + 1]
      }
      if (row > 0) {
        const speed = up[index - columns]
        amount += ((speed > 0 ? speed : 0) + diffusion) * share[index - columns]
      }
      if (row < rows - 1) {
        const speed = up[index]
        amount +=
          ((speed < 0 ? -speed : 0) + diffusion) * share[index + columns]
      }

      next[index] = amount
    }
  }

  field.set(next)
}
