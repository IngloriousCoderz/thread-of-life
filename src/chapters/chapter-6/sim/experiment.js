import { pumpByDistance } from "./metrics.js"
import { createPlayer, playerInput } from "./players.js"
import { createSoup, stepSoup } from "./soup.js"

/**
 * One automatic game of chapter 6: a soup and a simulated player, sampled every
 * `every` ticks. Same arguments, same result. `goalAt` is the first tick with
 * `goal` cells in the colony at once (`colonyCells`), `extinctAt`
 * the tick the last cell died.
 *
 * @returns {{ seed, player, ticks, goalAt, extinctAt, dragged, samples }}
 */
export function runExperiment({
  seed = 0,
  player = "none",
  parameters = {},
  ticks = 36000,
  every = 1000,
  goal = 20,
}) {
  const soup = createSoup({ seed, parameters })
  const simulated = createPlayer(player, seed)
  const samples = [sample(soup)]
  let goalAt = null
  let extinctAt = null

  while (soup.tick < ticks) {
    stepSoup(soup, playerInput(simulated, soup))
    if (soup.tick % every === 0 || goalAt === null) {
      const now = sample(soup)
      if (goalAt === null && now.colony >= goal) goalAt = soup.tick
      if (soup.tick % every === 0) samples.push(now)
    }
    if (!soup.cells.count) {
      extinctAt = soup.tick
      samples.push(sample(soup))
      break
    }
  }

  return {
    seed,
    player,
    ticks: soup.tick,
    goalAt,
    extinctAt,
    dragged: simulated.dragged,
    samples,
  }
}

function sample(soup) {
  const { cells, environment } = soup
  return {
    tick: soup.tick,
    cells: cells.count,
    sources: environment.sources.filter((source) => source.strength > 0).length,
    ...cells.tally,
    ...pumpByDistance(soup),
  }
}
