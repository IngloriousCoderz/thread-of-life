import {
  createTraitHistory as createHistory,
  drawObservatory as drawPanel,
  recordTraits as record,
} from "../../../view/observatory.js"
import { theme } from "../../../view/theme.js"
import { inHydrogen } from "../sim/metrics.js"

/**
 * Chapter 6's line in the observatory (`view/observatory.js`): the cells' pump,
 * from none at the bottom to 6 at the top, in two strips, the cells where there is
 * hydrogen enough to live on (`inHydrogen`) and the others, round the source. The
 * gap between the two is the gradient: by the source a pump does not pay, at the
 * seep only cells with one live. In the colour of the symbol that builds it (A). It reads the
 * soup and never changes it.
 */

const TRAITS = ["seep", "source"]
const A = 0 // the symbol the pump is made of

export function createTraitHistory() {
  return createHistory(TRAITS)
}

/** Every second of soup time, the pump of the cells in the hydrogen and elsewhere. */
export function recordTraits(history, soup) {
  const { cells, tick } = soup
  record(history, tick, (add) => {
    for (let index = 0; index < cells.count; index++) {
      add(inHydrogen(soup, index) ? "seep" : "source", cells.pump[index])
    }
  })
}

export function drawObservatory(ctx, history) {
  drawPanel(ctx, history, {
    title: "chapter-6.observatory.title",
    strips: TRAITS.map((name) => ({
      name,
      label: `chapter-6.observatory.${name}`,
      high: "chapter-6.observatory.high",
      low: "chapter-6.observatory.low",
      color: theme.drop.bricks[A],
    })),
  })
}
