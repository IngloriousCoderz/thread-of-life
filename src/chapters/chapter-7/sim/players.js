import { CHOOSING, playerIndex } from "./cells.js"

/**
 * Simulated players for chapter 7, to check that steering a cell does not breed
 * the line (cell phase technical design, criterion 4). They read the soup, as a
 * person reads the screen, and need no random generator of their own:
 *
 * - "none": never holds, never chooses; once its cell dies the soup stays
 *   "choosing", and the line lives on its own.
 * - "taster": a bacterium's own rule, played by hand: holds while it eats or
 *   while food around rises, lets go while it falls; when its cell dies, it
 *   chooses the cell with the fullest store, leaving out infected ones.
 * - "runner": holds all the time, letting go only to turn when food falls; chooses
 *   as "taster" does. A careless player, swimming far and paying for it.
 */
export const PLAYERS = ["none", "taster", "runner"]

const CHOOSE_AFTER = 30 // ticks into choosing, as a person reads the words first

export function createPlayer(kind) {
  if (!PLAYERS.includes(kind)) throw new Error(`Unknown player "${kind}"`)
  return { kind, held: 0 }
}

/** What the player does before the soup's next tick: the input for `stepSoup`. */
export function playerInput(player, soup) {
  if (player.kind === "none") return { strokes: [], hand: null }
  if (soup.state === CHOOSING) return { strokes: [], hand: choose(soup) }

  const index = playerIndex(soup)
  if (index < 0) return { strokes: [], hand: null }
  const { cells, params, tick } = soup
  const eating = tick - cells.lastBite[index] < params.inFood
  const better = cells.better[index]
  const run =
    player.kind === "runner" ? better >= -0.05 : eating || better > 0.05
  if (run) player.held += 1
  return { strokes: [], hand: run ? { run: true, presses: [] } : null }
}

/** Presses the cell with the fullest store, once the words have been read. */
function choose(soup) {
  if (soup.stateTicks < CHOOSE_AFTER) return null
  const { cells } = soup
  let best = -1
  for (let index = 0; index < cells.count; index++) {
    // an infected cell fills up, as it no longer divides: a person sees it tremble
    if (cells.infected[index]) continue
    if (best < 0 || cells.store[index] > cells.store[best]) best = index
  }
  if (best < 0) return null
  return {
    run: false,
    presses: [{ x: cells.x[best], z: cells.z[best] }],
  }
}
