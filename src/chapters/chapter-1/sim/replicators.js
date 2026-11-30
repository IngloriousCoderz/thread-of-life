import { sample } from "@inglorious/utils/data-structures/field.js"

import { BRICK_TYPES } from "../../../sim/environment.js"
import { countNear, indexNeighbours } from "../../../sim/neighbours.js"
import { scratch } from "../../../sim/scratch.js"
import { cellAt, reflect } from "../../../sim/space.js"
import {
  copyGenome,
  copyTicks,
  decayChance,
  errorRate,
  GENOME_LENGTH,
  REGIONS,
  SYMBOLS,
  trait,
} from "./genome.js"
import { cellRadius, encapsulate, NO_HOST } from "./protocells.js"

export { cellAt }

const UNIT_VARIANCE = Math.sqrt(6) // randomBinomial has a variance of 1/6
const COMPLETE = 1e-9
const NOT_COPYING = 0

/** The clan of the player's replicators; rival colonies have their own. */
export const PLAYER_CLAN = 0

/**
 * The replicators, one typed array per property. An agent's genome takes
 * `GENOME_LENGTH` slots of `genomes` from `index * GENOME_LENGTH`; its bricks, needed
 * and gathered, take `BRICK_TYPES` slots of `need` and `stock`.
 *
 * Every brick is accounted for: free in the water, gathered in a stock, or built into
 * a genome. Gathering, copying and breaking down only move bricks between the three.
 */
export function createAgents(capacity) {
  return {
    count: 0,
    // Running totals, for the HUD and the batch runs.
    tally: { births: 0, crowded: 0, deaths: 0, copies: 0, mutations: 0 },
    nextId: 0,
    id: new Uint32Array(capacity),
    line: new Uint32Array(capacity), // the id of the first replicator it descends from
    clan: new Uint32Array(capacity), // 0 for the player's replicators, else the id of the rival colony's source plus 1
    x: new Float64Array(capacity),
    z: new Float64Array(capacity),
    vx: new Float64Array(capacity), // its own wandering, on top of the current
    vz: new Float64Array(capacity),
    genomes: new Uint8Array(capacity * GENOME_LENGTH),
    speed: new Float64Array(capacity),
    fidelity: new Float64Array(capacity),
    stability: new Float64Array(capacity),
    affinity: new Float64Array(capacity),
    need: new Uint8Array(capacity * BRICK_TYPES),
    stock: new Float64Array(capacity * BRICK_TYPES),
    host: new Int32Array(capacity).fill(NO_HOST), // the protocell it is inside, if any
    melted: new Uint8Array(capacity), // has been through warm water since its last copy
    copying: new Float64Array(capacity), // ticks left of the copy under way, 0 if none
  }
}

/**
 * Adds an agent whose genome `write(genomes, offset)` puts in place. `line` is the
 * first replicator it descends from; without one, it starts a line of its own.
 * `clan` says whose it is: 0, the default, for the player's. `host` is the
 * protocell it is born in, if any.
 * @returns {number} Its index, or -1 if there is no room.
 */
export function addAgent(
  agents,
  x,
  z,
  write,
  line,
  clan = PLAYER_CLAN,
  host = NO_HOST,
) {
  if (agents.count >= agents.x.length) return -1
  const index = agents.count++
  agents.id[index] = agents.nextId++
  agents.line[index] = line ?? agents.id[index]
  agents.clan[index] = clan
  agents.x[index] = x
  agents.z[index] = z
  agents.vx[index] = 0
  agents.vz[index] = 0
  agents.host[index] = host
  agents.melted[index] = 0
  agents.copying[index] = NOT_COPYING
  agents.stock.fill(0, index * BRICK_TYPES, (index + 1) * BRICK_TYPES)
  write(agents.genomes, index * GENOME_LENGTH)
  describe(agents, index)
  return index
}

/** The first replicators: random genomes, already formed, around the first hot source. */
export function seedAgents({ agents, params }, rng) {
  const [source] = params.sources
  const centreX = source ? source.x : params.width / 2
  const centreZ = source ? source.z : params.depth / 2

  for (let agent = 0; agent < params.initialAgents; agent++) {
    const angle = rng.random() * Math.PI * 2
    const distance = rng.random() * params.initialSpread
    addAgent(
      agents,
      reflect(centreX + Math.cos(angle) * distance, params.width),
      reflect(centreZ + Math.sin(angle) * distance, params.depth),
      (genomes, offset) => {
        for (let position = 0; position < GENOME_LENGTH; position++) {
          genomes[offset + position] = Math.floor(rng.random() * SYMBOLS)
        }
      },
    )
  }
}

/**
 * Rival colonies: a source that hosts one (`rivals` replicators, from its parameters
 * or decided when it appeared) gets them around it once, with genomes more or less
 * fit for it. With `fit` 1 each symbol is drawn in the proportions of the source's
 * bricks, so the genome needs what the source gives; with 0 the symbols are drawn
 * evenly, like the player's first replicators. Each colony is a clan of its own.
 */
export function settleRivals({ agents, environment, params }, rng) {
  for (const source of environment.sources) {
    if (!source.rivals || source.settled) continue
    source.settled = true
    const clan = source.id + 1
    const mix = source.proportions.map(
      (share) => source.fit * share + (1 - source.fit) / SYMBOLS,
    )
    for (let rival = 0; rival < source.rivals; rival++) {
      const angle = rng.random() * Math.PI * 2
      const distance = rng.random() * params.rivalSpread
      addAgent(
        agents,
        reflect(source.x + Math.cos(angle) * distance, params.width),
        reflect(source.z + Math.sin(angle) * distance, params.depth),
        (genomes, offset) => {
          for (let position = 0; position < GENOME_LENGTH; position++) {
            genomes[offset + position] = pick(mix, rng.random())
          }
        },
        undefined,
        clan,
      )
    }
  }
}

/** Counts the player's replicators: rivals do not count towards winning or losing. */
export function countClan(agents, clan = PLAYER_CLAN) {
  let count = 0
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] === clan) count++
  }
  return count
}

function pick(shares, draw) {
  let sum = 0
  for (let symbol = 0; symbol < shares.length - 1; symbol++) {
    sum += shares[symbol]
    if (draw < sum) return symbol
  }
  return shares.length - 1
}

/**
 * Each agent drifts with the current where it is, plus a wandering of its own: a
 * random velocity that changes a little every tick, so agents meander rather than
 * jitter, and still spread out like Brownian motion over time. Walls bounce them back.
 * An agent inside a protocell moves with it, and wanders only within its membrane.
 */
export function moveAgents({ agents, cells, fields, grid, params }, rng) {
  const { width, depth, wanderSpeed, wanderPersistence } = params
  const kick =
    wanderSpeed * Math.sqrt(1 - wanderPersistence ** 2) * UNIT_VARIANCE
  const { u, v } = fields

  for (let agent = 0; agent < agents.count; agent++) {
    const x = agents.x[agent]
    const z = agents.z[agent]
    agents.vx[agent] =
      agents.vx[agent] * wanderPersistence + rng.randomBinomial() * kick
    agents.vz[agent] =
      agents.vz[agent] * wanderPersistence + rng.randomBinomial() * kick

    const host = agents.host[agent]
    if (host !== NO_HOST) {
      keepInside(agents, cells, params, agent, host)
      continue
    }

    const nextX = x + sample(u, grid, x, z) + agents.vx[agent]
    const nextZ = z + sample(v, grid, x, z) + agents.vz[agent]
    if (nextX < 0 || nextX > width) agents.vx[agent] *= -1
    if (nextZ < 0 || nextZ > depth) agents.vz[agent] *= -1
    agents.x[agent] = reflect(nextX, width)
    agents.z[agent] = reflect(nextZ, depth)
  }
}

/**
 * The rules, applied to every agent every tick: it may break down, it gathers the
 * bricks it lacks, it notes warm water, and it copies itself once it has everything,
 * has been warm and is now cool. A free agent in water rich in lipids may end up
 * inside a membrane. Agents are visited from last to first, so the ones born this
 * tick wait for the next one and a death never skips anybody.
 *
 * Inside a protocell an agent breaks down more slowly, gathers from the protocell's
 * store instead of the water, and does not compete for room with the agents outside.
 */
export function liveAgents(soup, rng) {
  const { agents, fields, grid, params } = soup
  const neighbours = indexFree(agents, params)

  for (let agent = agents.count - 1; agent >= 0; agent--) {
    const x = agents.x[agent]
    const z = agents.z[agent]
    const host = agents.host[agent]
    const cell = cellAt(grid, x, z)
    const heat = sample(fields.temperature, grid, x, z)

    const chance =
      decayChance(
        params.baseDecay,
        agents.stability[agent],
        heat,
        params.decayStabilityEffect,
      ) * (host === NO_HOST ? 1 : params.cellDecay)
    if (rng.random() < chance) {
      breakDown(soup, agent, cell)
      continue
    }

    gather(soup, agent, cell)
    if (heat >= params.hotThreshold) agents.melted[agent] = 1

    if (agents.copying[agent] > NOT_COPYING) {
      agents.copying[agent] -= onMineral(soup, x, z) ? params.mineralSpeedup : 1
      if (agents.copying[agent] <= NOT_COPYING) {
        agents.copying[agent] = NOT_COPYING
        giveBirth(soup, agent, cell, neighbours, rng)
      }
    } else if (
      agents.melted[agent] &&
      heat <= params.coldThreshold &&
      isStocked(agents, agent)
    ) {
      agents.copying[agent] = copyTicks(
        params.baseCopyTicks,
        agents.speed[agent],
        agents.stability[agent],
      )
      agents.melted[agent] = 0
      agents.tally.copies++
    }

    if (host === NO_HOST) mayEncapsulate(soup, agent, cell, rng)
  }
}

/**
 * Where lipids are above a threshold, a free agent may end up inside a membrane, the
 * more likely the more lipids and the more it is drawn to them (its affinity).
 */
export function mayEncapsulate(soup, agent, cell, rng) {
  const { agents, fields, grid, params } = soup
  const lipids = sample(fields.lipids, grid, agents.x[agent], agents.z[agent])
  const excess = lipids - params.lipidThreshold
  if (excess <= 0) return -1
  const chance = params.encapsulationRate * agents.affinity[agent] * excess
  if (rng.random() >= chance) return -1
  return encapsulate(soup, agent, cell, (amount) =>
    takeNear(fields.lipids, grid, cell, params.mutationReach, amount),
  )
}

/**
 * Takes the bricks it still lacks, a few a tick: from the water around it, or, inside
 * a protocell, from the protocell's store.
 */
export function gather({ agents, cells, fields, params }, agent, cell) {
  const host = agents.host[agent]
  for (let type = 0; type < BRICK_TYPES; type++) {
    const slot = agent * BRICK_TYPES + type
    const missing = agents.need[slot] - agents.stock[slot]
    if (missing <= COMPLETE) continue
    const [pool, at] =
      host === NO_HOST
        ? [fields.bricks[type], cell]
        : [cells.store, host * BRICK_TYPES + type]
    const taken = Math.min(missing, params.gatherRate, pool[at])
    if (taken <= 0) continue
    pool[at] -= taken
    agents.stock[slot] += taken
  }
}

/** Whether it holds a brick for every symbol of its genome. */
export function isStocked(agents, agent) {
  for (let type = 0; type < BRICK_TYPES; type++) {
    const slot = agent * BRICK_TYPES + type
    if (agents.stock[slot] < agents.need[slot] - COMPLETE) return false
  }
  return true
}

/**
 * The copy is done: the child appears near the parent, unless the place is already
 * crowded or full, in which case the bricks go back to the water. A mutation means a
 * different brick was built in, so it can only happen if one is at hand, in the cells
 * around: the right brick goes back to the water and the wrong one is taken from it.
 *
 * Inside a protocell the child is born inside too; only the agents outside count for
 * crowding, so inside there is room until the protocell divides, and the bricks at
 * hand are the ones in the protocell's store.
 */
export function giveBirth(soup, parent, cell, neighbours, rng) {
  const { agents, cells, fields, params } = soup
  const x = agents.x[parent]
  const z = agents.z[parent]
  const host = agents.host[parent]
  const crowd =
    host === NO_HOST
      ? countNear(neighbours, x, z, params.crowdRadius, params.maxCrowd)
      : 0

  if (crowd >= params.maxCrowd || agents.count >= agents.x.length) {
    release(soup, parent, cell, false)
    agents.tally.crowded++
    return -1
  }

  const reach = params.mutationReach
  const angle = rng.random() * Math.PI * 2
  const distance = rng.random() * params.birthRadius
  const error = errorRate(
    params.baseError,
    agents.speed[parent],
    agents.fidelity[parent],
    params.fidelityEffect,
  )
  const swap =
    host === NO_HOST
      ? (from, to) => {
          if (!takeNear(fields.bricks[to], soup.grid, cell, reach)) return false
          fields.bricks[from][cell] += 1
          return true
        }
      : (from, to) => {
          const store = cells.store
          if (store[host * BRICK_TYPES + to] < 1) return false
          store[host * BRICK_TYPES + to] -= 1
          store[host * BRICK_TYPES + from] += 1
          return true
        }

  const child = addAgent(
    agents,
    reflect(x + Math.cos(angle) * distance, params.width),
    reflect(z + Math.sin(angle) * distance, params.depth),
    (genomes, offset) => {
      agents.tally.mutations += copyGenome(
        genomes,
        parent * GENOME_LENGTH,
        offset,
        error,
        rng,
        swap,
      )
    },
    agents.line[parent],
    agents.clan[parent],
    host,
  )
  if (host !== NO_HOST) keepInside(agents, cells, params, child, host)
  agents.tally.births++

  for (let type = 0; type < BRICK_TYPES; type++) {
    const slot = parent * BRICK_TYPES + type
    agents.stock[slot] -= agents.need[slot]
  }

  return child
}

/**
 * It falls apart: its genome and its stock go back to the water as bricks, or,
 * inside a protocell, to the protocell's store.
 */
export function breakDown(soup, agent, cell) {
  release(soup, agent, cell, true)
  soup.agents.tally.deaths++
  removeAgent(soup.agents, agent)
}

/** Takes an agent out, filling its place with the last one. */
export function removeAgent(agents, agent) {
  const last = agents.count - 1
  if (agent !== last) {
    for (const name of [
      "id",
      "line",
      "clan",
      "x",
      "z",
      "vx",
      "vz",
      "speed",
      "fidelity",
      "stability",
      "affinity",
      "host",
      "melted",
      "copying",
    ]) {
      agents[name][agent] = agents[name][last]
    }
    agents.genomes.copyWithin(
      agent * GENOME_LENGTH,
      last * GENOME_LENGTH,
      (last + 1) * GENOME_LENGTH,
    )
    agents.need.copyWithin(
      agent * BRICK_TYPES,
      last * BRICK_TYPES,
      (last + 1) * BRICK_TYPES,
    )
    agents.stock.copyWithin(
      agent * BRICK_TYPES,
      last * BRICK_TYPES,
      (last + 1) * BRICK_TYPES,
    )
  }
  agents.count--
}

/**
 * Takes an amount (one brick, by default) from the cells within `reach` of a cell,
 * from each in proportion to what it has, so none goes below zero. Copies finish in
 * cool water, where a single cell rarely holds a whole brick of a given type: taken
 * from it alone, most copying errors would be refused. Membranes take their lipids
 * the same way.
 * @returns {boolean} Whether there was enough to take.
 */
export function takeNear(field, { columns, rows }, cell, reach, amount = 1) {
  const column = cell % columns
  const row = (cell - column) / columns
  const fromColumn = Math.max(0, column - reach)
  const toColumn = Math.min(columns - 1, column + reach)
  const fromRow = Math.max(0, row - reach)
  const toRow = Math.min(rows - 1, row + reach)

  let available = 0
  for (let r = fromRow; r <= toRow; r++) {
    for (let c = fromColumn; c <= toColumn; c++)
      available += field[r * columns + c]
  }
  if (available < amount) return false

  const keep = 1 - amount / available
  for (let r = fromRow; r <= toRow; r++) {
    for (let c = fromColumn; c <= toColumn; c++) field[r * columns + c] *= keep
  }
  return true
}

/** Every brick of a type the agents hold, in their stocks and built into their genomes. */
export function bricksHeld(agents, type) {
  let held = 0
  for (let agent = 0; agent < agents.count; agent++) {
    const slot = agent * BRICK_TYPES + type
    held += agents.stock[slot] + agents.need[slot]
  }
  return held
}

function release({ agents, cells, fields }, agent, cell, withGenome) {
  const host = agents.host[agent]
  for (let type = 0; type < BRICK_TYPES; type++) {
    const slot = agent * BRICK_TYPES + type
    const amount = agents.stock[slot] + (withGenome ? agents.need[slot] : 0)
    if (host === NO_HOST) fields.bricks[type][cell] += amount
    else cells.store[host * BRICK_TYPES + type] += amount
    agents.stock[slot] = 0
  }
}

/** Follows its protocell, and stays within the membrane. */
function keepInside(agents, cells, params, agent, host) {
  const centreX = cells.x[host]
  const centreZ = cells.z[host]
  let dx = agents.x[agent] + cells.dx[host] + agents.vx[agent] - centreX
  let dz = agents.z[agent] + cells.dz[host] + agents.vz[agent] - centreZ
  const radius = cellRadius(params, cells.members[host])
  const distance = Math.hypot(dx, dz)
  if (distance > radius) {
    dx *= radius / distance
    dz *= radius / distance
    agents.vx[agent] *= -1
    agents.vz[agent] *= -1
  }
  agents.x[agent] = Math.min(params.width, Math.max(0, centreX + dx))
  agents.z[agent] = Math.min(params.depth, Math.max(0, centreZ + dz))
}

/** The neighbours index, of the free agents only: those inside do not crowd them. */
function indexFree(agents, params) {
  const x = scratch("free-x", agents.x.length)
  const z = scratch("free-z", agents.x.length)
  let free = 0
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.host[agent] !== NO_HOST) continue
    x[free] = agents.x[agent]
    z[free] = agents.z[agent]
    free++
  }
  return indexNeighbours(
    x,
    z,
    free,
    params.width,
    params.depth,
    params.crowdRadius,
  )
}

function describe(agents, index) {
  const offset = index * GENOME_LENGTH
  agents.speed[index] = trait(agents.genomes, offset, REGIONS.speed)
  agents.fidelity[index] = trait(agents.genomes, offset, REGIONS.fidelity)
  agents.stability[index] = trait(agents.genomes, offset, REGIONS.stability)
  agents.affinity[index] = trait(agents.genomes, offset, REGIONS.affinity)

  agents.need.fill(0, index * BRICK_TYPES, (index + 1) * BRICK_TYPES)
  for (let position = 0; position < GENOME_LENGTH; position++) {
    agents.need[index * BRICK_TYPES + agents.genomes[offset + position]]++
  }
}

function onMineral({ environment }, x, z) {
  for (const mineral of environment.minerals) {
    const dx = x - mineral.x
    const dz = z - mineral.z
    if (dx * dx + dz * dz <= mineral.radius * mineral.radius) return true
  }
  return false
}
