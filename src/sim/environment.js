import {
  cellsInCircle,
  createField,
} from "@inglorious/utils/data-structures/field.js"

export const BRICK_TYPES = 4

/**
 * The parts of the tank that are not water: hot sources, lipid zones, mineral
 * surfaces, and the current the water settles towards when nobody stirs it.
 *
 * Lipid zones and minerals stay put. Hot sources come and go: each is born, warms up,
 * gives heat and bricks for a while, then fades and dies, and a new one appears
 * somewhere else, so the replicators must be carried from one to the next or die out.
 * The settling current is a few large swirls plus the convection ring of each live
 * source, as strong as the source is.
 */
export function createEnvironment(grid, params, rng) {
  const environment = {
    nextSourceId: 0,
    sources: [],
    lipidZones: params.lipidZones.map((zone) => ({
      ...zone,
      ...covered(grid, zone),
    })),
    minerals: params.minerals.map((mineral) => ({ ...mineral })),
    ...createSwirls(grid, params, rng),
    backgroundU: createField(grid),
    backgroundV: createField(grid),
  }
  // the first sources are already going at full strength, `age` ticks into their life
  for (const source of params.sources) {
    addSource(environment, grid, params, rng, {
      ramp: 0,
      ...source,
      born: -(source.age ?? 0),
    })
  }
  updateSources({ environment, grid, params, tick: 0 }, rng)
  return environment
}

/**
 * Hot sources age: the dead ones go, new ones appear while fewer than
 * `sourcesAlive` are alive, and each one's strength follows its age. The settling
 * current follows the strengths.
 */
export function updateSources(soup, rng) {
  const { environment, params, tick } = soup
  environment.sources = environment.sources.filter(
    (source) => tick - source.born < source.lifespan,
  )
  if (environment.sources.length < params.sourcesAlive) {
    spawnSource(soup, rng)
  }

  const { sources, swirlU, swirlV, backgroundU, backgroundV } = environment
  for (const source of sources) source.strength = sourceStrength(source, tick)

  backgroundU.set(swirlU)
  backgroundV.set(swirlV)
  for (const { strength, ringU, ringV } of sources) {
    if (!strength) continue
    for (let index = 0; index < backgroundU.length; index++) {
      backgroundU[index] += strength * ringU[index]
      backgroundV[index] += strength * ringV[index]
    }
  }
}

/**
 * How strongly a source is going, from 0 to 1: it rises over `ramp` ticks after its
 * birth, stays full, and falls over the last `fade` ticks of its life.
 */
export function sourceStrength({ born, lifespan, ramp, fade }, tick) {
  const age = tick - born
  const rise = ramp > 0 ? age / ramp : 1
  const fall =
    Number.isFinite(lifespan) && fade > 0 ? (lifespan - age) / fade : 1
  return Math.max(0, Math.min(1, rise, fall))
}

/** Whether a source has started to fade: it will not last much longer. */
export function isFading({ born, lifespan, fade }, tick) {
  return Number.isFinite(lifespan) && lifespan - (tick - born) < fade
}

/** Sources heat the water and release bricks; lipid zones slowly form lipids. */
export function feed({ fields, environment }) {
  const { temperature, bricks, lipids } = fields

  for (const source of environment.sources) {
    const { indices, weights, share, heat, brickRate, proportions, strength } =
      source
    if (!strength) continue
    for (let cell = 0; cell < indices.length; cell++) {
      const index = indices[cell]
      temperature[index] += strength * heat * weights[cell]
      for (let type = 0; type < BRICK_TYPES; type++) {
        bricks[type][index] +=
          strength * brickRate * proportions[type] * share[cell]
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
function createSwirls(grid, params, rng) {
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

  return { swirlU: backgroundU, swirlV: backgroundV }
}

/**
 * Adds a hot source: the cells it covers, its convection ring at full strength, and
 * how long it lives.
 */
function addSource(environment, grid, params, rng, source) {
  const full = {
    radius: params.sourceRadius,
    heat: params.sourceHeat,
    brickRate: params.sourceBrickRate,
    proportions: new Array(BRICK_TYPES).fill(1 / BRICK_TYPES),
    lifespan: Infinity,
    ramp: params.sourceRamp,
    rivals: 0, // replicators of a rival colony living around it
    ...source,
  }
  // how well the rivals suit it, from 0 to 1
  if (full.rivals && full.fit === undefined) full.fit = rng.random()
  full.fade = Number.isFinite(full.lifespan)
    ? full.lifespan * params.sourceFade
    : 0
  environment.sources.push({
    ...full,
    id: environment.nextSourceId++,
    strength: 0,
    ...covered(grid, full),
    ...ringOf(grid, full, params, rng),
  })
}

const SPAWN_TRIES = 30

/**
 * A new source in a free spot, away from the walls and from the other sources, with
 * a random mix of bricks and a random lifespan; with a chance of `rivalChance` it
 * hosts a rival colony. If no spot is free it tries again on the next tick.
 */
function spawnSource({ environment, grid, params, tick }, rng) {
  const { width, depth, sourceMargin, sourceSpacing, sourceLife } = params
  for (let attempt = 0; attempt < SPAWN_TRIES; attempt++) {
    const x = rng.random(sourceMargin, width - sourceMargin)
    const z = rng.random(sourceMargin, depth - sourceMargin)
    const crowded = environment.sources.some(
      (other) => Math.hypot(other.x - x, other.z - z) < sourceSpacing,
    )
    if (crowded) continue

    // exponential weights make every mix of the four bricks equally likely
    const weights = Array.from(
      { length: BRICK_TYPES },
      () => -Math.log(1 - rng.random()),
    )
    const sum = weights.reduce((total, weight) => total + weight, 0)
    const lifespan =
      Math.round(rng.random() * (sourceLife[1] - sourceLife[0])) + sourceLife[0]
    const occupied = rng.random() < params.rivalChance
    addSource(environment, grid, params, rng, {
      x,
      z,
      born: tick,
      lifespan,
      proportions: weights.map((weight) => weight / sum),
      rivals: occupied ? params.rivalAgents : 0,
    })
    return
  }
}

const PEAK_AT_ONE_SIGMA = Math.exp(-0.5)

/**
 * Warm water rises and cool water sinks, so each hot source keeps a ring of water
 * turning beside it: a vortex whose centre is set off from the source, so the water
 * it carries passes through the hot core and out into cooler water, round and round.
 * It comes from a Gaussian stream function, so it never piles water up; which way
 * it turns, and on which side of the source, depends on the seed.
 */
function ringOf(grid, source, params, rng) {
  const { convectionRadius, convectionSpeed } = params
  const ringU = createField(grid)
  const ringV = createField(grid)
  if (!convectionRadius || !convectionSpeed) return { ringU, ringV }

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
      ringU[index] -= (strength * dz * falloff) / (sigma * sigma)
      ringV[index] += (strength * dx * falloff) / (sigma * sigma)
    }
  }
  return { ringU, ringV }
}
