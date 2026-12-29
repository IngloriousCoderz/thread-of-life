import { throughCamera } from "../chapter-7/sim/soup.js"
import { CHOOSING, familySize } from "./sim/eaters.js"
import { createSoup, isGone, stepSoup } from "./sim/soup.js"
import { TANKS } from "./sim/tanks.js"
import { finaleOf } from "./view/finale.js"
import { nucleusOf } from "./view/nucleus.js"
import { renderSoup } from "./view/soup-view.js"

/**
 * Chapter 10, "All you can eat", the last of part 1: chapter 9's cell has grown big,
 * with a nucleus, and goes where the player points. It swallows bacteria whole, and
 * others of its kind smaller than itself, and is swallowed by bigger ones; full, it
 * divides into two halves, small again. Won with `divisionGoal` divisions of the
 * player's cells, one life after another; lost once their family is gone.
 *
 * Its soup is its own (`sim/`): steering, size and swallowing share little with
 * chapter 7's. Its `opening` shows the nucleus closing and the first meal
 * (`view/nucleus.js`), its `spotlight` the end of part 1 (`view/finale.js`).
 */
export const chapter10 = {
  key: "chapter-10",
  tank: "base",
  opening: nucleusOf,
  spotlight: finaleOf,
  endsOnPage: true, // the tree stays under the closing card: no counter over it
  heights: { intro: 500, complete: 400 },
  isComplete: ({ divisions, params }) => divisions >= params.divisionGoal,
  progress: (soup) => ({
    count: Math.min(soup.divisions, soup.params.divisionGoal),
    goal: soup.params.divisionGoal,
    family: familySize(soup),
  }),
  isLost: isGone,
  soup: {
    key: "chapter-10",
    createSoup,
    stepSoup,
    tanks: TANKS,
    render: renderSoup,
    handOf,
    legend: true,
  },
}

/** Where the player points, in the tank's units, and what they press while choosing. */
function handOf(soup, { pointer, presses }) {
  if (soup.state === CHOOSING) {
    if (!presses.length) return null
    return {
      target: null,
      presses: presses.map(({ x, z }) => throughCamera(soup, [x, 0, z])),
    }
  }
  if (!pointer) return null
  const { x, z } = throughCamera(soup, pointer)
  return { target: { x: Math.round(x), z: Math.round(z) } }
}
