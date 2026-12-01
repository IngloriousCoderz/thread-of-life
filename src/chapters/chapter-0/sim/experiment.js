import { createPlayer, playerInput } from "./players.js"
import { createSoup, stepSoup } from "./soup.js"
import { MINERAL, NOT_YET, placeAt, PORE } from "./strands.js"

/**
 * One automatic game of chapter 0: a soup and a simulated player, sampled every
 * `every` ticks, until the goal is reached or `ticks` run out. Same arguments, same
 * result.
 *
 * @returns {{ seed, player, ticks, copyingAt, longest, dragged, samples }}
 */
export function runExperiment({
  seed = 0,
  player = "none",
  parameters = {},
  playerOptions = {},
  ticks = 7200,
  every = 600,
}) {
  const soup = createSoup({ seed, parameters })
  const simulated = createPlayer(player, seed, playerOptions)
  const samples = [sample(soup)]

  while (soup.tick < ticks && soup.copyingAt === NOT_YET) {
    stepSoup(soup, playerInput(simulated, soup))
    if (soup.tick % every === 0) samples.push(sample(soup))
  }

  return {
    seed,
    player,
    ticks: soup.tick,
    copyingAt: soup.copyingAt === NOT_YET ? null : soup.copyingAt,
    longest: soup.longest,
    dragged: simulated.dragged,
    samples,
  }
}

/** The longest strand, how many strands there are, and how many bricks are sheltered. */
function sample(soup) {
  const { strands } = soup
  let onMineral = 0
  let inPore = 0
  for (let strand = 0; strand < strands.count; strand++) {
    const place = placeAt(soup, strands.x[strand], strands.z[strand])
    if (place === MINERAL) onMineral += strands.length[strand]
    if (place === PORE) inPore += strands.length[strand]
  }
  return {
    tick: soup.tick,
    longest: soup.longest,
    strands: strands.count,
    onMineral,
    inPore,
  }
}
