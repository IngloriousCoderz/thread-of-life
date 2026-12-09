import {
  createTraitHistory as createHistory,
  drawObservatory as drawPanel,
  recordTraits as record,
} from "../../../view/observatory.js"
import { theme } from "../../../view/theme.js"

/**
 * Chapter 7's line in the observatory (`view/observatory.js`): the cells'
 * flagellum, from none at the bottom to 6 at the top, in the colour of the symbol
 * that builds it (B, chapter 2's colour for speed). Every cell in the tank is of the
 * line. A band that climbs is selection for swimming at work; one that sinks, the
 * player choosing well-fed cells that happen to swim little. It reads the soup and
 * never changes it.
 */

const TRAITS = ["flagellum"]
const LONGEST = 6
const B = 1 // the symbol the flagellum is made of

export function createTraitHistory() {
  return createHistory(TRAITS)
}

/** Every second of soup time, the flagellum over the cells alive (`recordTraits` in `view/observatory.js`). */
export function recordTraits(history, { cells, tick }) {
  record(history, tick, (add) => {
    for (let index = 0; index < cells.count; index++) {
      if (cells.dead[index]) continue
      add("flagellum", cells.flagellum[index] / LONGEST)
    }
  })
}

export function drawObservatory(ctx, history) {
  drawPanel(ctx, history, {
    title: "chapter-7.observatory.title",
    strips: TRAITS.map((name) => ({
      name,
      label: `chapter-7.observatory.${name}.name`,
      high: `chapter-7.observatory.${name}.high`,
      low: `chapter-7.observatory.${name}.low`,
      color: theme.drop.bricks[B],
    })),
  })
}
