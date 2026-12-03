/**
 * The shape of a strand. An RNA strand is supple: it bends every few bricks, so in
 * water a long one meanders, neither a rod nor a clump, and how it bends depends on its
 * sequence. Here each bond turns by an angle set by the two bricks it joins (`FOLD`),
 * so the same sequence always takes the same shape, and adding a brick at either end
 * leaves the rest as it was. The strand's `angle` turns the whole shape.
 *
 * The rules use the shape for touching (a strand reaches as far as its furthest
 * brick from its centre); the drawing lays the bricks out the same way, with a small
 * wave on top.
 */
export const BRICK_SPACING = 6 // between the centres of two bonded bricks

// The turn of a bond, in radians, by the bricks it joins: FOLD[first][second].
// Fixed numbers, mixed in sign and at most about 53°, so that a strand meanders
// like a worm: it turns at every bond, but gently, and a long one is a loose
// wavy string rather than a tight clump.
const FOLD = [
  [0.72, -0.32, 0.88, -0.8],
  [0.24, 0.84, -0.64, 0.48],
  [-0.92, 0.4, 0.6, -0.24],
  [0.56, -0.84, 0.16, 0.76],
]

/** The turn of the bond after position `at` in a row of bricks. */
export function turnAt(bricks, offset, at) {
  return FOLD[bricks[offset + at]][bricks[offset + at + 1]]
}

/**
 * Lays out `length` bricks from `bricks[offset]` on, as x, z pairs in `points`,
 * around their centre: the first bond points along `angle` plus its own turn, each
 * next one turns again. `bend(bond)` adds a turn of the drawing's own.
 */
export function layOut(bricks, offset, length, angle, points, bend = noBend) {
  let x = 0
  let z = 0
  let direction = angle
  points[0] = 0
  points[1] = 0
  for (let brick = 1; brick < length; brick++) {
    direction += turnAt(bricks, offset, brick - 1) + bend(brick - 1)
    x += Math.cos(direction) * BRICK_SPACING
    z += Math.sin(direction) * BRICK_SPACING
    points[brick * 2] = x
    points[brick * 2 + 1] = z
  }
  const [centreX, centreZ] = meanOf(points, 0, length)
  for (let brick = 0; brick < length; brick++) {
    points[brick * 2] -= centreX
    points[brick * 2 + 1] -= centreZ
  }
  return points
}

/** The mean of the points from `from` (included) to `to` (excluded). */
export function meanOf(points, from, to) {
  let sumX = 0
  let sumZ = 0
  for (let brick = from; brick < to; brick++) {
    sumX += points[brick * 2]
    sumZ += points[brick * 2 + 1]
  }
  const count = Math.max(1, to - from)
  return [sumX / count, sumZ / count]
}

/** How far the furthest of `length` laid-out points is from their centre. */
export function reachOf(points, length) {
  let furthest = 0
  for (let brick = 0; brick < length; brick++) {
    furthest = Math.max(
      furthest,
      Math.hypot(points[brick * 2], points[brick * 2 + 1]),
    )
  }
  return furthest
}

function noBend() {
  return 0
}
