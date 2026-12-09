import { sample } from "@inglorious/utils/data-structures/field.js"
import {
  addTo,
  createPool,
  removeFrom,
} from "@inglorious/utils/data-structures/pool.js"

import { BRICK_TYPES } from "../../../sim/environment.js"
import { separate } from "../../../sim/solid.js"
import { cellAt, reflect } from "../../../sim/space.js"
import { copyGenome, GENOME_LENGTH, REGIONS, trait } from "./genome.js"

/**
 * Chapter 6's cells, a pool with one typed array per property: each one agent with
 * one genome (cell phase technical design, Rules). Every tick a cell drifts with
 * the current and wanders, is pushed out of any cell it overlaps, makes bricks from
 * the hydrogen where it is with its pump, eats bricks from the water, pays its upkeep, divides once its store is full and dies
 * when the store runs out, or by chance. What it holds goes back to the water.
 *
 * A cell's store is its body too: a division halves it between the daughters.
 */

export const STARVED = 0
export const BY_CHANCE = 1

const UNIT_VARIANCE = Math.sqrt(6) // randomBinomial has a variance of 1/6
const NONE = -1

export function createCells(capacity, gridCells) {
  return {
    ...createPool(capacity, {
      id: Int32Array,
      born: Int32Array,
      generation: Int32Array, // divisions since the founder
      x: Float64Array,
      z: Float64Array,
      vx: Float64Array, // its own wandering, on top of the current
      vz: Float64Array,
      genome: { type: Uint8Array, stride: GENOME_LENGTH },
      pump: Float32Array, // 0 to 1, read from the genome at birth
      need: Float32Array, // bricks it needs to divide, from its traits
      store: Float64Array,
      splitAngle: Float32Array, // from its mother's centre to it, for drawing the division
      fed: Float32Array, // what its pump could make where it is, last tick
      bornFed: Uint8Array, // born of a division while its mother's pump paid its upkeep
      dead: Uint8Array,
    }),
    nextId: 0,
    // the cells in each grid cell, as linked lists, rebuilt each tick for the crowd
    first: new Int32Array(gridCells).fill(NONE),
    next: new Int32Array(capacity).fill(NONE),
    // running totals
    tally: { births: 0, starved: 0, byChance: 0, crowded: 0 },
  }
}

/**
 * A new cell at `x, z`, its genome written by `write(genomes, offset)`.
 * @returns {number} Its index, or -1 if there is no room.
 */
export function addCell({ cells, params, tick }, x, z, write) {
  const index = addTo(cells)
  if (index < 0) return index
  cells.id[index] = cells.nextId++
  cells.born[index] = tick
  cells.x[index] = x
  cells.z[index] = z
  write(cells.genome, index * GENOME_LENGTH)
  readTraits(cells, params, index)
  return index
}

/** The index of the live cell with this id, or -1 if it is gone. */
export function indexOf(cells, id) {
  for (let index = 0; index < cells.count; index++) {
    if (cells.id[index] === id && !cells.dead[index]) return index
  }
  return -1
}

/** A cell's traits, read from its genome; every trait it has makes dividing dearer. */
export function readTraits(cells, { bodyBricks, traitCost }, index) {
  const offset = index * GENOME_LENGTH
  const pump = trait(cells.genome, offset, REGIONS.pump)
  const flagellum = trait(cells.genome, offset, REGIONS.flagellum)
  const tolerance = trait(cells.genome, offset, REGIONS.tolerance)
  const wrapping = trait(cells.genome, offset, REGIONS.wrapping)
  cells.pump[index] = pump
  cells.need[index] =
    bodyBricks * (1 + traitCost * (pump + flagellum + tolerance + wrapping))
}

/** Every cell living one tick. Cells born this tick wait for the next; the dead go at the end. */
export function stepCells(soup, rng) {
  const { cells } = soup
  const born = cells.count
  moveCells(soup, rng)
  indexCells(soup)
  // cells are solid: two never overlap
  separate(cells, soup.grid, {
    radius: soup.params.cellRadius,
    width: soup.params.width,
    depth: soup.params.depth,
  })
  for (let index = 0; index < born; index++) {
    eat(soup, index)
    live(soup, index, rng)
  }
  for (let index = cells.count - 1; index >= 0; index--) {
    if (cells.dead[index]) removeFrom(cells, index)
  }
}

/** Cells drift with the current, and wander a little of their own; walls bounce them back. */
function moveCells({ cells, fields, grid, params }, rng) {
  const { width, depth, wanderSpeed, wanderPersistence, cellWander } = params
  const kick =
    wanderSpeed *
    cellWander *
    Math.sqrt(1 - wanderPersistence ** 2) *
    UNIT_VARIANCE
  const { u, v } = fields
  for (let index = 0; index < cells.count; index++) {
    const x = cells.x[index]
    const z = cells.z[index]
    cells.vx[index] =
      cells.vx[index] * wanderPersistence + rng.randomBinomial() * kick
    cells.vz[index] =
      cells.vz[index] * wanderPersistence + rng.randomBinomial() * kick
    cells.x[index] = reflect(x + sample(u, grid, x, z) + cells.vx[index], width)
    cells.z[index] = reflect(z + sample(v, grid, x, z) + cells.vz[index], depth)
  }
}

/** Files every cell under its grid cell, for counting the crowd. */
function indexCells({ cells, grid }) {
  cells.first.fill(NONE)
  for (let index = 0; index < cells.count; index++) file(cells, grid, index)
}

function file(cells, grid, index) {
  const at = cellAt(grid, cells.x[index], cells.z[index])
  cells.next[index] = cells.first[at]
  cells.first[at] = index
}

/**
 * Its pump makes up to `makeRate` times the pump from the hydrogen in its grid
 * cell, taking it from the water; then it takes up to `eatRate` bricks from the
 * same cell, from every kind in proportion to what is there. Where there is no
 * hydrogen, by the source, pumps make nothing and only cost. A full store, what a
 * division needs, takes no more.
 */
function eat(soup, index) {
  const { cells, fields, grid, hydrogen, params } = soup
  const at = cellAt(grid, cells.x[index], cells.z[index])
  const gas = hydrogen.field[at]
  cells.fed[index] = Math.min(params.makeRate * cells.pump[index], gas)
  const room = Math.max(0, cells.need[index] - cells.store[index])
  const made = Math.min(cells.fed[index], room)
  hydrogen.field[at] = gas - made
  let there = 0
  for (let type = 0; type < BRICK_TYPES; type++)
    there += fields.bricks[type][at]
  const taken = Math.min(params.eatRate, there, room - made)
  if (taken > 0) {
    const share = taken / there
    for (let type = 0; type < BRICK_TYPES; type++) {
      fields.bricks[type][at] -= fields.bricks[type][at] * share
    }
  }
  cells.store[index] += made + Math.max(0, taken)
}

/**
 * A full store divides the cell; then living costs `upkeep`, and an empty store
 * kills it. It may also die by chance.
 */
function live(soup, index, rng) {
  const { cells, params } = soup
  if (cells.store[index] >= cells.need[index]) divide(soup, index, rng)
  cells.store[index] -= params.upkeep
  if (cells.store[index] <= 0) die(soup, index, STARVED)
  else if (rng.random() < params.baseDeath) die(soup, index, BY_CHANCE)
}

/**
 * Two daughters side by side, the store halved, each genome a copy with errors.
 * Too many cells around, and it waits, the store kept.
 */
function divide(soup, index, rng) {
  const { cells, params } = soup
  if (crowd(soup, index) >= params.maxCrowd) {
    cells.tally.crowded += 1
    return
  }
  const angle = rng.random() * Math.PI * 2
  const reach = params.cellRadius // side by side, touching
  const dx = Math.cos(angle) * reach
  const dz = Math.sin(angle) * reach
  const parent = index * GENOME_LENGTH
  const x = cells.x[index]
  const z = cells.z[index]
  const twin = addCell(
    soup,
    reflect(x + dx, params.width),
    reflect(z + dz, params.depth),
    (genomes, at) => copyGenome(genomes, parent, at, params.baseError, rng),
  )
  if (twin < 0) return
  cells.x[index] = reflect(x - dx, params.width)
  cells.z[index] = reflect(z - dz, params.depth)
  // the cell itself is the other daughter: its genome is copied too
  copyGenome(cells.genome, parent, parent, params.baseError, rng)
  readTraits(cells, params, index)
  cells.store[index] /= 2
  cells.store[twin] = cells.store[index]
  cells.generation[index] += 1
  cells.generation[twin] = cells.generation[index]
  cells.born[index] = soup.tick
  cells.splitAngle[index] = angle + Math.PI
  cells.splitAngle[twin] = angle
  cells.bornFed[index] = cells.fed[index] >= params.upkeep ? 1 : 0
  cells.bornFed[twin] = cells.bornFed[index]
  cells.fed[twin] = cells.fed[index]
  cells.tally.births += 1
  file(cells, soup.grid, twin)
}

/**
 * How many other live cells are within `crowdRadius`, looking in the grid cells
 * around (as far as the radius reaches). A cell moved by its division stays filed
 * where it was until the next tick: a few units off, for a tick.
 */
function crowd({ cells, grid, params }, index) {
  const { columns, rows, cellSize } = grid
  const x = cells.x[index]
  const z = cells.z[index]
  const reach = params.crowdRadius * params.crowdRadius
  const span = Math.ceil(params.crowdRadius / cellSize)
  const column = Math.min(columns - 1, Math.floor(x / cellSize))
  const row = Math.min(rows - 1, Math.floor(z / cellSize))
  let count = 0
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
        let other = cells.first[r * columns + c];
        other !== NONE;
        other = cells.next[other]
      ) {
        if (other === index || cells.dead[other]) continue
        const dx = cells.x[other] - x
        const dz = cells.z[other] - z
        if (dx * dx + dz * dz < reach) count++
      }
    }
  }
  return count
}

/** It dies, and its store goes back to the water where it was, as bricks of every kind. */
function die({ cells, fields, grid }, index, cause) {
  cells.dead[index] = 1
  if (cause === STARVED) cells.tally.starved += 1
  else cells.tally.byChance += 1
  const left = Math.max(0, cells.store[index])
  if (!left) return
  const at = cellAt(grid, cells.x[index], cells.z[index])
  for (let type = 0; type < BRICK_TYPES; type++) {
    fields.bricks[type][at] += left / BRICK_TYPES
  }
}
