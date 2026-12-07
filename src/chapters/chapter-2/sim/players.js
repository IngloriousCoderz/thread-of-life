import { sample } from "@inglorious/utils/data-structures/field.js"
import { createRng } from "@inglorious/utils/math/rng.js"

import { strokesAlong } from "../../../sim/brush.js"
import { isFading } from "../../../sim/environment.js"
import { NO_HOST } from "./protocells.js"
import { isReplicator, isStocked, PLAYER_CLAN } from "./replicators.js"

/**
 * Simulated players, to measure whether the currents matter. Each one draws brush
 * strokes as a person would, as gestures: a drag of a fixed length and speed, then a
 * pause. "random" and "guided" share the same timing and the same amount of
 * dragging, so the only difference between them is where they drag; "colonizer"
 * drags only when it has a reason to, "wary" is a colonizer that keeps away from
 * rival colonies, and "strategist" one that attacks them only once it outnumbers them;
 * "cycler" runs the hot-cold cycle by hand, for tanks without convection rings;
 * "builder" is a colonizer that, with nowhere to colonise, carries replicators into
 * the lipids, so membranes form. Players only look after their own replicators, not
 * the rivals.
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
  colonizeShare: 0.5, // "colonizer" carries agents over while a source has less than this share of the busiest one
  richEnough: 0.5, // the strength a source needs to be worth going to
  settled: 60, // agents this close to the source being colonized have arrived
  behind: 20, // "colonizer" starts dragging this far behind the agent it carries
  occupied: 5, // "wary" avoids a source with at least this many rivals around it
  attackShare: 0.5, // "strategist" attacks once home holds this share of the rivals it attacks
}

export const PLAYERS = [
  "none",
  "random",
  "guided",
  "colonizer",
  "wary",
  "strategist",
  "cycler",
  "builder",
]

const PLAYER_SALT = 0x5eed

/**
 * @param {"none" | "random" | "guided" | "colonizer" | "wary" | "strategist" | "cycler" | "builder"} kind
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
    guide: {}, // by source id, the angle where the last guided gesture stopped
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
    player.gesture = START[player.kind](player, soup, options, rng)
    // nothing worth doing: look again after a short pause
    if (!player.gesture) player.nextGesture = soup.tick + options.minGap
  }

  let strokes = []
  if (player.gesture) {
    const { from, to } = advance(player.gesture, soup, options)
    strokes = strokesAlong(from, to, soup.params.brushRadius / 2)
    player.dragged += Math.hypot(to[0] - from[0], to[2] - from[2])
    if (--player.gesture.ticksLeft <= 0) {
      if (player.gesture.path === "circle") {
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
function startRandom(player, { params }, { gestureTicks }, rng) {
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
 * middle of the tank, so the circle stays clear of the walls. It turns the way the
 * water already flows round that circle, as a player following the motes would, so
 * it helps the convection ring instead of fighting it. It tends the source with the
 * most replicators around it, and carries on round the circle from where it last
 * stopped there.
 */
function startGuided(
  player,
  { agents, params, environment, grid },
  { gestureTicks, guideRadius, guideReach },
) {
  const counts = sourceCounts({ agents, environment }, guideReach)
  if (!counts.length) return null
  const {
    id: source,
    x,
    z,
  } = environment.sources[counts.indexOf(Math.max(...counts))]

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
    turn: flowAround(environment, grid, centreX, centreZ, guideRadius),
    // start where the circle passes through the source, unless already on the way round
    angle: player.guide[source] ?? outwards + Math.PI,
  }
}

/**
 * A rule for moving on. The replicators live mostly around one hot source, their
 * home; it looks for a source still rich and not fading, with far fewer replicators
 * than home (any such source, once home starts to fade), and picks the one that will
 * last longest. Then it takes the replicator furthest along the way there and drags
 * from just behind it straight towards that source, ending on it: the current
 * carries it, and those around it, where the convection rings would rarely take
 * them. With nowhere worth going it leaves the water alone, so it drags less than
 * the others: pushing where it is not needed only scatters replicators.
 *
 * It does not look at rivals. "wary" does: it leaves out the sources with a rival
 * colony around them, unless it has to leave home and every source is occupied, and
 * then it picks the one with the fewest rivals. "strategist" is wary too, until its
 * home is strong, holding at least `attackShare` as many of its replicators as a
 * rival source holds rivals: then it keeps streaming replicators there from home.
 */
function startColonizer(player, soup, options) {
  const { agents, params, environment, tick } = soup
  const {
    gestureTicks,
    gestureSpeed,
    guideReach,
    colonizeShare,
    richEnough,
    settled,
    behind,
    occupied,
  } = options
  const { sources } = environment
  const counts = sourceCounts(soup, guideReach)
  const rivals = sourceCounts(soup, guideReach, (clan) => clan !== PLAYER_CLAN)
  const wary = player.kind === "wary" || player.kind === "strategist"
  const strong = (index) =>
    player.kind === "strategist" &&
    counts[home] >= options.attackShare * rivals[index]
  if (sources.length < 2) return null
  const home = counts.indexOf(Math.max(...counts))
  const leaving = isFading(sources[home], tick)

  const better = (index, than) => {
    if (than < 0) return true
    if (wary && rivals[index] !== rivals[than]) {
      const free = rivals[index] < occupied
      if (free !== rivals[than] < occupied) return free
      if (!free) return rivals[index] < rivals[than]
    }
    return lifeLeft(sources[index], tick) > lifeLeft(sources[than], tick)
  }
  let target = -1
  for (let index = 0; index < sources.length; index++) {
    const source = sources[index]
    const worth =
      index !== home &&
      source.strength >= richEnough &&
      !isFading(source, tick) &&
      (leaving || counts[index] < colonizeShare * counts[home]) &&
      (!wary || leaving || rivals[index] < occupied || strong(index))
    if (worth && better(index, target)) target = index
  }
  if (target < 0) return null

  const { x: targetX, z: targetZ } = sources[target]
  let front = -1
  let nearest = Infinity
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] !== PLAYER_CLAN) continue
    const distance = Math.hypot(
      agents.x[agent] - targetX,
      agents.z[agent] - targetZ,
    )
    if (distance > settled && distance < nearest) {
      nearest = distance
      front = agent
    }
  }
  if (front < 0) return null

  const dx = (targetX - agents.x[front]) / nearest
  const dz = (targetZ - agents.z[front]) / nearest
  // start far enough back that the drag ends on the source, not past it
  const back = Math.max(behind, gestureTicks * gestureSpeed - nearest)
  const margin = params.brushRadius
  return {
    path: "line",
    ticksLeft: gestureTicks,
    x: clamp(agents.x[front] - dx * back, margin, params.width - margin),
    z: clamp(agents.z[front] - dz * back, margin, params.depth - margin),
    dx,
    dz,
  }
}

/**
 * The hot-cold cycle by hand, where no convection ring runs it. A replicator that is
 * warmed and full of bricks but still in water too warm to copy in needs carrying
 * out; one that is not warmed and not copying, in water too cool to warm it, needs
 * carrying in. It helps whichever group is larger: it drags from just behind one of
 * them, outwards from its nearest source, or towards that source, ending on it.
 */
function startCycler(player, soup, options, rng) {
  const { agents, environment, fields, grid, params } = soup
  const { gestureTicks, gestureSpeed, behind } = options
  if (!environment.sources.length) return null

  const out = []
  const inwards = []
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] !== PLAYER_CLAN || agents.copying[agent] > 0)
      continue
    const heat = sample(
      fields.temperature,
      grid,
      agents.x[agent],
      agents.z[agent],
    )
    if (agents.melted[agent]) {
      if (heat > params.coldThreshold && isStocked(agents, agent))
        out.push(agent)
    } else if (heat < params.hotThreshold) inwards.push(agent)
  }
  const outwards = out.length >= inwards.length
  const group = outwards ? out : inwards
  if (!group.length) return null

  const agent = group[Math.floor(rng.random() * group.length)]
  const x = agents.x[agent]
  const z = agents.z[agent]
  let source = environment.sources[0]
  let distance = Infinity
  for (const candidate of environment.sources) {
    const away = Math.hypot(x - candidate.x, z - candidate.z)
    if (away < distance) [source, distance] = [candidate, away]
  }
  const length = Math.max(distance, 1)
  const sign = outwards ? 1 : -1
  const dx = (sign * (x - source.x)) / length
  const dz = (sign * (z - source.z)) / length
  const reach = gestureTicks * gestureSpeed
  const back = outwards ? behind : Math.max(behind, reach - distance)
  const margin = params.brushRadius
  return {
    path: "line",
    ticksLeft: gestureTicks,
    x: clamp(x - dx * back, margin, params.width - margin),
    z: clamp(z - dz * back, margin, params.depth - margin),
    dx,
    dz,
  }
}

/**
 * Membranes by hand, against parasites: when there is nowhere to colonise, it takes
 * the free replicator nearest to a lipid zone, but not yet in it, and drags it there,
 * as "colonizer" drags towards a source. Parasites are shorter strands, so a person
 * can tell them apart: it carries only replicators.
 */
function startBuilder(player, soup, options, rng) {
  const moving = startColonizer(player, soup, options, rng)
  if (moving) return moving

  const { agents, environment, params } = soup
  const { gestureTicks, gestureSpeed, behind } = options
  let front = -1
  let zone = null
  let nearest = Infinity
  for (let agent = 0; agent < agents.count; agent++) {
    if (
      agents.clan[agent] !== PLAYER_CLAN ||
      agents.host[agent] !== NO_HOST ||
      !isReplicator(agents, agent)
    )
      continue
    for (const candidate of environment.lipidZones) {
      const distance = Math.hypot(
        agents.x[agent] - candidate.x,
        agents.z[agent] - candidate.z,
      )
      if (distance > candidate.radius / 2 && distance < nearest) {
        nearest = distance
        front = agent
        zone = candidate
      }
    }
  }
  if (front < 0) return null

  const dx = (zone.x - agents.x[front]) / nearest
  const dz = (zone.z - agents.z[front]) / nearest
  const back = Math.max(behind, gestureTicks * gestureSpeed - nearest)
  const margin = params.brushRadius
  return {
    path: "line",
    ticksLeft: gestureTicks,
    x: clamp(agents.x[front] - dx * back, margin, params.width - margin),
    z: clamp(agents.z[front] - dz * back, margin, params.depth - margin),
    dx,
    dz,
  }
}

function lifeLeft({ born, lifespan }, tick) {
  return lifespan - (tick - born)
}

const START = {
  random: startRandom,
  guided: startGuided,
  colonizer: startColonizer,
  wary: startColonizer,
  strategist: startColonizer,
  cycler: startCycler,
  builder: startBuilder,
}

/**
 * How many replicators are within `reach` of each live hot source: the player's own,
 * unless `counted(clan)` says which.
 */
function sourceCounts(
  { agents, environment },
  reach,
  counted = (clan) => clan === PLAYER_CLAN,
) {
  const counts = environment.sources.map(() => 0)
  for (let agent = 0; agent < agents.count; agent++) {
    if (!counted(agents.clan[agent])) continue
    environment.sources.forEach(({ x, z }, index) => {
      const dx = agents.x[agent] - x
      const dz = agents.z[agent] - z
      if (dx * dx + dz * dz <= reach * reach) counts[index]++
    })
  }
  return counts
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value))
}

function advance(gesture, { params }, { gestureSpeed }) {
  if (gesture.path === "circle") {
    const { centreX, centreZ, radius } = gesture
    const from = point(centreX, centreZ, radius, gesture.angle)
    gesture.angle += (gesture.turn * gestureSpeed) / radius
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

const AROUND = 32

/**
 * Which way the steady current flows round a circle: 1 for growing angles, -1 for
 * the other way, from the current's component along the circle at a few points.
 */
function flowAround(
  { backgroundU, backgroundV },
  grid,
  centreX,
  centreZ,
  radius,
) {
  let along = 0
  for (let step = 0; step < AROUND; step++) {
    const angle = (step / AROUND) * Math.PI * 2
    const [x, , z] = point(centreX, centreZ, radius, angle)
    along +=
      -Math.sin(angle) * sample(backgroundU, grid, x, z) +
      Math.cos(angle) * sample(backgroundV, grid, x, z)
  }
  return along < 0 ? -1 : 1
}

function point(centreX, centreZ, radius, angle) {
  return [
    centreX + Math.cos(angle) * radius,
    0,
    centreZ + Math.sin(angle) * radius,
  ]
}
