import { createRng } from "@inglorious/utils/math/rng.js"

import { strokesAlong } from "../../../sim/brush.js"
import { indexOf } from "./cells.js"
import { isFree, nearestSource } from "./metrics.js"

/**
 * Simulated players for chapter 6, to measure agency (cell phase technical design,
 * criterion 2). They drag as chapter 2's do, in gestures of a fixed length and
 * speed with a pause between, so they drag about as much as each other; only where
 * they drag differs. They read the soup as a person reads the screen:
 *
 * - "none": never drags.
 * - "stirrer": random drags.
 * - "carrier": among the cells well fed (a person sees a starving cell pale) with a
 *   pump (a blue stud) and not yet living on it, takes the one nearest a seep (its
 *   grey haze of hydrogen), and drags it, and those around it, towards the seep.
 * - "flinger": takes a cell from a source's middle and carries it, drag after drag,
 *   to the nearest seep, then picks another.
 *
 * A player has its own random generator, apart from the soup's: the soup draws the
 * same numbers whatever the player does.
 */
export const PLAYER_DEFAULTS = {
  gestureTicks: 30, // one second at 1×
  gestureSpeed: 8, // tank units per tick, about 240 per second
  minGap: 60, // ticks between the end of a gesture and the start of the next
  maxGap: 120,
  behind: 20, // a drag starts this far behind the cell it carries
  wellFed: 0.5, // "carrier" moves only cells with this share of what a division needs
  arrived: 60, // "flinger" lets go of a cell this close to where it was taking it
}

export const PLAYERS = ["none", "stirrer", "carrier", "flinger"]

const PLAYER_SALT = 0x5eed

/**
 * @param {"none" | "stirrer" | "carrier" | "flinger"} kind
 * @param {number} seed - The soup's seed.
 * @param {Object} [options] - Overrides for `PLAYER_DEFAULTS`.
 */
export function createPlayer(kind, seed, options = {}) {
  if (!PLAYERS.includes(kind)) throw new Error(`Unknown player "${kind}"`)
  const rng = createRng((seed ^ PLAYER_SALT) | 0)
  const settings = { ...PLAYER_DEFAULTS, ...options }
  return {
    kind,
    options: settings,
    rng: rng.getState(),
    nextGesture: Math.round(rng.random(0, settings.maxGap)),
    gesture: null, // { ticksLeft, x, z, dx, dz } while dragging
    carrying: -1, // the id of the cell "flinger" is taking away
    dragged: 0,
  }
}

/** What the player does before the soup's next tick: the input for `stepSoup`. */
export function playerInput(player, soup) {
  if (player.kind === "none") return { strokes: [] }
  const rng = createRng({ state: player.rng })
  const { options } = player

  if (!player.gesture && soup.tick >= player.nextGesture) {
    player.gesture = START[player.kind](player, soup, options, rng)
    if (!player.gesture) player.nextGesture = soup.tick + options.minGap
  }

  let strokes = []
  if (player.gesture) {
    const { from, to } = advance(player.gesture, soup, options)
    strokes = strokesAlong(from, to, soup.params.brushRadius / 2)
    player.dragged += Math.hypot(to[0] - from[0], to[2] - from[2])
    if (--player.gesture.ticksLeft <= 0) {
      player.gesture = null
      player.nextGesture =
        soup.tick + 1 + Math.round(rng.random(options.minGap, options.maxGap))
    }
  }

  player.rng = rng.getState()
  return { strokes }
}

function startStirrer(player, { params }, { gestureTicks }, rng) {
  const margin = params.brushRadius
  const angle = rng.random() * Math.PI * 2
  return {
    ticksLeft: gestureTicks,
    x: margin + rng.random() * (params.width - 2 * margin),
    z: margin + rng.random() * (params.depth - 2 * margin),
    dx: Math.cos(angle),
    dz: Math.sin(angle),
  }
}

/**
 * The well-fed cell with a pump nearest a seep, of those it does not feed yet,
 * dragged straight towards the seep.
 */
function startCarrier(player, soup, options) {
  const { cells } = soup
  let front = -1
  let nearest = Infinity
  let to = null
  for (let index = 0; index < cells.count; index++) {
    if (cells.store[index] < options.wellFed * cells.need[index]) continue
    // a cell its pump already feeds is there
    if (!isFree(soup, index) || cells.fed[index] >= soup.params.upkeep) continue
    const { seep, distance } = nearestSeep(soup, cells.x[index], cells.z[index])
    if (!seep || distance >= nearest) continue
    nearest = distance
    front = index
    to = seep
  }
  if (front < 0) return null
  return towards(soup, options, front, to)
}

/**
 * The cell it is carrying, towards the nearest seep; or, with none or once there,
 * the cell nearest a source's middle.
 */
function startFlinger(player, soup, options) {
  const { cells } = soup
  let index = indexOf(cells, player.carrying)
  if (index >= 0) {
    const { distance } = nearestSeep(soup, cells.x[index], cells.z[index])
    if (distance < options.arrived) index = -1
  }
  if (index < 0) {
    let nearest = Infinity
    for (let other = 0; other < cells.count; other++) {
      const { distance } = nearestSource(soup, cells.x[other], cells.z[other])
      if (distance < nearest) [nearest, index] = [distance, other]
    }
    if (index < 0) return null
    player.carrying = cells.id[index]
  }
  const { seep } = nearestSeep(soup, cells.x[index], cells.z[index])
  if (!seep) return null
  return towards(soup, options, index, seep)
}

/** A drag carrying the cell at `index` straight towards `to`. */
function towards(soup, options, index, to) {
  const x = soup.cells.x[index]
  const z = soup.cells.z[index]
  const length = Math.max(Math.hypot(to.x - x, to.z - z), 1)
  return dragFrom(soup, options, x, z, (to.x - x) / length, (to.z - z) / length)
}

/** The nearest seep to `x, z`, and how far it is (`Infinity` with none). */
function nearestSeep({ hydrogen }, x, z) {
  let seep = null
  let distance = Infinity
  for (const candidate of hydrogen.seeps) {
    const away = Math.hypot(x - candidate.x, z - candidate.z)
    if (away < distance) [seep, distance] = [candidate, away]
  }
  return { seep, distance }
}

/** A drag from just behind `x, z` along `dx, dz`, kept inside the tank. */
function dragFrom({ params }, { gestureTicks, behind }, x, z, dx, dz) {
  const margin = params.brushRadius
  return {
    ticksLeft: gestureTicks,
    x: clamp(x - dx * behind, margin, params.width - margin),
    z: clamp(z - dz * behind, margin, params.depth - margin),
    dx,
    dz,
  }
}

const START = {
  stirrer: startStirrer,
  carrier: startCarrier,
  flinger: startFlinger,
}

/** One tick of a gesture: a straight line, bouncing off the walls. */
function advance(gesture, { params }, { gestureSpeed }) {
  const margin = params.brushRadius
  const from = [gesture.x, 0, gesture.z]
  let x = gesture.x + gesture.dx * gestureSpeed
  let z = gesture.z + gesture.dz * gestureSpeed
  if (x < margin || x > params.width - margin) {
    gesture.dx *= -1
    x = gesture.x + gesture.dx * gestureSpeed
  }
  if (z < margin || z > params.depth - margin) {
    gesture.dz *= -1
    z = gesture.z + gesture.dz * gestureSpeed
  }
  gesture.x = x
  gesture.z = z
  return { from, to: [x, 0, z] }
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value))
}
