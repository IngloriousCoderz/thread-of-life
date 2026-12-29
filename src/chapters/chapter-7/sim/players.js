import { CHOOSING, playerIndex } from "./cells.js"
import { oxygenAt } from "./oxygen.js"

/**
 * Simulated players for chapter 7, to check that steering a cell does not breed
 * the line (cell phase technical design, criterion 4). They read the soup, as a
 * person reads the screen, and need no random generator of their own. The page is
 * seen by "forager", "survivor" and "companion" only:
 *
 * - "none": never points, never chooses; once its cell dies the soup stays
 *   "choosing", and the line lives on its own.
 * - "taster": a bacterium's own rule, played by hand: sends its cell ahead while it
 *   eats or while food around rises, and nowhere while it falls; when its cell dies, it
 *   chooses the cell with the fullest store, leaving out infected ones.
 * - "runner": always ahead, stopping only to turn when food falls; chooses
 *   as "taster" does. A careless player, swimming far and paying for it.
 * - "forager": sees the page as a person does: goes for about the most food in sight, clear of viruses; chooses among its own family first.
 * - "survivor": chapter 8's: as "forager", but it also heads out of the oxygen's haze,
 *   and prefers a cell with tolerance.
 * - "companion": chapter 9's: with no lodger, it keeps to the nearest partner; with
 *   one, it eats as "forager" does. It chooses a cell with lodgers first.
 */
export const PLAYERS = [
  "none",
  "taster",
  "runner",
  "forager",
  "survivor",
  "companion",
]

const SEES = ["forager", "survivor", "companion"]
const WAYS = 12 // directions a person weighs up at a glance
const SIGHT = 130 // how far the page shows, in the tank's units
const NEAR = 20 // food this near counts twice as much as at twice the distance or so
const VIRUS = { sight: 45, cost: 6 }
const LOOK = 80 // how far ahead "survivor" compares the haze
const HAZE_COST = 60
const BY = 30 // this near a partner, its food is at hand
const GOOD_ENOUGH = 0.6 // of the best way's worth: enough to go on ahead rather than turn
const CHOOSE_AFTER = 30 // ticks into choosing, as a person reads the words first

export function createPlayer(kind) {
  if (!PLAYERS.includes(kind)) throw new Error(`Unknown player "${kind}"`)
  return { kind, steered: 0 }
}

/** What the player does before the soup's next tick: the input for `stepSoup`. */
export function playerInput(player, soup) {
  if (player.kind === "none") return { strokes: [], hand: null }
  if (soup.state === CHOOSING)
    return { strokes: [], hand: choose(soup, player.kind) }

  const index = playerIndex(soup)
  if (index < 0) return { strokes: [], hand: null }
  const { cells, params, tick } = soup
  const eating = tick - cells.lastBite[index] < params.inFood
  const better = cells.better[index]
  const target =
    player.kind === "companion" && !cells.lodgers[index]
      ? partnerWay(soup, index)
      : SEES.includes(player.kind)
        ? bestWay(soup, index, player.kind === "survivor")
        : (player.kind === "runner" ? better >= -0.05 : eating || better > 0.05)
          ? ahead(soup, index, 0)
          : null
  if (target) player.steered += 1
  return { strokes: [], hand: { target, presses: [] } }
}

/** Towards the nearest partner, or, near it already, to the food it leaks. */
function partnerWay(soup, index) {
  const { cells, partners } = soup
  let nearest = Infinity
  let target = null
  for (let partner = 0; partner < partners.count; partner++) {
    const dx = partners.x[partner] - cells.x[index]
    const dz = partners.z[partner] - cells.z[index]
    const distance = Math.hypot(dx, dz)
    if (distance >= nearest) continue
    nearest = distance
    target = { x: partners.x[partner], z: partners.z[partner] }
  }
  return nearest > BY ? target : bestWay(soup, index, false)
}

/** The best way there is, by the food, viruses and haze in sight; null if none is any good. */
function bestWay(soup, index, minds) {
  const { cells, food, params, phages } = soup
  const x = cells.x[index]
  const z = cells.z[index]
  const worth = new Float64Array(WAYS)
  const wayOf = (dx, dz) => {
    const turns = (Math.atan2(dz, dx) - cells.heading[index]) / (Math.PI * 2)
    return Math.round((turns - Math.floor(turns)) * WAYS) % WAYS // 0 is ahead
  }
  for (let mote = 0; mote < food.count; mote++) {
    const dx = food.x[mote] - x
    const dz = food.z[mote] - z
    const distance = Math.hypot(dx, dz)
    if (distance < SIGHT) worth[wayOf(dx, dz)] += NEAR / (NEAR + distance)
  }
  for (let phage = 0; phage < phages.count; phage++) {
    const dx = phages.x[phage] - x
    const dz = phages.z[phage] - z
    if (Math.hypot(dx, dz) < VIRUS.sight) worth[wayOf(dx, dz)] -= VIRUS.cost
  }
  for (let way = 0; minds && way < WAYS; way++) {
    const angle = cells.heading[index] + (way / WAYS) * Math.PI * 2
    const aheadX = clamp(x + Math.cos(angle) * LOOK, 0, params.width - 1)
    const aheadZ = clamp(z + Math.sin(angle) * LOOK, 0, params.depth - 1)
    worth[way] +=
      HAZE_COST * (oxygenAt(soup, x, z) - oxygenAt(soup, aheadX, aheadZ))
  }
  const best = Math.max(...worth)
  if (best <= 0) return null
  const way = worth[0] >= best * GOOD_ENOUGH ? 0 : worth.indexOf(best)
  return ahead(soup, index, (way / WAYS) * Math.PI * 2)
}

/** A point some way off, `turn` radians from where the cell heads. */
function ahead({ cells }, index, turn) {
  const angle = cells.heading[index] + turn
  return {
    x: cells.x[index] + Math.cos(angle) * LOOK,
    z: cells.z[index] + Math.sin(angle) * LOOK,
  }
}

function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value
}

/** Presses the cell with the fullest store, once the words have been read; those who see choose their family first, "survivor" one with tolerance. */
function choose(soup, kind) {
  if (soup.stateTicks < CHOOSE_AFTER) return null
  const { cells, life } = soup
  const worth = (index) =>
    cells.store[index] +
    (SEES.includes(kind) && cells.kin[index] === life.id ? 3 : 0) +
    (kind === "survivor" ? (2 * cells.tolerance[index]) / 6 : 0) +
    (kind === "companion" ? cells.lodgers[index] : 0)
  let best = -1
  for (let index = 0; index < cells.count; index++) {
    // an infected cell fills up, as it no longer divides: a person sees it tremble
    if (cells.infected[index]) continue
    if (best < 0 || worth(index) > worth(best)) best = index
  }
  if (best < 0) return null
  return {
    presses: [{ x: cells.x[best], z: cells.z[best] }],
  }
}
