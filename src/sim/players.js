import { createRng } from "@inglorious/utils/math/rng.js"

import { strokesAlong } from "./brush.js"

/**
 * Simulated players, to measure whether the currents matter. Each one draws brush
 * strokes as a person would, as gestures: a drag of a fixed length and speed, then a
 * pause. "random" and "guided" share the same timing and the same amount of
 * dragging, so the only difference between them is where they drag.
 *
 * A player has its own random generator, seeded from the soup's seed but apart from
 * it: the soup draws the same numbers whatever the player does, and the same seed
 * and player always give the same game.
 */
export const PLAYER_DEFAULTS = {
  gestureTicks: 30, // one second at 1×
  gestureSpeed: 8, // tank units per tick, about 240 per second
  minGap: 60, // ticks between the end of a gesture and the start of the next
  maxGap: 120,
  guideRadius: 90, // the circle "guided" draws, through the hot source
  guideReach: 200, // agents this close to a source count as its own
}

export const PLAYERS = ["none", "random", "guided"]

const PLAYER_SALT = 0x5eed

/**
 * @param {"none" | "random" | "guided"} kind
 * @param {number} seed - The soup's seed.
 * @param {Object} [options] - Overrides for `PLAYER_DEFAULTS`.
 */
export function createPlayer(kind, seed, options = {}) {
  if (!PLAYERS.includes(kind)) throw new Error(`Unknown player "${kind}"`)
  const rng = createRng((seed ^ PLAYER_SALT) | 0)
  const settings = { ...PLAYER_DEFAULTS, ...options }
  const nextGesture = Math.round(rng.random(0, settings.maxGap))
  return {
    kind,
    options: settings,
    rng: rng.getState(),
    nextGesture,
    gesture: null, // { ticksLeft, x, z, ... } while dragging
    guide: [], // per source, the angle where the last guided gesture stopped
    dragged: 0, // total length dragged, to check that players are comparable
  }
}

/**
 * What the player does before the soup's next tick: the input for `stepSoup`. It
 * looks at the soup as a person would look at the screen, and never changes it.
 */
export function playerInput(player, soup) {
  if (player.kind === "none") return { strokes: [] }

  const rng = createRng({ state: player.rng })
  const { options } = player

  if (!player.gesture && soup.tick >= player.nextGesture) {
    player.gesture =
      player.kind === "random"
        ? startRandom(soup, options, rng)
        : startGuided(player, soup, options)
  }

  let strokes = []
  if (player.gesture) {
    const { from, to } = advance(player.gesture, soup, options)
    strokes = strokesAlong(from, to, soup.params.brushRadius / 2)
    player.dragged += Math.hypot(to[0] - from[0], to[2] - from[2])
    if (--player.gesture.ticksLeft <= 0) {
      if (player.kind === "guided") {
        player.guide[player.gesture.source] = player.gesture.angle
      }
      player.gesture = null
      player.nextGesture =
        soup.tick + 1 + Math.round(rng.random(options.minGap, options.maxGap))
    }
  }

  player.rng = rng.getState()
  return { strokes }
}

/** A straight drag from a random point in a random direction, bouncing off the walls. */
function startRandom({ params }, { gestureTicks }, rng) {
  const margin = params.brushRadius
  const angle = rng.random() * Math.PI * 2
  return {
    path: "line",
    ticksLeft: gestureTicks,
    x: margin + rng.random() * (params.width - 2 * margin),
    z: margin + rng.random() * (params.depth - 2 * margin),
    dx: Math.cos(angle),
    dz: Math.sin(angle),
  }
}

/**
 * A simple rule that keeps water turning between a hot source and cooler water: it
 * drags round a circle that passes through the source, beside it on the side of the
 * middle of the tank, so the circle stays clear of the walls. It tends the source
 * with the most replicators around it, and carries on round the circle from where
 * it last stopped there.
 */
function startGuided(
  player,
  { agents, params },
  { gestureTicks, guideRadius, guideReach },
) {
  const counts = params.sources.map(() => 0)
  for (let agent = 0; agent < agents.count; agent++) {
    params.sources.forEach(({ x, z }, index) => {
      const dx = agents.x[agent] - x
      const dz = agents.z[agent] - z
      if (dx * dx + dz * dz <= guideReach * guideReach) counts[index]++
    })
  }
  const source = counts.indexOf(Math.max(...counts))
  const { x, z } = params.sources[source]

  const towardsMiddle = Math.atan2(params.depth / 2 - z, params.width / 2 - x)
  const sameSpot = x === params.width / 2 && z === params.depth / 2
  const outwards = sameSpot ? 0 : towardsMiddle
  const centreX = x + Math.cos(outwards) * guideRadius
  const centreZ = z + Math.sin(outwards) * guideRadius

  return {
    path: "circle",
    ticksLeft: gestureTicks,
    source,
    centreX,
    centreZ,
    radius: guideRadius,
    // start where the circle passes through the source, unless already on the way round
    angle: player.guide[source] ?? outwards + Math.PI,
  }
}

function advance(gesture, { params }, { gestureSpeed }) {
  if (gesture.path === "circle") {
    const { centreX, centreZ, radius } = gesture
    const from = point(centreX, centreZ, radius, gesture.angle)
    gesture.angle += gestureSpeed / radius
    return { from, to: point(centreX, centreZ, radius, gesture.angle) }
  }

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

function point(centreX, centreZ, radius, angle) {
  return [
    centreX + Math.cos(angle) * radius,
    0,
    centreZ + Math.sin(angle) * radius,
  ]
}
