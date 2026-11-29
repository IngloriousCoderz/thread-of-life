import {
  cellsInCircle,
  createField,
} from "@inglorious/utils/data-structures/field.js"

export const BRICK_TYPES = 4

/**
 * The fixed parts of the tank, worked out once: which cells each hot source and lipid
 * zone covers, and the background current.
 */
export function createEnvironment(grid, params, rng) {
  return {
    sources: params.sources.map((source) => ({
      ...source,
      ...covered(grid, source),
    })),
    lipidZones: params.lipidZones.map((zone) => ({
      ...zone,
      ...covered(grid, zone),
    })),
    minerals: params.minerals.map((mineral) => ({ ...mineral })),
    ...createBackground(grid, params, rng),
  }
}

/** Sources heat the water and release bricks; lipid zones slowly form lipids. */
export function feed({ fields, environment }) {
  const { temperature, bricks, lipids } = fields

  for (const source of environment.sources) {
    const { indices, weights, share, heat, brickRate, proportions } = source
    for (let cell = 0; cell < indices.length; cell++) {
      const index = indices[cell]
      temperature[index] += heat * weights[cell]
      for (let type = 0; type < BRICK_TYPES; type++) {
        bricks[type][index] += brickRate * proportions[type] * share[cell]
      }
    }
  }

  for (const { indices, share, rate } of environment.lipidZones) {
    for (let cell = 0; cell < indices.length; cell++) {
      lipids[indices[cell]] += rate * share[cell]
    }
  }
}

/** Heat leaks away towards the ambient temperature; bricks and lipids slowly break down. */
export function wear({ fields, params }) {
  const { temperature, bricks, lipids } = fields
  const { ambientTemperature, cooling, brickDecay, lipidDecay } = params
  const keepBricks = 1 - brickDecay
  const keepLipids = 1 - lipidDecay

  for (let index = 0; index < temperature.length; index++) {
    temperature[index] += cooling * (ambientTemperature - temperature[index])
    for (let type = 0; type < BRICK_TYPES; type++)
      bricks[type][index] *= keepBricks
    lipids[index] *= keepLipids
  }
}

/**
 * The cells a circle covers. `weights` fall off from the centre, for intensities like
 * heat; `share` is the same normalised to add up to 1, for amounts like bricks, so a
 * source releases exactly its rate whatever the size of the grid.
 */
function covered(grid, { x, z, radius }) {
  const { indices, weights } = cellsInCircle(grid, x, z, radius)
  let sum = 0
  for (const weight of weights) sum += weight
  const share = weights.map((weight) => weight / sum)
  return { indices, weights, share }
}

/**
 * A weak, steady background current made of a few large swirls. It comes from a
 * stream function that is zero along the walls, so it never flows through them and
 * never piles water up. The swirls depend on the seed.
 */
function createBackground(grid, params, rng) {
  const { columns, rows, cellSize } = grid
  const { width, depth, backgroundSpeed, backgroundSwirls } = params
  const backgroundU = createField(grid)
  const backgroundV = createField(grid)

  const swirls = Array.from({ length: backgroundSwirls }, () => ({
    along: rng.random(1, 3),
    across: rng.random(1, 3),
    strength: rng.randomBinomial(),
  }))

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column
      const x = (column + 0.5) * cellSize
      const z = (row + 0.5) * cellSize

      for (const { along, across, strength } of swirls) {
        const kx = (along * Math.PI) / width
        const kz = (across * Math.PI) / depth
        // u = dψ/dz, v = -dψ/dx with ψ = strength · sin(kx·x) · sin(kz·z)
        backgroundU[index] +=
          strength * kz * Math.sin(kx * x) * Math.cos(kz * z)
        backgroundV[index] -=
          strength * kx * Math.cos(kx * x) * Math.sin(kz * z)
      }
    }
  }

  let fastest = 0
  for (let index = 0; index < backgroundU.length; index++) {
    fastest = Math.max(
      fastest,
      Math.hypot(backgroundU[index], backgroundV[index]),
    )
  }
  const scale = fastest ? backgroundSpeed / fastest : 0
  for (let index = 0; index < backgroundU.length; index++) {
    backgroundU[index] *= scale
    backgroundV[index] *= scale
  }

  for (const source of params.sources) {
    addConvection(grid, source, params, rng, backgroundU, backgroundV)
  }

  return { backgroundU, backgroundV }
}

const PEAK_AT_ONE_SIGMA = Math.exp(-0.5)

/**
 * Warm water rises and cool water sinks, so each hot source keeps a ring of water
 * turning beside it: a vortex whose centre is set off from the source, so the water
 * it carries passes through the hot core and out into cooler water, round and round.
 * It comes from a Gaussian stream function, so it never piles water up; which way
 * it turns, and on which side of the source, depends on the seed.
 */
function addConvection(grid, source, params, rng, backgroundU, backgroundV) {
  const { convectionRadius, convectionSpeed } = params
  if (!convectionRadius || !convectionSpeed) return

  const { columns, rows, cellSize } = grid
  const angle = rng.random() * Math.PI * 2
  const turn = rng.random() < 0.5 ? -1 : 1
  const centreX = source.x + Math.cos(angle) * convectionRadius * 0.5
  const centreZ = source.z + Math.sin(angle) * convectionRadius * 0.5
  const sigma = convectionRadius / 2
  // ψ = strength · exp(-d² / 2σ²); its speed peaks at d = σ, at strength / σ · e^(-1/2)
  const strength = (turn * convectionSpeed * sigma) / PEAK_AT_ONE_SIGMA

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column
      const dx = (column + 0.5) * cellSize - centreX
      const dz = (row + 0.5) * cellSize - centreZ
      const falloff = Math.exp(-(dx * dx + dz * dz) / (2 * sigma * sigma))
      backgroundU[index] -= (strength * dz * falloff) / (sigma * sigma)
      backgroundV[index] += (strength * dx * falloff) / (sigma * sigma)
    }
  }
}
