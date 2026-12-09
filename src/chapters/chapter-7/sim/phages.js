import {
  addTo,
  createPool,
  removeFrom,
} from "@inglorious/utils/data-structures/pool.js"

/**
 * Viruses (phages, the commonest killer of bacteria in the sea) float in the water,
 * carried, never swimming. One that touches a cell gets in, and the cell's own
 * machinery makes copies of it: the cell trembles, stops dividing, and bursts from
 * inside, the copies spilling out to float on (see `infect` and `die` in
 * `cells.js`). They are made only inside cells, never from the bricks in the water;
 * in the water they wear out, and a few drift in from elsewhere, so they never vanish
 * for good. Chapter 5's parasite again: a strand copied by someone else's machinery.
 */

export function createPhages(capacity) {
  return createPool(capacity, {
    x: Float64Array,
    z: Float64Array,
    vx: Float64Array,
    vz: Float64Array,
    angle: Float64Array,
  })
}

/** A virus at `x, z`, moving off at `vx, vz` (out of a burst cell), if there is room. */
export function addPhage({ phages }, x, z, rng, vx = 0, vz = 0) {
  const index = addTo(phages)
  if (index < 0) return
  phages.x[index] = x
  phages.z[index] = z
  phages.vx[index] = vx
  phages.vz[index] = vz
  phages.angle[index] = rng.random() * Math.PI * 2
}

/**
 * Viruses drift and wear out; `land(x, z)` is called for each that is still in the
 * water, and returns whether it got into a cell there, and so is gone.
 */
export function stepPhages(soup, rng, land) {
  const { phages, params } = soup
  const { width, depth, phageDamping, phageWander, phageDecay } = params
  if (rng.random() < params.phageInflux) {
    addPhage(soup, rng.random() * width, rng.random() * depth, rng)
  }
  for (let index = phages.count - 1; index >= 0; index--) {
    phages.vx[index] *= phageDamping
    phages.vz[index] *= phageDamping
    const x = clamp(
      phages.x[index] +
        phages.vx[index] +
        (rng.random() - 0.5) * 2 * phageWander,
      0,
      width,
    )
    const z = clamp(
      phages.z[index] +
        phages.vz[index] +
        (rng.random() - 0.5) * 2 * phageWander,
      0,
      depth,
    )
    phages.x[index] = x
    phages.z[index] = z
    phages.angle[index] += (rng.random() - 0.5) * 0.2
    if (rng.random() < phageDecay || land(x, z)) removeFrom(phages, index)
  }
}

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value
}
