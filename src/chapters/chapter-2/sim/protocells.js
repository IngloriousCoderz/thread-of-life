import { sample } from "@inglorious/utils/data-structures/field.js"
import {
  addTo,
  createPool,
  removeFrom,
} from "@inglorious/utils/data-structures/pool.js"
import { separateDiscs } from "@inglorious/utils/physics/disc.js"

import { BRICK_TYPES } from "../../../sim/environment.js"
import { cellAt, reflect } from "../../../sim/space.js"
import { GENOME_LENGTH, hasReplicase } from "./genome.js"

export const NO_HOST = -1

const MEMBRANE = 4 // the membrane's own thickness, beyond where its replicators stay

const UNIT_VARIANCE = Math.sqrt(6) // randomBinomial has a variance of 1/6

/**
 * Protocells, a pool with one typed array per property, like the replicators. A protocell is a
 * membrane around a few replicators and a shared store of bricks: the replicators
 * inside say which one they are in with `agents.host`.
 *
 * The membrane is made of lipids taken from the water, and the store of bricks taken
 * from it, so lipids and bricks are still all accounted for: a burst membrane gives
 * both back.
 */
export function createCells(capacity) {
  return {
    ...createPool(capacity, {
      id: Uint32Array,
      born: Float64Array,
      generation: Uint32Array, // divisions since the first membrane of its line
      x: Float64Array,
      z: Float64Array,
      vx: Float64Array, // its own wandering, on top of the current
      vz: Float64Array,
      dx: Float64Array, // how far it moved this tick, which its replicators follow
      dz: Float64Array,
      membrane: Float64Array, // lipids
      store: { type: Float64Array, stride: BRICK_TYPES },
      members: Uint16Array, // strands inside, parasites included, counted every tick
      replicators: Uint16Array, // those of them that can copy, which make it grow
    }),
    nextId: 0,
    // Running totals, and when the first protocell formed and first divided.
    tally: { formed: 0, divisions: 0, burst: 0 },
    firstFormedAt: null,
    firstDividedAt: null,
  }
}

/** How far a protocell's replicators may be from its centre: it grows with them. */
export function cellRadius(params, members) {
  return params.cellRadius * Math.sqrt(Math.max(1, members) / 2)
}

/** How far a protocell's membrane reaches: where it touches another, as both are solid. */
export function membraneRadius(params, members) {
  return cellRadius(params, members) + MEMBRANE
}

/**
 * Adds a protocell at a point, with the lipids of its membrane.
 * @returns {number} Its index, or -1 if there is no room.
 */
export function addCell(cells, x, z, membrane, tick) {
  const index = addTo(cells)
  if (index < 0) return -1
  cells.id[index] = cells.nextId++
  cells.born[index] = tick
  cells.x[index] = x
  cells.z[index] = z
  cells.membrane[index] = membrane
  return index
}

/**
 * Protocells drift with the current like the replicators, but their own wandering
 * is weaker, since they are bigger. Walls bounce them back. They are solid: two
 * never overlap. Each remembers how far it moved, so the replicators inside can
 * move with it.
 */
export function moveCells({ cells, fields, grid, params }, rng) {
  const { width, depth, wanderSpeed, wanderPersistence, cellWander } = params
  const kick =
    wanderSpeed *
    cellWander *
    Math.sqrt(1 - wanderPersistence ** 2) *
    UNIT_VARIANCE
  const { u, v } = fields

  for (let cell = 0; cell < cells.count; cell++) {
    const x = cells.x[cell]
    const z = cells.z[cell]
    cells.vx[cell] =
      cells.vx[cell] * wanderPersistence + rng.randomBinomial() * kick
    cells.vz[cell] =
      cells.vz[cell] * wanderPersistence + rng.randomBinomial() * kick

    const nextX = reflect(x + sample(u, grid, x, z) + cells.vx[cell], width)
    const nextZ = reflect(z + sample(v, grid, x, z) + cells.vz[cell], depth)
    cells.dx[cell] = nextX - x
    cells.dz[cell] = nextZ - z
    cells.x[cell] = nextX
    cells.z[cell] = nextZ
  }

  let largest = 0
  for (let cell = 0; cell < cells.count; cell++)
    largest = Math.max(largest, membraneRadius(params, cells.members[cell]))
  separateDiscs(cells, {
    radius: (cell) => membraneRadius(params, cells.members[cell]),
    largest,
    width,
    depth,
    moved: { dx: cells.dx, dz: cells.dz },
  })
}

/**
 * Takes a replicator out of the water and into a new membrane, made of the lipids
 * around it.
 * @returns {number} The new protocell, or -1 if there were not enough lipids or room.
 */
export function encapsulate(soup, agent, cell, takeLipids) {
  const { agents, cells, params, tick } = soup
  if (cells.count >= cells.capacity) return -1
  if (!takeLipids(params.membraneLipids)) return -1
  const index = addCell(
    cells,
    agents.x[agent],
    agents.z[agent],
    params.membraneLipids,
    tick,
  )
  agents.host[agent] = index
  agents.vx[agent] = 0
  agents.vz[agent] = 0
  cells.members[index] = 1
  cells.replicators[index] = hasReplicase(agents.genomes, agent * GENOME_LENGTH)
    ? 1
    : 0
  cells.tally.formed++
  if (cells.firstFormedAt === null) cells.firstFormedAt = tick
  return index
}

/**
 * What each protocell does every tick, after its replicators have lived: it counts
 * them, bursts if none is left, lets bricks and lipids in through the membrane, and
 * divides in two once it holds more than `cellSplit` replicators and has the lipids
 * for a second membrane. Parasites do not count towards dividing: a protocell grows
 * through what its working replicators do, so one full of parasites falls behind,
 * and healthy ones outgrow it (the stochastic corrector).
 */
export function liveCells(soup, rng) {
  const { agents, cells, grid, params } = soup
  countMembers(agents, cells)

  for (let cell = cells.count - 1; cell >= 0; cell--) {
    const at = cellAt(grid, cells.x[cell], cells.z[cell])
    if (!cells.members[cell]) {
      burst(soup, cell, at)
      continue
    }
    absorb(soup, cell, at)
    if (
      cells.replicators[cell] > params.cellSplit &&
      cells.membrane[cell] >= 2 * params.membraneLipids
    ) {
      divide(soup, cell, rng)
    }
  }
}

/**
 * The membrane lets bricks in more slowly than a free replicator takes them: a
 * fraction `permeability` of what its replicators would gather outside, up to
 * `cellStore` bricks of each type. It also takes up lipids, slowly, to grow.
 */
export function absorb({ cells, fields, params }, cell, at) {
  const { gatherRate, permeability, cellStore, lipidUptake, membraneLipids } =
    params
  const rate = gatherRate * permeability * cells.members[cell]
  for (let type = 0; type < BRICK_TYPES; type++) {
    const slot = cell * BRICK_TYPES + type
    const room = cellStore - cells.store[slot]
    const field = fields.bricks[type]
    const taken = Math.min(room, rate, field[at])
    if (taken <= 0) continue
    field[at] -= taken
    cells.store[slot] += taken
  }

  const room = 2 * membraneLipids - cells.membrane[cell]
  const lipids = Math.min(room, lipidUptake, fields.lipids[at])
  if (lipids > 0) {
    fields.lipids[at] -= lipids
    cells.membrane[cell] += lipids
  }
}

/**
 * The protocell splits in two: each replicator goes to one half or the other by the
 * toss of a coin, and the bricks and lipids are shared out evenly. Which replicators
 * end up together is down to chance: drift, between groups.
 * @returns {number} The new protocell, or -1 if there was no room.
 */
export function divide(soup, cell, rng) {
  const { agents, cells, params, tick } = soup
  const angle = rng.random() * Math.PI * 2
  // each half moves a whole radius away, so the two land side by side, not overlapping
  const reach = cellRadius(params, cells.members[cell])
  const offsetX = Math.cos(angle) * reach
  const offsetZ = Math.sin(angle) * reach
  const twin = addCell(
    cells,
    reflect(cells.x[cell] + offsetX, params.width),
    reflect(cells.z[cell] + offsetZ, params.depth),
    cells.membrane[cell] / 2,
    tick,
  )
  if (twin < 0) return -1

  cells.x[cell] = reflect(cells.x[cell] - offsetX, params.width)
  cells.z[cell] = reflect(cells.z[cell] - offsetZ, params.depth)
  cells.membrane[cell] /= 2
  cells.generation[twin] = ++cells.generation[cell]
  for (let type = 0; type < BRICK_TYPES; type++) {
    const half = cells.store[cell * BRICK_TYPES + type] / 2
    cells.store[cell * BRICK_TYPES + type] = half
    cells.store[twin * BRICK_TYPES + type] = half
  }

  const inside = []
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.host[agent] === cell) inside.push(agent)
  }
  let moved = 0
  for (const agent of inside) {
    if (rng.random() >= 0.5) continue
    agents.host[agent] = twin
    moved++
  }
  // a coin that sends everyone the same way is not a division: one goes across
  if (moved === 0) agents.host[inside[0]] = twin
  if (moved === inside.length) agents.host[inside[0]] = cell

  // the coin does not tell parasites apart: a half may get no replicator, and is doomed
  for (const half of [cell, twin]) {
    cells.members[half] = 0
    cells.replicators[half] = 0
  }
  for (const agent of inside) {
    const home = agents.host[agent]
    agents.x[agent] = cells.x[home]
    agents.z[agent] = cells.z[home]
    cells.members[home]++
    if (hasReplicase(agents.genomes, agent * GENOME_LENGTH))
      cells.replicators[home]++
  }

  cells.tally.divisions++
  if (cells.firstDividedAt === null) cells.firstDividedAt = tick
  return twin
}

/** An empty membrane breaks up: its lipids and bricks go back to the water. */
export function burst({ agents, cells, fields }, cell, at) {
  fields.lipids[at] += cells.membrane[cell]
  for (let type = 0; type < BRICK_TYPES; type++) {
    const slot = cell * BRICK_TYPES + type
    fields.bricks[type][at] += cells.store[slot]
  }
  cells.tally.burst++
  removeCell(agents, cells, cell)
}

/**
 * Takes a protocell out, filling its place with the last one: the replicators that
 * were inside that one follow it.
 */
export function removeCell(agents, cells, cell) {
  const moved = removeFrom(cells, cell)
  if (moved === cell) return
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.host[agent] === moved) agents.host[agent] = cell
  }
}

/** Every brick of a type held in the protocells' stores. */
export function bricksStored(cells, type) {
  let stored = 0
  for (let cell = 0; cell < cells.count; cell++) {
    stored += cells.store[cell * BRICK_TYPES + type]
  }
  return stored
}

/** Every lipid built into a membrane. */
export function lipidsInMembranes(cells) {
  let held = 0
  for (let cell = 0; cell < cells.count; cell++) held += cells.membrane[cell]
  return held
}

function countMembers(agents, cells) {
  cells.members.fill(0, 0, cells.count)
  cells.replicators.fill(0, 0, cells.count)
  for (let agent = 0; agent < agents.count; agent++) {
    const host = agents.host[agent]
    if (host === NO_HOST) continue
    cells.members[host]++
    if (hasReplicase(agents.genomes, agent * GENOME_LENGTH))
      cells.replicators[host]++
  }
}
