import {
  addTo,
  createPool,
  removeFrom,
} from "@inglorious/utils/data-structures/pool.js"
import { separateDiscs } from "@inglorious/utils/physics/disc.js"

import { addPatch, forBricksNear } from "./food.js"
import {
  copyGenome,
  flagellumOf,
  GENOME_LENGTH,
  toleranceOf,
  writeGenome,
} from "./genome.js"
import { oxygenAt, oxygenBurn } from "./oxygen.js"
import { breathOf, shareLodgers } from "./partners.js"
import { addPhage } from "./phages.js"

/**
 * The cells, a pool with one typed array per property, and the life of each: it
 * swims by run and tumble, eats the bricks it touches, pays for living and for
 * swimming out of its store, divides when the store is full, and dies when it runs
 * out, or when a virus that got in bursts it. What it is made of goes back to the
 * water as food.
 *
 * One of them is the player's (`soup.player`, its id: indexes move as cells die).
 * It runs and tumbles towards where the player points (`soup.aim`, `steerPlayer`);
 * the others are plain bacteria (`steerOther`). The player's cell lives one life at
 * a time (`soup.life`): when it dies the soup goes "dying", then "choosing", and the
 * player picks the cell to carry on with (`possess`). The player may also let
 * their cell go while it lives (`release`), to choose another.
 */

export const PLAYING = "playing"
export const DYING = "dying"
export const CHOOSING = "choosing"
const NO_BITE = -1e9
const NOBODY = -1
const LOOK_AHEAD = 25 // how far ahead a cell compares the oxygen: two grid cells

export function createCells(capacity, tasteMemory) {
  return createPool(capacity, {
    id: Int32Array,
    kin: { type: Int32Array, fill: NOBODY }, // the life of the player's it descends from
    x: Float64Array,
    z: Float64Array,
    vx: Float64Array,
    vz: Float64Array,
    heading: Float64Array,
    flagellum: Uint8Array, // 0 to 6, read from the genome at birth
    tolerance: Uint8Array, // of oxygen, 0 to 6, read as the flagellum is
    genome: { type: Uint8Array, stride: GENOME_LENGTH },
    store: Float64Array,
    running: Uint8Array,
    tumbleIn: Int32Array,
    twist: Float64Array, // the tumble's turn still to make
    phase: Float64Array, // the flagellum's wave, for drawing
    beat: Float64Array, // how hard it beats, from limp (0) to running (1)
    tasted: { type: Float32Array, stride: tasteMemory }, // food around, tick by tick
    better: Float64Array, // how much richer than `tasteMemory` ticks ago
    sting: Float64Array, // how much oxygen has hurt it lately, 0 to 1 (chapter 8)
    lodgers: Uint8Array, // partners living inside (chapter 9)
    lodgedAt: { type: Int32Array, fill: NO_BITE }, // the tick one got in
    lastBite: { type: Int32Array, fill: NO_BITE },
    infected: Int32Array, // ticks until a virus bursts it, 0 if none
    infectedAt: Float64Array, // where it got in, as an angle from the heading
    dead: Uint8Array,
    bornAt: { type: Int32Array, fill: NO_BITE }, // the tick it was born of a division
    splitAngle: Float64Array, // from the mother's centre to it, for drawing the division
  })
}

export function createBursts(capacity) {
  return createPool(capacity, {
    x: Float64Array,
    z: Float64Array,
    heading: Float64Array,
    age: Int32Array,
  })
}

/** A new cell at `x, z`, its genome written by `write(genomes, offset)`. */
export function addCell(soup, x, z, rng, write) {
  const { cells } = soup
  const index = addTo(cells)
  if (index < 0) return index
  cells.id[index] = soup.nextId++
  cells.x[index] = x
  cells.z[index] = z
  cells.heading[index] = rng.random() * Math.PI * 2
  cells.phase[index] = rng.random() * Math.PI * 2
  write(cells.genome, index * GENOME_LENGTH)
  readTraits(cells, index)
  return index
}

/** What a cell's genome makes of it. */
function readTraits(cells, index) {
  const offset = index * GENOME_LENGTH
  cells.flagellum[index] = flagellumOf(cells.genome, offset)
  cells.tolerance[index] = toleranceOf(cells.genome, offset)
}

/** A cell with a random genome and a flagellum `length` long. */
export function addRandomCell(soup, x, z, length, rng) {
  return addCell(soup, x, z, rng, (genomes, offset) =>
    writeGenome(genomes, offset, length, rng),
  )
}

/** The index of the cell with this id, or -1 if it is gone. */
export function indexOf({ cells }, id) {
  for (let index = 0; index < cells.count; index++) {
    if (cells.id[index] === id && !cells.dead[index]) return index
  }
  return -1
}

/** The player's cell's index, while it is alive and the player's, else -1. */
export function playerIndex(soup) {
  return soup.state === PLAYING ? indexOf(soup, soup.player) : -1
}

/**
 * The player takes over a cell: a new life, whose goal is to divide before it ends.
 * Where a family is the goal (`familyGoal`, chapter 8), one of the last cell's
 * descendants carries the same family on.
 */
export function possess(soup, index) {
  const { cells } = soup
  soup.player = cells.id[index]
  soup.lives += 1
  const heir =
    soup.params.familyGoal > 0 &&
    soup.life !== null &&
    cells.kin[index] === soup.life.id
  soup.life = { id: heir ? soup.life.id : soup.lives, divisions: 0 }
  cells.kin[index] = soup.life.id
  soup.state = PLAYING
  soup.stateTicks = 0
}

/** The cells descended from the player's this life, theirs among them. */
export function familySize({ cells, life }) {
  let size = 0
  for (let index = 0; index < cells.count; index++) {
    if (cells.kin[index] === life?.id) size++
  }
  return size
}

/** The live cell nearest `x, z`, if one is near enough to be pressed, else -1. */
export function cellUnder({ cells, params }, x, z) {
  let best = -1
  let nearest = params.cellRadius * 2.5
  for (let index = 0; index < cells.count; index++) {
    if (cells.dead[index]) continue
    const distance = Math.hypot(cells.x[index] - x, cells.z[index] - z)
    if (distance < nearest) {
      nearest = distance
      best = index
    }
  }
  return best
}

/**
 * Every cell living one tick: steering, moving, eating, living; then the cells,
 * solid, are pushed apart. Cells born this tick wait for the next; those that died
 * are taken out at the end.
 */
export function stepCells(soup, rng) {
  const { cells } = soup
  const player = playerIndex(soup)
  const born = cells.count
  for (let index = 0; index < born; index++) {
    if (cells.dead[index]) continue
    if (index === player) steerPlayer(soup, index, rng)
    else steerOther(soup, index, rng)
    move(soup, index, rng)
    eat(soup, index)
    live(soup, index, rng)
  }
  // cells are solid: two never overlap
  separateDiscs(cells, {
    radius: soup.params.cellRadius,
    width: soup.params.width,
    depth: soup.params.depth,
    skip: (index) => cells.dead[index],
  })
  for (let index = cells.count - 1; index >= 0; index--) {
    if (cells.dead[index]) removeFrom(cells, index)
  }
}

/** A virus lands at `x, z`: whether it got into a cell there (one not yet infected). */
export function landPhage(soup, x, z) {
  const { cells, params } = soup
  for (let index = 0; index < cells.count; index++) {
    if (cells.dead[index] || cells.infected[index]) continue
    const dx = x - cells.x[index]
    const dz = z - cells.z[index]
    if (Math.hypot(dx, dz) > params.cellRadius) continue
    infect(soup, index, Math.atan2(dz, dx))
    return true
  }
  return false
}

/** A virus gets in, where it touched (`angle`, in the tank). */
export function infect({ cells, params }, index, angle) {
  cells.infected[index] = params.infectionTicks
  cells.infectedAt[index] = angle - cells.heading[index]
}

/**
 * The player's cell goes where they point (`soup.aim`) as a bacterium can: it runs
 * straight, drifting, and once more than `offCourse` off its way it stops and tumbles,
 * by a random turn as any cell's, but towards the point and never past it. There, it
 * rests. With nowhere to go it stays, tumbling now and then.
 */
function steerPlayer(soup, index, rng) {
  const { aim, cells, params } = soup
  cells.running[index] = 0
  if (!aim) {
    cells.tumbleIn[index] -= 1
    if (cells.tumbleIn[index] > 0) return
    tumble(cells, index, params, rng)
    const [low, high] = params.tumbleEvery
    cells.tumbleIn[index] = low + Math.floor(rng.random() * (high - low))
    return
  }
  cells.tumbleIn[index] = 0
  if (cells.twist[index] !== 0) return // still tumbling
  const dx = aim.x - cells.x[index]
  const dz = aim.z - cells.z[index]
  if (Math.hypot(dx, dz) < params.cellRadius) return
  const off = Math.atan2(dz, dx) - cells.heading[index]
  const gap = Math.atan2(Math.sin(off), Math.cos(off))
  if (Math.abs(gap) <= params.offCourse) {
    cells.running[index] = cells.flagellum[index] > 0 ? 1 : 0
    return
  }
  tumble(cells, index, params, rng)
  const size = Math.min(Math.abs(cells.twist[index]), Math.abs(gap))
  cells.twist[index] = size * Math.sign(gap)
}

/**
 * Any other cell is a plain bacterium: it runs, tumbling less while food around rises
 * and more while it falls; in food it tumbles often, so it keeps turning within the
 * patch rather than running out of it (area-restricted search). Danger ahead comes
 * before food (`headsForDanger`): it turns as when food falls.
 */
function steerOther(soup, index, rng) {
  const { cells, params, tick } = soup
  cells.running[index] =
    cells.flagellum[index] > 0 && cells.twist[index] === 0 ? 1 : 0
  const better = cells.better[index]
  const chance = headsForDanger(soup, index)
    ? params.tumbleFalling
    : tick - cells.lastBite[index] < params.inFood
      ? params.tumbleInFood
      : better > 0.1
        ? params.tumbleRising
        : better < -0.05
          ? params.tumbleFalling
          : params.tumbleAnyway
  if (rng.random() < chance) tumble(cells, index, params, rng)
}

/**
 * Whether a cell heads for danger: more oxygen than here, once what is here hurts it
 * (`oxygenFelt`, less with tolerance); or an infected cell near (`distressRadius`),
 * which gives off a signal of distress that others keep away from. Viruses themselves
 * it cannot sense.
 */
function headsForDanger(soup, index) {
  const { cells, oxygen, params } = soup
  const x = cells.x[index]
  const z = cells.z[index]
  const alongX = Math.cos(cells.heading[index])
  const alongZ = Math.sin(cells.heading[index])
  if (oxygen && cells.sting[index] > params.oxygenFelt) {
    const aheadX = clamp(x + alongX * LOOK_AHEAD, 0, params.width - 1)
    const aheadZ = clamp(z + alongZ * LOOK_AHEAD, 0, params.depth - 1)
    if (oxygenAt(soup, aheadX, aheadZ) > oxygenAt(soup, x, z)) return true
  }
  if (!params.distressRadius) return false
  for (let other = 0; other < cells.count; other++) {
    if (!cells.infected[other] || other === index) continue
    const dx = cells.x[other] - x
    const dz = cells.z[other] - z
    if (Math.hypot(dx, dz) > params.distressRadius) continue
    if (dx * alongX + dz * alongZ > 0) return true
  }
  return false
}

function tumble(cells, index, { tumbleMean }, rng) {
  const side = rng.random() < 0.5 ? -1 : 1
  cells.twist[index] += tumbleMean * (0.4 + rng.random() * 1.2) * side
}

/**
 * The cell turns by what is left of its tumble, and eases towards the speed it
 * wants: straight ahead while running, none at rest, where it only jiggles. It
 * speeds up as its flagella bundle up (`spinUp`) and stops almost at once
 * (`spinDown`): at a cell's size water is as thick as honey, and nothing coasts.
 */
function move({ cells, params }, index, rng) {
  const { twistSpeed, swim, drift, jiggle, cellRadius, width, depth } = params
  const twist = cells.twist[index]
  if (twist !== 0) {
    const turn = clamp(twist, -twistSpeed, twistSpeed)
    cells.heading[index] += turn
    cells.twist[index] = Math.abs(twist - turn) < 1e-6 ? 0 : twist - turn
  }
  let speed = 0
  const glide = cells.running[index] ? params.spinUp : params.spinDown
  if (cells.running[index]) {
    cells.heading[index] += (rng.random() - 0.5) * 2 * drift
    speed = (swim * cells.flagellum[index]) / 6
  }
  const heading = cells.heading[index]
  cells.vx[index] += (Math.cos(heading) * speed - cells.vx[index]) * glide
  cells.vz[index] += (Math.sin(heading) * speed - cells.vz[index]) * glide
  let x = cells.x[index] + cells.vx[index] + (rng.random() - 0.5) * 2 * jiggle
  let z = cells.z[index] + cells.vz[index] + (rng.random() - 0.5) * 2 * jiggle
  // off the walls, as a ball off a cushion
  if (x < cellRadius || x > width - cellRadius) {
    cells.heading[index] = Math.PI - cells.heading[index]
    cells.vx[index] = -cells.vx[index]
    x = clamp(x, cellRadius, width - cellRadius)
  }
  if (z < cellRadius || z > depth - cellRadius) {
    cells.heading[index] = -cells.heading[index]
    cells.vz[index] = -cells.vz[index]
    z = clamp(z, cellRadius, depth - cellRadius)
  }
  cells.x[index] = x
  cells.z[index] = z
  cells.beat[index] += (cells.running[index] - cells.beat[index]) * 0.15
  cells.phase[index] += 0.08 + 0.92 * cells.beat[index]
}

/** Eats the bricks it touches, and tastes whether food around is rising. */
function eat(soup, index) {
  const { cells, food, params, tick } = soup
  const x = cells.x[index]
  const z = cells.z[index]
  const reach = params.cellRadius + 2
  let around = 0
  forBricksNear(soup, x, z, params.tasteRadius, (brick, distance) => {
    around += 1
    if (distance >= reach || cells.store[index] >= 1) return
    food.eaten[brick] = 1
    cells.store[index] += params.bite
    cells.lastBite[index] = tick
  })
  const slot = index * params.tasteMemory + (tick % params.tasteMemory)
  const before = cells.tasted[slot]
  cells.tasted[slot] = around
  cells.better[index] = (around - before) / Math.max(3, before)
}

/**
 * A full store divides the cell at once, before living costs anything: checked after
 * the cost, eating up to full and paying for the tick left it just short of full for
 * ever, the ring closed and no division.
 */
function live(soup, index, rng) {
  const { cells, params } = soup
  if (cells.infected[index] > 0) {
    // an infected cell no longer divides: the virus has its machinery
    cells.infected[index] -= 1
    if (cells.infected[index] === 0) {
      die(soup, index, "virus", rng)
      return
    }
  } else if (cells.store[index] >= 1 && ready(soup, index)) {
    divide(soup, index, rng)
  }
  const burn = oxygenBurn(soup, index)
  const sting = burn / params.oxygenHarm
  cells.sting[index] += (sting - cells.sting[index]) / params.tasteMemory
  cells.store[index] += breathOf(soup, index) - params.upkeep - burn
  if (cells.running[index]) {
    cells.store[index] -= (params.swimCost * cells.flagellum[index]) / 6
  }
  if (cells.store[index] <= 0) {
    // what cost it most: living, or the oxygen
    die(soup, index, burn > params.upkeep ? "oxygen" : "starved", rng)
  }
}

/** It bursts, and what it was made of goes back to the water: food for others. */
function die(soup, index, cause, rng) {
  const { cells, params, bursts } = soup
  const x = cells.x[index]
  const z = cells.z[index]
  cells.dead[index] = 1
  const burst = addTo(bursts)
  if (burst >= 0) {
    bursts.x[burst] = x
    bursts.z[burst] = z
    bursts.heading[burst] = cells.heading[index]
  }
  addPatch(soup, x, z, params.deathSpread, params.deathBricks, rng)
  if (cause === "virus") {
    for (let copy = 0; copy < params.phageBurst; copy++) {
      const angle = (copy / params.phageBurst) * Math.PI * 2 + rng.random()
      const speed = params.phageBurstSpeed
      addPhage(
        soup,
        x,
        z,
        rng,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
      )
    }
  }
  if (soup.state !== PLAYING || cells.id[index] !== soup.player) return
  endLife(soup, cause)
  soup.state = DYING
}

/**
 * The player lets their cell go, bored with it, say: the life ends, the cell swims
 * on as any other, and the player chooses straight away, with no burst to watch.
 */
export function release(soup) {
  if (soup.state !== PLAYING) return
  endLife(soup, "released")
  soup.state = CHOOSING
}

/** The player's life ends, of `cause`: what it left is noted for the words. */
function endLife(soup, cause) {
  const { cells, params } = soup
  const { id, divisions } = soup.life
  let descendants = 0
  for (let other = 0; other < cells.count; other++) {
    if (cells.dead[other] || cells.id[other] === soup.player) continue
    if (cells.kin[other] === id) descendants++
  }
  if (divisions >= params.divisionGoal) soup.livesDivided += 1
  soup.death = { cause, divisions, descendants }
  soup.stateTicks = 0
}

/** Whether a cell has had time to copy its genome since it was born (`cycleTicks`). */
function ready({ cells, params, tick }, index) {
  return tick - cells.bornAt[index] >= params.cycleTicks
}

/** Two daughters, side by side, each with a copy of the genome, maybe changed. */
function divide(soup, index, rng) {
  const { cells, params } = soup
  const players = soup.state === PLAYING && cells.id[index] === soup.player
  if (cells.count >= params.maxCells && !players) {
    cells.store[index] = 0.95
    return
  }
  // the daughters lie side by side across the heading, a radius either side of
  // where the mother was
  const side = cells.heading[index] + Math.PI / 2
  const dx = Math.cos(side) * params.cellRadius
  const dz = Math.sin(side) * params.cellRadius
  const parent = index * GENOME_LENGTH
  const twin = addCell(
    soup,
    cells.x[index] + dx,
    cells.z[index] + dz,
    rng,
    (genomes, at) => copyGenome(genomes, parent, at, params.mutation, rng),
  )
  if (twin < 0) {
    cells.store[index] = 0.95
    return
  }
  cells.store[index] = 0.5
  cells.store[twin] = 0.5
  cells.heading[twin] = cells.heading[index]
  cells.vx[twin] = cells.vx[index]
  cells.vz[twin] = cells.vz[index]
  cells.kin[twin] = cells.kin[index]
  cells.sting[twin] = cells.sting[index]
  shareLodgers(soup, index, twin, rng)
  cells.x[index] -= dx
  cells.z[index] -= dz
  cells.bornAt[index] = soup.tick
  cells.bornAt[twin] = soup.tick
  cells.splitAngle[index] = side + Math.PI
  cells.splitAngle[twin] = side
  // the cell itself is the other daughter: its genome is copied too
  copyGenome(cells.genome, parent, parent, params.mutation, rng)
  readTraits(cells, index)
  if (!players) return
  soup.life.divisions += 1
  if (soup.life.divisions >= params.divisionGoal) soup.goalReached = true
}

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value
}
