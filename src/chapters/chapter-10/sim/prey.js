import {
  addTo,
  createPool,
  removeFrom,
} from "@inglorious/utils/data-structures/pool.js"

/**
 * The bacteria chapter 10's eaters live on: they drift about, wandering, and new
 * ones come while there is room (`prey`), the slower the fuller the water: born of
 * another, or, the emptier the water, drifting in at a wall, so they never run out.
 * Some are green, cyanobacteria (`greenShare`), and breed true.
 */

const TURN = 0.3 // radians a tick at most

export function createPrey(params, rng) {
  const prey = createPool(params.prey, {
    x: Float64Array,
    z: Float64Array,
    heading: Float64Array,
    green: Uint8Array,
    eaten: Uint8Array,
  })
  for (let one = 0; one < params.prey; one++) {
    const index = addTo(prey)
    prey.x[index] = rng.random() * params.width
    prey.z[index] = rng.random() * params.depth
    prey.heading[index] = rng.random() * Math.PI * 2
    prey.green[index] = rng.random() < params.greenShare ? 1 : 0
  }
  return prey
}

/** Those eaten are gone; the others swim on, and a new one may come. */
export function stepPrey({ params, prey }, rng) {
  const { width, depth, preySwim } = params
  for (let index = prey.count - 1; index >= 0; index--) {
    if (prey.eaten[index]) {
      removeFrom(prey, index)
      continue
    }
    prey.heading[index] += (rng.random() - 0.5) * 2 * TURN
    const heading = prey.heading[index]
    const x = prey.x[index] + Math.cos(heading) * preySwim
    const z = prey.z[index] + Math.sin(heading) * preySwim
    if (x < 0 || x > width) prey.heading[index] = Math.PI - heading
    else prey.x[index] = x
    if (z < 0 || z > depth) prey.heading[index] = -prey.heading[index]
    else prey.z[index] = z
  }
  const room = 1 - prey.count / params.prey
  if (rng.random() >= params.preyGrowth * room) return
  if (rng.random() < room) {
    driftIn({ params, prey }, rng)
    return
  }
  const mother = rng.random(prey.count - 1)
  const born = addTo(prey)
  prey.x[born] = prey.x[mother]
  prey.z[born] = prey.z[mother]
  prey.green[born] = prey.green[mother]
  prey.heading[born] = prey.heading[mother] + Math.PI
}

/** One from elsewhere, at the left or the right wall, heading in. */
function driftIn({ params, prey }, rng) {
  const born = addTo(prey)
  const left = rng.random() < 0.5
  prey.x[born] = left ? 0 : params.width
  prey.z[born] = rng.random() * params.depth
  prey.heading[born] = left ? 0 : Math.PI
  prey.green[born] = rng.random() < params.greenShare ? 1 : 0
}
