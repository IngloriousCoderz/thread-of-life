import { createTracker, outcome, record } from "./metrics.js"
import { createPlayer, playerInput } from "./players.js"
import { countClan } from "./replicators.js"
import { createSoup, stepSoup } from "./soup.js"

/**
 * One automatic game: a soup, a simulated player and a tracker taking a sample every
 * `every` ticks. It stops early if the player's replicators die out, since nothing
 * can bring them back. Same arguments, same result.
 *
 * @returns {{ seed, player, ticks, extinctAt, firstProtocellAt, firstDivisionAt, outcome, dragged, samples, fixations, extinctLines, lineCount }}
 */
export function runExperiment({
  seed = 0,
  player = "none",
  parameters = {},
  playerOptions = {},
  ticks = 100_000,
  every = 1000,
  tracking = {},
}) {
  const soup = createSoup({ seed, parameters })
  const simulated = createPlayer(player, seed, playerOptions)
  const tracker = createTracker(tracking)
  const lineCount = countClan(soup.agents)
  record(tracker, soup)

  while (soup.tick < ticks) {
    stepSoup(soup, playerInput(simulated, soup))
    const extinct = countClan(soup.agents) === 0
    if (soup.tick % every === 0 || extinct || soup.tick === ticks) {
      record(tracker, soup)
    }
    if (extinct) break
  }

  return {
    seed,
    player,
    ticks: soup.tick,
    extinctAt: tracker.extinctAt,
    firstProtocellAt: soup.cells.firstFormedAt,
    firstDivisionAt: soup.cells.firstDividedAt,
    outcome: outcome(soup),
    dragged: simulated.dragged,
    lineCount,
    samples: tracker.samples,
    fixations: tracker.fixations,
    extinctLines: tracker.extinctLines,
  }
}
