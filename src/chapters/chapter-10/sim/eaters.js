import {
  addTo,
  createPool,
  removeFrom,
} from "@inglorious/utils/data-structures/pool.js"

/**
 * The eaters: cells that turn where they like and swallow whole whatever is small
 * enough, bacteria always, another eater once they are `bigger` times its mass. Mass
 * is all there is to one: it is its size, its store and its safety. Living burns a
 * share of it, a meal adds to it, at `divideAt` it divides into two halves, and under
 * `starveAt` it dies.
 *
 * One is the player's (`soup.player`, its id) and goes where they point; its family
 * (`family`) and the strangers hunt by one rule (`chooseWay`): away from whoever
 * could swallow them, else to the nearest meal. A family does not eat its own.
 */

export const PLAYING = "playing"
export const DYING = "dying"
export const CHOOSING = "choosing"
const LONG_AGO = -1e9
const WANDER = 0.12 // radians a tick, with nothing in sight
const ARRIVED = 0.5 // of its radius: this near where it is pointed, it rests
const CLEAR = 12 // a stranger this much farther than touching is no threat to rush from

export function createEaters(capacity) {
  return createPool(capacity, {
    id: Int32Array,
    family: Uint8Array, // of the player's
    x: Float64Array,
    z: Float64Array,
    vx: Float64Array,
    vz: Float64Array,
    heading: Float64Array,
    mass: Float64Array,
    phase: Float64Array, // its cilia's beat, for drawing
    dead: Uint8Array,
    bornAt: { type: Int32Array, fill: LONG_AGO },
    splitAngle: Float64Array,
  })
}

/** What has been swallowed, for drawing it inside: by whom, where it got in, how big, what. */
export function createMeals(capacity) {
  return createPool(capacity, {
    host: Int32Array,
    angle: Float64Array,
    size: Float64Array,
    kind: Uint8Array,
    age: Int32Array,
  })
}

/** The kinds of meal. */
export const BACTERIUM = 0
export const GREEN = 1
export const EATER = 2

export function addEater(soup, { x, z, mass = 1, heading = 0, family = 0 }) {
  const { eaters } = soup
  const index = addTo(eaters)
  if (index < 0) return index
  Object.entries({ id: soup.nextId++, x, z, mass, heading, family }).forEach(
    ([name, value]) => (eaters[name][index] = value),
  )
  return index
}

export function indexOf({ eaters }, id) {
  for (let index = 0; index < eaters.count; index++) {
    if (eaters.id[index] === id && !eaters.dead[index]) return index
  }
  return -1
}

/** The index of the player's eater while it lives, else -1. */
export function playerIndex(soup) {
  return soup.state === PLAYING ? indexOf(soup, soup.player) : -1
}

export function familySize({ eaters }) {
  let size = 0
  for (let index = 0; index < eaters.count; index++)
    size += eaters.family[index]
  return size
}

export function radiusOf({ eaters, params }, index) {
  return params.eaterRadius * Math.sqrt(eaters.mass[index])
}

/** Whether one could swallow the other: never one of its own family. */
export function canSwallow({ eaters, params }, index, other) {
  if (eaters.family[index] && eaters.family[other]) return false
  return eaters.mass[index] >= eaters.mass[other] * params.bigger
}

/** The one of the family under a press at `x, z`, or -1. */
export function heirUnder(soup, x, z) {
  const { eaters } = soup
  let best = -1
  let nearest = Infinity
  for (let index = 0; index < eaters.count; index++) {
    if (!eaters.family[index] || eaters.dead[index]) continue
    const distance = Math.hypot(eaters.x[index] - x, eaters.z[index] - z)
    if (distance > radiusOf(soup, index) * 1.6 || distance >= nearest) continue
    nearest = distance
    best = index
  }
  return best
}

/** Every eater living one tick; `target`, where the player points, or null. */
export function stepEaters(soup, target, rng) {
  const { eaters } = soup
  const player = playerIndex(soup)
  const born = eaters.count
  for (let index = 0; index < born; index++) {
    if (eaters.dead[index]) continue
    const way =
      index === player
        ? wayTo(soup, index, target)
        : chooseWay(soup, index, rng)
    move(soup, index, way, index === player ? 1 : soup.params.strangerPace)
  }
  pushApart(soup)
  for (let index = 0; index < born; index++) {
    if (!eaters.dead[index]) eat(soup, index)
  }
  for (let index = 0; index < born; index++) {
    if (!eaters.dead[index]) live(soup, index)
  }
  for (let index = eaters.count - 1; index >= 0; index--) {
    if (eaters.dead[index]) removeFrom(eaters, index)
  }
  strangerIn(soup, rng)
  ageMeals(soup)
}

/** The heading from an eater to a point, or null once it is there, or with no point. */
function wayTo(soup, index, target) {
  if (!target) return null
  const { eaters } = soup
  const dx = target.x - eaters.x[index]
  const dz = target.z - eaters.z[index]
  if (Math.hypot(dx, dz) < radiusOf(soup, index) * ARRIVED) return null
  return Math.atan2(dz, dx)
}

/** Away from the nearest that could swallow it; else to the nearest meal; else about. */
function chooseWay(soup, index, rng) {
  const { eaters, params, prey } = soup
  const x = eaters.x[index]
  const z = eaters.z[index]
  const heading = eaters.heading[index]
  let threat = -1
  let danger = params.sight
  let meal = null
  let nearest = params.sight
  for (let other = 0; other < eaters.count; other++) {
    if (other === index || eaters.dead[other]) continue
    const dx = eaters.x[other] - x
    const dz = eaters.z[other] - z
    const distance = Math.hypot(dx, dz) - radiusOf(soup, other)
    if (canSwallow(soup, other, index) && distance < danger) {
      danger = distance
      threat = other
    } else if (canSwallow(soup, index, other) && distance < nearest) {
      nearest = distance
      meal = Math.atan2(dz, dx)
    }
  }
  if (
    threat >= 0 &&
    danger < radiusOf(soup, index) + params.sight / 2 - CLEAR
  ) {
    return awayFrom(soup, index, eaters.x[threat], eaters.z[threat])
  }
  for (let one = 0; one < prey.count; one++) {
    if (prey.eaten[one]) continue
    const dx = prey.x[one] - x
    const dz = prey.z[one] - z
    const distance = Math.hypot(dx, dz)
    if (distance >= nearest) continue
    nearest = distance
    meal = Math.atan2(dz, dx)
  }
  return meal ?? heading + (rng.random() - 0.5) * 2 * WANDER
}

/** Away from a point, sliding along a wall rather than into it. */
function awayFrom({ eaters, params }, index, fromX, fromZ) {
  const x = eaters.x[index]
  const z = eaters.z[index]
  const edge = params.eaterRadius * 2
  let dx = x - fromX
  let dz = z - fromZ
  if ((x < edge && dx < 0) || (x > params.width - edge && dx > 0)) dx = 0
  if ((z < edge && dz < 0) || (z > params.depth - edge && dz > 0)) dz = 0
  // in a corner: along the wall with more room
  if (!dx && !dz) dx = params.width / 2 - x
  return Math.atan2(dz, dx)
}

/** It turns towards `way` and swims; with none it stops. */
function move({ eaters, params }, index, way, pace) {
  const { turn, swim, slowing, glide, eaterRadius, width, depth } = params
  let speed = 0
  if (way !== null) {
    const off = way - eaters.heading[index]
    const gap = Math.atan2(Math.sin(off), Math.cos(off))
    eaters.heading[index] += clamp(gap, -turn, turn)
    speed = swim * pace * eaters.mass[index] ** -slowing
    // slower through a sharp turn, so it does not circle what it is after
    speed *= Math.max(0.3, Math.cos(gap))
  }
  const heading = eaters.heading[index]
  eaters.vx[index] += (Math.cos(heading) * speed - eaters.vx[index]) * glide
  eaters.vz[index] += (Math.sin(heading) * speed - eaters.vz[index]) * glide
  const radius = eaterRadius * Math.sqrt(eaters.mass[index])
  eaters.x[index] = clamp(
    eaters.x[index] + eaters.vx[index],
    radius,
    width - radius,
  )
  eaters.z[index] = clamp(
    eaters.z[index] + eaters.vz[index],
    radius,
    depth - radius,
  )
  eaters.phase[index] += 0.1 + 0.25 * (speed / swim)
}

/** Two that cannot swallow each other are solid. */
function pushApart(soup) {
  const { eaters } = soup
  for (let a = 0; a < eaters.count; a++) {
    for (let b = a + 1; b < eaters.count; b++) {
      if (canSwallow(soup, a, b) || canSwallow(soup, b, a)) continue
      const dx = eaters.x[b] - eaters.x[a]
      const dz = eaters.z[b] - eaters.z[a]
      const distance = Math.hypot(dx, dz) || 1
      const overlap = radiusOf(soup, a) + radiusOf(soup, b) - distance
      if (overlap <= 0) continue
      const push = overlap / 2 / distance
      eaters.x[a] -= dx * push
      eaters.z[a] -= dz * push
      eaters.x[b] += dx * push
      eaters.z[b] += dz * push
    }
  }
}

/** Swallows every bacterium it touches, and an eater small enough once its middle is inside. */
function eat(soup, index) {
  const { eaters, params, prey } = soup
  const x = eaters.x[index]
  const z = eaters.z[index]
  const radius = radiusOf(soup, index)
  for (let one = 0; one < prey.count; one++) {
    if (prey.eaten[one]) continue
    const dx = prey.x[one] - x
    const dz = prey.z[one] - z
    if (Math.hypot(dx, dz) > radius) continue
    prey.eaten[one] = 1
    const kind = prey.green[one] ? GREEN : BACTERIUM
    swallow(soup, index, dx, dz, params.preyRadius, kind, params.preyMeal)
  }
  for (let other = 0; other < eaters.count; other++) {
    if (other === index || eaters.dead[other]) continue
    const dx = eaters.x[other] - x
    const dz = eaters.z[other] - z
    if (Math.hypot(dx, dz) > radius || !canSwallow(soup, index, other)) continue
    const gain = eaters.mass[other] * params.eaterMeal
    swallow(soup, index, dx, dz, radiusOf(soup, other), EATER, gain)
    die(soup, other, "eaten")
  }
}

function swallow({ eaters, meals, params }, index, dx, dz, size, kind, gain) {
  eaters.mass[index] = Math.min(params.divideAt, eaters.mass[index] + gain)
  const meal = addTo(meals)
  if (meal < 0) return
  meals.host[meal] = eaters.id[index]
  meals.angle[meal] = Math.atan2(dz, dx) - eaters.heading[index]
  meals.size[meal] = size
  meals.kind[meal] = kind
}

/** A full one divides, before living costs anything; a wasted one dies. */
function live(soup, index) {
  const { eaters, params } = soup
  if (eaters.mass[index] >= params.divideAt) divide(soup, index)
  eaters.mass[index] *= 1 - params.upkeep
  if (eaters.mass[index] < params.starveAt) die(soup, index, "starved")
}

/** Two halves, side by side; the strangers only while there are few. */
function divide(soup, index) {
  const { eaters, params } = soup
  const strangers = eaters.count - familySize(soup)
  if (!eaters.family[index] && strangers >= params.strangersMost) return
  const side = eaters.heading[index] + Math.PI / 2
  const half = params.divideAt / 2
  const reach = params.eaterRadius * Math.sqrt(half)
  const dx = Math.cos(side) * reach
  const dz = Math.sin(side) * reach
  const twin = addEater(soup, {
    x: eaters.x[index] + dx,
    z: eaters.z[index] + dz,
    mass: half,
    heading: eaters.heading[index],
    family: eaters.family[index],
  })
  if (twin < 0) return
  eaters.mass[index] = half
  eaters.x[index] -= dx
  eaters.z[index] -= dz
  eaters.phase[twin] = eaters.phase[index]
  eaters.bornAt[index] = eaters.bornAt[twin] = soup.tick
  eaters.splitAngle[index] = side + Math.PI
  eaters.splitAngle[twin] = side
  if (index === playerIndex(soup)) soup.divisions += 1
}

function die(soup, index, cause) {
  const { eaters } = soup
  const players = index === playerIndex(soup)
  eaters.dead[index] = 1
  if (!players) return
  soup.death = { cause }
  soup.state = DYING
  soup.stateTicks = 0
}

/** While strangers are few, one now and then comes in at the wall farthest from the player. */
function strangerIn(soup, rng) {
  const { eaters, lastSeen, params } = soup
  if (eaters.count - familySize(soup) >= params.strangers) return
  if (rng.random() >= params.strangerChance) return
  const { width, depth } = params
  const left = lastSeen.x > width / 2
  addEater(soup, {
    x: left ? params.eaterRadius : width - params.eaterRadius,
    z: rng.random() * depth,
    mass: strangerMass(params, rng),
    heading: left ? 0 : Math.PI,
  })
}

/** How big a stranger is when it comes. */
export function strangerMass({ strangerSizes: [least, most] }, rng) {
  return least + rng.random() * (most - least)
}

function ageMeals({ meals, params }) {
  for (let meal = meals.count - 1; meal >= 0; meal--) {
    meals.age[meal] += 1
    if (meals.age[meal] >= params.mealTicks) removeFrom(meals, meal)
  }
}

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value
}
