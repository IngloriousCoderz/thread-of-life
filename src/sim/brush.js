import { split } from "@inglorious/utils/math/segment.js"

/**
 * Turns a drag from one point to another into strokes for the soup to apply.
 *
 * A fast drag can cover more than the brush in one event, so it is cut into pieces no
 * longer than `spacing`, each pushing along the drag by its own length: the current
 * gets pushed all along the way, and the total push is the same however finely the
 * pointer reported it.
 *
 * @param {number[]} from - Where the drag was, as `v(x, 0, z)`.
 * @param {number[]} to - Where it is now.
 * @param {number} spacing - The longest a piece may be.
 * @returns {{ x: number, z: number, dx: number, dz: number }[]} Stroke centres and pushes, in tank units.
 */
export function strokesAlong(from, to, spacing) {
  return split({ from, to }, spacing).map(({ from: start, to: end }) => ({
    x: (start[0] + end[0]) / 2,
    z: (start[2] + end[2]) / 2,
    dx: end[0] - start[0],
    dz: end[2] - start[2],
  }))
}
