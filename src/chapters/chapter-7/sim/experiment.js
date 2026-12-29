import { familySize } from "./cells.js"
import { hostsOf } from "./partners.js"
import { createPlayer, playerInput } from "./players.js"
import { createSoup, stepSoup } from "./soup.js"

/**
 * One automatic game of chapter 7: a soup and a simulated player, sampled every
 * `every` ticks. Same arguments, same result.
 *
 * @returns {{ seed, player, ticks, goalAt, lives, livesDivided, steered, samples }}
 */
export function runExperiment({
  seed = 0,
  player = "none",
  parameters = {},
  ticks = 18000,
  every = 600,
}) {
  const soup = createSoup({ seed, parameters })
  const simulated = createPlayer(player)
  const samples = [sample(soup)]
  let goalAt = null

  while (soup.tick < ticks && soup.cells.count > 0) {
    stepSoup(soup, playerInput(simulated, soup))
    if (goalAt === null && soup.goalReached) goalAt = soup.tick
    if (soup.tick % every === 0) samples.push(sample(soup))
  }

  return {
    seed,
    player,
    ticks: soup.tick,
    goalAt,
    lives: soup.lives,
    livesDivided: soup.livesDivided,
    steered: simulated.steered,
    samples,
  }
}

/** Cells, food, viruses, and the line's flagellum: mean, spread, and the neutral region's share of B. */
function sample(soup) {
  const { cells, food, phages } = soup
  let sum = 0
  let squares = 0
  let stored = 0
  let tolerance = 0
  for (let index = 0; index < cells.count; index++) {
    const flagellum = cells.flagellum[index]
    sum += flagellum
    squares += flagellum * flagellum
    stored += cells.store[index]
    tolerance += cells.tolerance[index]
  }
  const count = cells.count || 1
  const flagellum = sum / count
  return {
    tick: soup.tick,
    cells: cells.count,
    food: food.count,
    phages: phages.count,
    store: stored / count,
    tolerance: tolerance / count,
    family: familySize(soup),
    hosts: hostsOf(soup),
    flagellum,
    flagellumSpread: Math.sqrt(Math.max(0, squares / count - flagellum ** 2)),
  }
}
