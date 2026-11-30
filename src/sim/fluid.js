import {
  cellsInCircle,
  sampleCells,
} from "@inglorious/utils/data-structures/field.js"
import { scratch } from "@inglorious/utils/data-structures/scratch.js"

/**
 * Moves the current on by one tick, in the manner of Jos Stam's "Stable Fluids":
 * push towards the background current, spread (viscosity), carry itself along
 * (semi-Lagrangian), remove what would compress the water (projection), then fade and
 * cap the speed. Not a faithful fluid, just a current that moves plausibly.
 *
 * Speeds are in tank units per tick.
 */
export function stepCurrent({ fields, grid, params, environment }) {
  const { u, v } = fields
  const { damping, viscosity, maxSpeed, pressureIterations } = params

  pushTowardsBackground(u, v, environment, damping)
  diffuse(u, grid, viscosity)
  diffuse(v, grid, viscosity)
  selfAdvect(u, v, grid)
  project(u, v, grid, pressureIterations)
  fadeAndCap(u, v, grid, damping, maxSpeed * grid.cellSize)
  closeWalls(u, v, grid)
}

/**
 * Adds a push to the current over a circle, strongest at its centre: what a stroke of
 * the player's brush does.
 */
export function pushCurrent({ fields, grid }, { x, z, dx, dz, radius }) {
  const { indices, weights } = cellsInCircle(grid, x, z, radius)
  for (let cell = 0; cell < indices.length; cell++) {
    fields.u[indices[cell]] += dx * weights[cell]
    fields.v[indices[cell]] += dz * weights[cell]
  }
}

/** How much the current compresses or spreads at each cell, in cell units. */
export function divergence(u, v, { columns, rows }, out) {
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column
      const left = column > 0 ? u[index - 1] : -u[index]
      const right = column < columns - 1 ? u[index + 1] : -u[index]
      const below = row > 0 ? v[index - columns] : -v[index]
      const above = row < rows - 1 ? v[index + columns] : -v[index]
      out[index] = 0.5 * (right - left + above - below)
    }
  }
  return out
}

/**
 * Each tick the current moves towards the background by the same share it fades by,
 * so with nothing else going on it settles exactly on the background.
 */
function pushTowardsBackground(u, v, { backgroundU, backgroundV }, damping) {
  for (let index = 0; index < u.length; index++) {
    u[index] += damping * backgroundU[index]
    v[index] += damping * backgroundV[index]
  }
}

function diffuse(field, { columns, rows, cells }, rate) {
  if (!rate) return
  const before = scratch("diffuse-before", cells)
  before.set(field)

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column
      const value = before[index]
      let change = 0
      if (column > 0) change += before[index - 1] - value
      if (column < columns - 1) change += before[index + 1] - value
      if (row > 0) change += before[index - columns] - value
      if (row < rows - 1) change += before[index + columns] - value
      field[index] = value + rate * change
    }
  }
}

function selfAdvect(u, v, grid) {
  const { columns, rows, cellSize, cells } = grid
  const toCells = 1 / cellSize
  const u0 = scratch("advect-u", cells)
  const v0 = scratch("advect-v", cells)
  u0.set(u)
  v0.set(v)

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column
      const fromColumn = column - u0[index] * toCells
      const fromRow = row - v0[index] * toCells
      u[index] = sampleCells(u0, grid, fromColumn, fromRow)
      v[index] = sampleCells(v0, grid, fromColumn, fromRow)
    }
  }
}

/**
 * Takes away the part of the current that piles water up or drains it, which is what
 * turns a push into swirls. Gauss-Seidel in a fixed order, so it stays deterministic.
 */
function project(u, v, grid, iterations) {
  const { columns, rows, cells } = grid
  const div = divergence(u, v, grid, scratch("project-div", cells))
  const pressure = scratch("project-pressure", cells)
  pressure.fill(0)

  // Red-black: cells of one colour only have neighbours of the other, so each half
  // sweep reads nothing it writes, and converges as fast as plain Gauss-Seidel.
  for (let iteration = 0; iteration < iterations; iteration++) {
    for (let colour = 0; colour < 2; colour++) {
      for (let row = 1; row < rows - 1; row++) {
        const first = 1 + ((row + 1 + colour) & 1)
        for (let column = first; column < columns - 1; column += 2) {
          const index = row * columns + column
          pressure[index] =
            (pressure[index - 1] +
              pressure[index + 1] +
              pressure[index - columns] +
              pressure[index + columns] -
              div[index]) *
            0.25
        }
      }
      for (let row = 0; row < rows; row++) {
        const step =
          row === 0 || row === rows - 1 ? 1 : Math.max(1, columns - 1)
        for (let column = 0; column < columns; column += step) {
          if (((row + column) & 1) === colour) {
            relaxBorder(pressure, div, columns, rows, row, column)
          }
        }
      }
    }
  }

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column
      const here = pressure[index]
      const left = column > 0 ? pressure[index - 1] : here
      const right = column < columns - 1 ? pressure[index + 1] : here
      const below = row > 0 ? pressure[index - columns] : here
      const above = row < rows - 1 ? pressure[index + columns] : here
      u[index] -= 0.5 * (right - left)
      v[index] -= 0.5 * (above - below)
    }
  }
}

function relaxBorder(pressure, div, columns, rows, row, column) {
  const index = row * columns + column
  let sum = -div[index]
  let neighbours = 0
  if (column > 0) {
    sum += pressure[index - 1]
    neighbours++
  }
  if (column < columns - 1) {
    sum += pressure[index + 1]
    neighbours++
  }
  if (row > 0) {
    sum += pressure[index - columns]
    neighbours++
  }
  if (row < rows - 1) {
    sum += pressure[index + columns]
    neighbours++
  }
  pressure[index] = sum / neighbours
}

function fadeAndCap(u, v, grid, damping, maxSpeed) {
  const keep = 1 - damping
  const limit = maxSpeed * maxSpeed
  for (let index = 0; index < u.length; index++) {
    const x = u[index] * keep
    const z = v[index] * keep
    const squared = x * x + z * z
    const scale = squared > limit ? maxSpeed / Math.sqrt(squared) : 1
    u[index] = x * scale
    v[index] = z * scale
  }
}

/** Water does not flow through the walls. */
function closeWalls(u, v, { columns, rows }) {
  for (let row = 0; row < rows; row++) {
    u[row * columns] = 0
    u[row * columns + columns - 1] = 0
  }
  for (let column = 0; column < columns; column++) {
    v[column] = 0
    v[(rows - 1) * columns + column] = 0
  }
}
