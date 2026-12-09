import { scratch } from "@inglorious/utils/data-structures/scratch.js"

import { cellAt, reflect } from "./space.js"

const NONE = -1

/**
 * Solid bodies: discs that never overlap. Two closer than the sum of their radii
 * are pushed apart, each by half the overlap, along the line between their centres;
 * two on top of each other, apart along x, the lower index to the left. Once a
 * tick, after moving, so a crowd settles over a few ticks rather than at once.
 *
 * Pairs are found through the world's grid: each body is filed under its grid cell
 * (scratch lists, rebuilt every call), and looked for as far as two of the largest
 * radius reach.
 *
 * @param {{ x: Float64Array, z: Float64Array, count: number }} bodies - A pool.
 * @param {Object} grid - The world's grid.
 * @param {Object} options
 * @param {number | ((index: number) => number)} options.radius - Each body's radius.
 * @param {number} [options.largest] - The largest radius, if `radius` is a function.
 * @param {number} options.width - The tank's, to keep bodies inside it.
 * @param {number} options.depth
 * @param {{ dx: Float64Array, dz: Float64Array }} [options.moved] - Arrays that add up
 *   how far each body moved this tick, for whatever moves with it.
 * @param {(index: number) => boolean} [options.skip] - Bodies that are not there.
 */
export function separate(bodies, grid, options) {
  const { radius, width, depth, moved, skip } = options
  const radiusOf = typeof radius === "number" ? () => radius : radius
  const largest = options.largest ?? radius
  const { columns, rows, cellSize } = grid
  const first = scratch("solid-first", columns * rows, Int32Array)
  const next = scratch(
    "solid-next",
    bodies.capacity ?? bodies.count,
    Int32Array,
  )
  first.fill(NONE)
  for (let index = 0; index < bodies.count; index++) {
    if (skip?.(index)) continue
    const at = cellAt(grid, bodies.x[index], bodies.z[index])
    next[index] = first[at]
    first[at] = index
  }

  const span = Math.ceil((2 * largest) / cellSize)
  for (let index = 0; index < bodies.count; index++) {
    if (skip?.(index)) continue
    const own = radiusOf(index)
    const column = Math.min(columns - 1, Math.floor(bodies.x[index] / cellSize))
    const row = Math.min(rows - 1, Math.floor(bodies.z[index] / cellSize))
    for (
      let r = Math.max(0, row - span);
      r <= Math.min(rows - 1, row + span);
      r++
    ) {
      for (
        let c = Math.max(0, column - span);
        c <= Math.min(columns - 1, column + span);
        c++
      ) {
        for (
          let other = first[r * columns + c];
          other !== NONE;
          other = next[other]
        ) {
          if (other <= index) continue
          const reach = own + radiusOf(other)
          const dx = bodies.x[other] - bodies.x[index]
          const dz = bodies.z[other] - bodies.z[index]
          const distance = Math.hypot(dx, dz)
          if (distance >= reach) continue
          const [ux, uz] =
            distance > 0 ? [dx / distance, dz / distance] : [1, 0]
          const push = (reach - distance) / 2
          shift(bodies, index, -ux * push, -uz * push, width, depth, moved)
          shift(bodies, other, ux * push, uz * push, width, depth, moved)
        }
      }
    }
  }
}

function shift(bodies, index, dx, dz, width, depth, moved) {
  const x = bodies.x[index]
  const z = bodies.z[index]
  bodies.x[index] = reflect(x + dx, width)
  bodies.z[index] = reflect(z + dz, depth)
  if (!moved) return
  moved.dx[index] += bodies.x[index] - x
  moved.dz[index] += bodies.z[index] - z
}
