import {
  createTraitHistory as createHistory,
  drawObservatory as drawPanel,
  recordTraits as record,
} from "../../../view/observatory.js"
import { theme } from "../../../view/theme.js"
import { GENOME_LENGTH, REGIONS, trait } from "../sim/genome.js"
import { isReplicator, PLAYER_CLAN } from "../sim/replicators.js"

/**
 * Chapter 2's line in the observatory (`view/observatory.js`): copying speed,
 * accuracy and stability of the player's replicators, each in the colour of its
 * trait's symbol, as the strands' segments are. Affinity for lipids shows only in a
 * tank with lipids, where it matters. Parasites are left out: they do not count as
 * the line's replicators. It reads the soup and never changes it.
 */

const ALL_TRAITS = ["speed", "fidelity", "stability", "affinity"]
const WITHOUT_LIPIDS = ["speed", "fidelity", "stability"]

export function createTraitHistory() {
  return createHistory(ALL_TRAITS)
}

/** The traits worth showing in this soup: affinity for lipids only where there are lipids. */
export function shownTraits({ environment }) {
  return environment.lipidZones.length ? ALL_TRAITS : WITHOUT_LIPIDS
}

/** Every second of soup time, each trait over the line's replicators (`recordTraits` in `view/observatory.js`). */
export function recordTraits(history, { agents, tick }) {
  record(history, tick, (add) => {
    for (let agent = 0; agent < agents.count; agent++) {
      if (agents.clan[agent] !== PLAYER_CLAN) continue
      if (!isReplicator(agents, agent)) continue
      for (const name of ALL_TRAITS) {
        add(name, trait(agents.genomes, agent * GENOME_LENGTH, REGIONS[name]))
      }
    }
  })
}

export function drawObservatory(ctx, soup, history) {
  drawPanel(ctx, history, {
    title: "chapter-2.observatory.title",
    strips: shownTraits(soup).map((name) => ({
      name,
      label: `chapter-2.observatory.${name}.name`,
      high: `chapter-2.observatory.${name}.high`,
      low: `chapter-2.observatory.${name}.low`,
      color: theme.drop.bricks[REGIONS[name].symbol],
    })),
  })
}
