import { createRng } from "@inglorious/utils/math/rng.js"

import { strokesAlong } from "../../../sim/brush.js"
import { placeAt, WATER } from "./strands.js"

/**
 * Simulated players for chapter 1, to measure whether herding matters. They drag in
 * gestures as chapter 2's do (`src/chapters/chapter-2/sim/players.js`): "stirrer"
 * drags straight lines from random points in random directions; "herder" takes the
 * strand in open water nearest to a shelter (a mineral surface or a warm pore) and
 * drags from just behind it straight to the shelter's centre; "eager" herds the
 * same way without resting between drags, closer to a person playing chapter 1 (who
 * built 32 bricks in seconds, while "herder" did not in ten minutes). Each has its
 * own random generator, apart from the soup's.
 */
export const PLAYER_DEFAULTS = {
  gestureTicks: 30,
  gestureSpeed: 8,
  minGap: 60,
  maxGap: 120,
  behind: 20,
}

export const PLAYERS = ["none", "stirrer", "herder", "eager"]

// What a kind of player does differently from the defaults.
const KIND_DEFAULTS = { eager: { minGap: 5, maxGap: 15 } }

const PLAYER_SALT = 0x5eed

export function createPlayer(kind, seed, options = {}) {
  if (!PLAYERS.includes(kind)) throw new Error(`Unknown player "${kind}"`)
  const rng = createRng((seed ^ PLAYER_SALT) | 0)
  const settings = { ...PLAYER_DEFAULTS, ...KIND_DEFAULTS[kind], ...options }
  return {
    kind,
    options: settings,
    rng: rng.getState(),
    nextGesture: Math.round(rng.random(0, settings.maxGap)),
    gesture: null,
    dragged: 0,
  }
}

/** What the player does before the soup's next tick: the input for `stepSoup`. */
export function playerInput(player, soup) {
  if (player.kind === "none") return { strokes: [] }

  const rng = createRng({ state: player.rng })
  const { options } = player

  if (!player.gesture && soup.tick >= player.nextGesture) {
    player.gesture = START[player.kind](soup, options, rng)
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

const START = {
  stirrer: startStirrer,
  herder: startHerder,
  eager: startHerder,
}

function startStirrer({ params }, { gestureTicks }, rng) {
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

function startHerder(soup, { gestureTicks, gestureSpeed, behind }) {
  const { strands, environment, params } = soup
  const shelters = [
    ...environment.minerals,
    ...environment.sources.filter(({ strength }) => strength > 0),
  ]
  if (!shelters.length) return null

  let best = null
  let nearest = Infinity
  for (let strand = 0; strand < strands.count; strand++) {
    const x = strands.x[strand]
    const z = strands.z[strand]
    if (placeAt(soup, x, z) !== WATER) continue
    for (const shelter of shelters) {
      const distance = Math.hypot(shelter.x - x, shelter.z - z)
      if (distance < nearest) {
        nearest = distance
        best = { x, z, shelter }
      }
    }
  }
  if (!best) return null

  const dx = (best.shelter.x - best.x) / nearest
  const dz = (best.shelter.z - best.z) / nearest
  // start far enough back that the drag ends on the shelter, not past it
  const back = Math.max(behind, gestureTicks * gestureSpeed - nearest)
  const margin = params.brushRadius
  return {
    ticksLeft: gestureTicks,
    x: clamp(best.x - dx * back, margin, params.width - margin),
    z: clamp(best.z - dz * back, margin, params.depth - margin),
    dx,
    dz,
  }
}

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
