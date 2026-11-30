/** The grid cell a point is in, which is where an agent gathers from and gives back to. */
export function cellAt({ columns, rows, cellSize }, x, z) {
  const column = Math.min(columns - 1, Math.max(0, Math.floor(x / cellSize)))
  const row = Math.min(rows - 1, Math.max(0, Math.floor(z / cellSize)))
  return row * columns + column
}

/** A coordinate bounced back off the walls at 0 and `size`. */
export function reflect(value, size) {
  if (value < 0) return -value
  if (value > size) return 2 * size - value
  return value
}
