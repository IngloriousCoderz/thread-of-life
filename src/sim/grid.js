/**
 * The hidden grid the continuous fields live on.
 *
 * The tank is continuous: agents have float positions. Fields (current, temperature,
 * concentrations) are continuous too, but to compute them they are stored per square
 * cell and read back at any point by bilinear interpolation between cell centres.
 * Columns run along x, rows along z; index = row * columns + column.
 */
export function createGrid({ width, depth, gridColumns }) {
  const cellSize = width / gridColumns
  const columns = gridColumns
  const rows = Math.max(1, Math.round(depth / cellSize))

  return { columns, rows, cellSize, cells: columns * rows }
}

export function createField(grid) {
  return new Float64Array(grid.cells)
}

/** Sum of every cell of a field. */
export function total(field) {
  let sum = 0
  for (let index = 0; index < field.length; index++) sum += field[index]
  return sum
}

/** A field's value at a point of the tank. */
export function sample(field, grid, x, z) {
  return sampleCells(
    field,
    grid,
    x / grid.cellSize - 0.5,
    z / grid.cellSize - 0.5,
  )
}

/** A field's value at a point given in cell units, where cell centres are integers. */
export function sampleCells(field, { columns, rows }, column, row) {
  const fx = clamp(column, 0, columns - 1)
  const fz = clamp(row, 0, rows - 1)
  const c0 = Math.floor(fx)
  const r0 = Math.floor(fz)
  const c1 = Math.min(c0 + 1, columns - 1)
  const r1 = Math.min(r0 + 1, rows - 1)
  const tx = fx - c0
  const tz = fz - r0

  const bottom =
    field[r0 * columns + c0] * (1 - tx) + field[r0 * columns + c1] * tx
  const top =
    field[r1 * columns + c0] * (1 - tx) + field[r1 * columns + c1] * tx
  return bottom * (1 - tz) + top * tz
}

/** Where a cell's centre lies in the tank. */
export function cellCenter({ columns, cellSize }, index) {
  const column = index % columns
  const row = (index - column) / columns
  return [(column + 0.5) * cellSize, (row + 0.5) * cellSize]
}

/**
 * The cells whose centre lies within a circle, each weighted by a linear falloff from
 * 1 at the centre to 0 at the edge. The weights of a circle smaller than a cell fall
 * back to the one cell under its centre.
 */
export function cellsInCircle(grid, x, z, radius) {
  const { columns, rows, cellSize } = grid
  const indices = []
  const weights = []

  const fromColumn = Math.max(0, Math.floor((x - radius) / cellSize))
  const toColumn = Math.min(columns - 1, Math.floor((x + radius) / cellSize))
  const fromRow = Math.max(0, Math.floor((z - radius) / cellSize))
  const toRow = Math.min(rows - 1, Math.floor((z + radius) / cellSize))

  for (let row = fromRow; row <= toRow; row++) {
    for (let column = fromColumn; column <= toColumn; column++) {
      const dx = (column + 0.5) * cellSize - x
      const dz = (row + 0.5) * cellSize - z
      const distance = Math.hypot(dx, dz)
      if (distance < radius) {
        indices.push(row * columns + column)
        weights.push(1 - distance / radius)
      }
    }
  }

  if (!indices.length) {
    const column = clamp(Math.floor(x / cellSize), 0, columns - 1)
    const row = clamp(Math.floor(z / cellSize), 0, rows - 1)
    indices.push(row * columns + column)
    weights.push(1)
  }

  return {
    indices: Int32Array.from(indices),
    weights: Float64Array.from(weights),
  }
}

const buffers = new Map()

/**
 * A scratch array, reused across ticks to spare the garbage collector. It is not
 * part of the state: whoever takes one fills it before reading it.
 */
export function scratch(name, length) {
  const key = `${name}:${length}`
  let buffer = buffers.get(key)
  if (!buffer) {
    buffer = new Float64Array(length)
    buffers.set(key, buffer)
  }
  return buffer
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value
}
