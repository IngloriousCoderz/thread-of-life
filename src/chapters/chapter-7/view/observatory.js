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
 * never changes it. Where there is oxygen (chapter 8), their tolerance of it too, in
 * the colour of its own symbol (C); and where there are partners (chapter 9), the
 * lodgers inside them rather than the flagellum.
 */

const TRAITS = ["flagellum", "tolerance", "lodgers"]
const MOST = 6 // of either
const B = 1 // the symbols the flagellum and the tolerance are made of
const C = 2

export function createTraitHistory() {
  return createHistory(TRAITS)
}

/** Every second of soup time, the flagellum over the cells alive (`recordTraits` in `view/observatory.js`). */
export function recordTraits(history, { cells, params, tick }) {
  record(history, tick, (add) => {
    for (let index = 0; index < cells.count; index++) {
      if (cells.dead[index]) continue
      add("flagellum", cells.flagellum[index] / MOST)
      add("tolerance", cells.tolerance[index] / MOST)
      add("lodgers", cells.lodgers[index] / params.lodgersMost)
    }
  })
}

/** The strips: the tolerance only where there is oxygen. */
export function drawObservatory(ctx, history, { oxygen, partners }) {
  const strip = (chapter, name, color) => ({
    name,
    label: `${chapter}.observatory.${name}.name`,
    high: `${chapter}.observatory.${name}.high`,
    low: `${chapter}.observatory.${name}.low`,
    color,
  })
  const { bricks, partner } = theme.drop
  drawPanel(ctx, history, {
    title: `${oxygen ? "chapter-8" : "chapter-7"}.observatory.title`,
    strips: [
      ...(partners ? [strip("chapter-9", "lodgers", partner)] : []),
      ...(oxygen ? [strip("chapter-8", "tolerance", bricks[C])] : []),
      ...(partners ? [] : [strip("chapter-7", "flagellum", bricks[B])]),
    ],
  })
}
