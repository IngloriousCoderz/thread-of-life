import { canSwallow, CHOOSING, playerIndex, radiusOf } from "./eaters.js"

/**
 * Simulated players for chapter 10:
 *
 * - "none": points nowhere, chooses nobody.
 * - "glutton": always at the nearest bacterium, blind to who is hunting it.
 * - "careful": as "glutton", but away from anyone who could swallow it, to meals no
 *   hunter is near, strangers small enough among them. Both go on with the biggest of the family.
 */
export const PLAYERS = ["none", "glutton", "careful"]

const CHOOSE_AFTER = 30 // ticks, as a person reads first
const THINKS_EVERY = 8 // ticks: a person does not change their mind every instant
const WARY = 45 // how near a hunter's skin is too near
const RISKY = 60 // a meal this near a hunter's skin is worth going round for
const RISK = 200 // as much as this
const AHEAD = 100 // how far off it points when fleeing

export function createPlayer(kind) {
  if (!PLAYERS.includes(kind)) throw new Error(`Unknown player "${kind}"`)
  return { kind, target: null }
}

/** What the player does before the soup's next tick: the input for `stepSoup`. */
export function playerInput(player, soup) {
  if (player.kind === "none") return { strokes: [], hand: null }
  if (soup.state === CHOOSING) return { strokes: [], hand: choose(soup) }
  const index = playerIndex(soup)
  if (index < 0) return { strokes: [], hand: null }
  if (soup.tick % THINKS_EVERY === 0) player.target = aim(soup, index, player)
  return { strokes: [], hand: { target: player.target, presses: [] } }
}

function aim(soup, index, { kind }) {
  const { eaters, params, prey } = soup
  const x = eaters.x[index]
  const z = eaters.z[index]
  const hunters = []
  const meals = []
  for (let one = 0; one < prey.count; one++) {
    meals.push({ x: prey.x[one], z: prey.z[one] })
  }
  for (let other = 0; kind === "careful" && other < eaters.count; other++) {
    if (other === index) continue
    const [toX, toZ] = [eaters.x[other], eaters.z[other]]
    if (canSwallow(soup, index, other)) meals.push({ x: toX, z: toZ })
    if (!canSwallow(soup, other, index)) continue
    hunters.push({ x: toX, z: toZ, radius: radiusOf(soup, other) })
  }
  const skin = (hunter, point) =>
    Math.hypot(hunter.x - point.x, hunter.z - point.z) - hunter.radius
  // one too near: away from it, and from the walls
  const close = hunters.filter((hunter) => skin(hunter, { x, z }) < WARY)
  if (close.length) {
    let dx = (params.width / 2 - x) / params.width
    let dz = (params.depth / 2 - z) / params.depth
    for (const hunter of close) {
      const away = Math.hypot(x - hunter.x, z - hunter.z)
      dx += (x - hunter.x) / away
      dz += (z - hunter.z) / away
    }
    return { x: x + dx * AHEAD, z: z + dz * AHEAD }
  }
  let best = Infinity
  let target = null
  for (const meal of meals) {
    const risky = hunters.some((hunter) => skin(hunter, meal) < RISKY)
    const cost = Math.hypot(meal.x - x, meal.z - z) + (risky ? RISK : 0)
    if (cost >= best) continue
    best = cost
    target = meal
  }
  return target
}

/** Presses the biggest of the family, once the words have been read. */
function choose(soup) {
  if (soup.stateTicks < CHOOSE_AFTER) return null
  const { eaters } = soup
  let best = -1
  for (let index = 0; index < eaters.count; index++) {
    if (!eaters.family[index]) continue
    if (best < 0 || eaters.mass[index] > eaters.mass[best]) best = index
  }
  if (best < 0) return null
  return { target: null, presses: [{ x: eaters.x[best], z: eaters.z[best] }] }
}
