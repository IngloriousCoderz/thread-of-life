import { sample } from "@inglorious/utils/data-structures/field.js"
import {
  addTo,
  createPool,
  removeFrom,
} from "@inglorious/utils/data-structures/pool.js"
import { scratch } from "@inglorious/utils/data-structures/scratch.js"
import {
  createSpatialIndex,
  findNear,
  indexPoints,
} from "@inglorious/utils/data-structures/spatial-index.js"

import { BRICK_TYPES } from "../../../sim/environment.js"
import { reflect } from "../../../sim/space.js"
import { layOut, meanOf, reachOf, turnAt } from "./shape.js"

/**
 * Chapter 1's life before life: bricks, and the strands they bond into. A free brick
 * is a strand one brick long, so there is one kind of thing, kept in a pool: where it
 * is, how it wanders and tumbles, its bricks in order, and how far its coil reaches
 * (see `shape.js`).
 *
 * Three rules. Strands in contact bond end to end, likelier on a mineral surface than
 * in a source's warm pore, never in open water; which end meets which is chance, so
 * the player brings bricks together but never chooses the sequence. In open water
 * each bond may break. A strand `goalLength` long starts copying itself.
 */
export const MAX_LENGTH = 32 // as chapter 2's genomes

export const WATER = 0
export const PORE = 1
export const MINERAL = 2

const UNIT_VARIANCE = Math.sqrt(6) // randomBinomial has a variance of 1/6
const TUMBLE = 0.01 // radians per tick: how fast a strand typically turns as it wanders
const NOT_YET = -1

// Who is near whom, rebuilt every tick; not part of the state.
const index = createSpatialIndex()
// Laid-out strands, for bonding and breaking; not part of the state.
const shape = new Float64Array(MAX_LENGTH * 2)

export function createStrands(capacity) {
  return createPool(capacity, {
    x: Float64Array,
    z: Float64Array,
    vx: Float64Array,
    vz: Float64Array,
    angle: Float64Array,
    spin: Float64Array,
    reach: Float64Array, // its furthest brick from its centre
    length: Uint8Array,
    bricks: { type: Uint8Array, stride: MAX_LENGTH },
  })
}

/** Scatters `brickCount` free bricks of random types all over the tank. */
export function scatterBricks({ strands, params }, rng) {
  for (let brick = 0; brick < params.brickCount; brick++) {
    const strand = addTo(strands)
    strands.x[strand] = rng.random() * params.width
    strands.z[strand] = rng.random() * params.depth
    strands.angle[strand] = rng.random() * Math.PI * 2
    strands.length[strand] = 1
    strands.bricks[strand * MAX_LENGTH] = Math.floor(rng.random() * BRICK_TYPES)
  }
}

/** Where a point is, for the rules: on a mineral, in a live source's pore, or in open water. */
export function placeAt({ environment }, x, z) {
  for (const { x: mx, z: mz, radius } of environment.minerals) {
    if ((x - mx) ** 2 + (z - mz) ** 2 <= radius * radius) return MINERAL
  }
  for (const { x: sx, z: sz, radius, strength } of environment.sources) {
    if (strength > 0 && (x - sx) ** 2 + (z - sz) ** 2 <= radius * radius)
      return PORE
  }
  return WATER
}

/**
 * Strands drift with the current and wander, as chapter 2's replicators do, and
 * tumble, turning a little one way or the other. On a
 * mineral surface they cling to it (clays adsorb nucleotides): the current carries
 * them only `1 - mineralGrip` as far, while they still wander over the surface.
 */
export function moveStrands(soup, rng) {
  const { strands, fields, grid, params } = soup
  const { width, depth, wanderSpeed, wanderPersistence, mineralGrip } = params
  const kick =
    wanderSpeed * Math.sqrt(1 - wanderPersistence ** 2) * UNIT_VARIANCE
  const turn = TUMBLE * Math.sqrt(1 - wanderPersistence ** 2) * UNIT_VARIANCE
  const { u, v } = fields

  for (let strand = 0; strand < strands.count; strand++) {
    strands.spin[strand] =
      strands.spin[strand] * wanderPersistence + rng.randomBinomial() * turn
    strands.angle[strand] += strands.spin[strand]
    const x = strands.x[strand]
    const z = strands.z[strand]
    strands.vx[strand] =
      strands.vx[strand] * wanderPersistence + rng.randomBinomial() * kick
    strands.vz[strand] =
      strands.vz[strand] * wanderPersistence + rng.randomBinomial() * kick
    const drift = placeAt(soup, x, z) === MINERAL ? 1 - mineralGrip : 1
    const nextX = x + drift * sample(u, grid, x, z) + strands.vx[strand]
    const nextZ = z + drift * sample(v, grid, x, z) + strands.vz[strand]
    if (nextX < 0 || nextX > width) strands.vx[strand] *= -1
    if (nextZ < 0 || nextZ > depth) strands.vz[strand] *= -1
    strands.x[strand] = reflect(nextX, width)
    strands.z[strand] = reflect(nextZ, depth)
  }
}

/**
 * Strands in contact may bond end to end, on a mineral or in a pore: two free bricks,
 * a brick and a strand, or two strands. Each strand bonds at most once a tick; the
 * shorter of the two leaves the pool, its bricks joining the longer where it lies.
 */
export function joinStrands(soup, rng) {
  const { strands, params } = soup
  const { count } = strands
  let furthest = 0
  for (let strand = 0; strand < count; strand++) {
    furthest = Math.max(furthest, strands.reach[strand])
  }
  indexPoints(
    index,
    strands.x,
    strands.z,
    count,
    params.width,
    params.depth,
    params.contactRadius,
  )
  const taken = scratch("chapter-1-taken", count, Uint8Array).fill(0)
  const gone = []

  for (let strand = 0; strand < count; strand++) {
    if (taken[strand]) continue
    const x = strands.x[strand]
    const z = strands.z[strand]
    const place = placeAt(soup, x, z)
    if (place === WATER) continue
    const length = strands.length[strand]
    const reach = params.contactRadius + strands.reach[strand]
    const partner = findNear(
      index,
      x,
      z,
      reach + furthest,
      (other) =>
        other !== strand &&
        !taken[other] &&
        length + strands.length[other] <= MAX_LENGTH &&
        Math.hypot(strands.x[other] - x, strands.z[other] - z) <=
          reach + strands.reach[other],
    )
    if (partner < 0) continue
    const chance = place === MINERAL ? params.joinOnMineral : params.joinInPore
    if (rng.random() >= chance) continue

    // the longer keeps its place and the shorter joins on at its end, so a strand
    // never jumps round a brick that bonds with it
    const [kept, joining] =
      strands.length[partner] > length ? [partner, strand] : [strand, partner]
    bond(strands, kept, joining, rng.random() < 0.5)
    taken[strand] = 1
    taken[partner] = 1
    gone.push(joining)
  }

  // highest first, so the strand moved into a freed place has been dealt with
  gone.sort((a, b) => b - a)
  for (const strand of gone) removeFrom(strands, strand)
}

/** In open water each bond may break, and the strand splits in two there. */
export function breakStrands(soup, rng) {
  const { strands, params } = soup
  const { count } = strands
  for (let strand = 0; strand < count; strand++) {
    const length = strands.length[strand]
    if (length < 2) continue
    if (placeAt(soup, strands.x[strand], strands.z[strand]) !== WATER) continue
    if (rng.random() >= (length - 1) * params.breakInWater) continue
    const at = 1 + Math.floor(rng.random() * (length - 1))
    split(strands, strand, at)
  }
}

/**
 * The longest strand, and the tick it first reached the goal. The strand that did
 * is kept as `founder`, its bricks in order: the first replicator, whose line
 * chapter 2 plays.
 */
export function checkGoal(soup) {
  const { strands, params } = soup
  const longest = longestStrand(strands)
  soup.longest = strands.count ? strands.length[longest] : 0
  if (soup.copyingAt === NOT_YET && soup.longest >= params.goalLength) {
    soup.copyingAt = soup.tick
    soup.founder = strandBricks(soup, longest)
  }
}

export { NOT_YET }

/** The longest strand's index; the first of them if several are as long. */
export function longestStrand(strands) {
  let longest = 0
  for (let strand = 1; strand < strands.count; strand++) {
    if (strands.length[strand] > strands.length[longest]) longest = strand
  }
  return longest
}

/** The bricks of a strand, in order. */
export function strandBricks({ strands }, strand) {
  const start = strand * MAX_LENGTH
  return Array.from(
    strands.bricks.subarray(start, start + strands.length[strand]),
  )
}

/**
 * Puts `partner`'s bricks after `strand`'s, or before them. `strand`'s bricks keep
 * where they were and which way they lie; the new ones join on at the end.
 */
export function bond(strands, strand, partner, partnerFirst) {
  const own = strandBricks({ strands }, strand)
  const other = strandBricks({ strands }, partner)
  const offset = strand * MAX_LENGTH
  const length = own.length + other.length
  const before = partnerFirst ? other.length : 0
  strands.bricks.set(
    partnerFirst ? [...other, ...own] : [...own, ...other],
    offset,
  )
  strands.length[strand] = length

  // the bonds before its own first brick would turn it: turn back by as much
  for (let at = 0; at < before; at++) {
    strands.angle[strand] -= turnAt(strands.bricks, offset, at)
  }
  layOut(strands.bricks, offset, length, strands.angle[strand], shape)
  const [ownX, ownZ] = meanOf(shape, before, before + own.length)
  strands.x[strand] -= ownX
  strands.z[strand] -= ownZ
  measure(strands, strand)
}

/**
 * Cuts a strand after its `at`-th brick; the tail becomes a strand of its own. Both
 * halves stay where they were, lying as they lay.
 */
export function split(strands, strand, at) {
  const tail = addTo(strands)
  if (tail < 0) return
  const offset = strand * MAX_LENGTH
  const length = strands.length[strand]
  const x = strands.x[strand]
  const z = strands.z[strand]
  const angle = strands.angle[strand]
  layOut(strands.bricks, offset, length, angle, shape)
  const [headX, headZ] = meanOf(shape, 0, at)
  const [tailX, tailZ] = meanOf(shape, at, length)
  let tailAngle = angle
  for (let bond = 0; bond < at; bond++) {
    tailAngle += turnAt(strands.bricks, offset, bond)
  }

  strands.bricks.copyWithin(tail * MAX_LENGTH, offset + at, offset + length)
  strands.length[strand] = at
  strands.length[tail] = length - at
  strands.x[strand] = x + headX
  strands.z[strand] = z + headZ
  strands.x[tail] = x + tailX
  strands.z[tail] = z + tailZ
  strands.angle[tail] = tailAngle
  strands.vx[tail] = strands.vx[strand]
  strands.vz[tail] = strands.vz[strand]
  strands.spin[tail] = strands.spin[strand]
  measure(strands, strand)
  measure(strands, tail)
}

/** Works out how far a strand's coil reaches, after its bricks change. */
export function measure(strands, strand) {
  const length = strands.length[strand]
  layOut(
    strands.bricks,
    strand * MAX_LENGTH,
    length,
    strands.angle[strand],
    shape,
  )
  strands.reach[strand] = reachOf(shape, length)
}
