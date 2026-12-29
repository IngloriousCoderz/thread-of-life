import { chapter7 } from "../chapter-7/chapter.ijs"
import { familySize } from "../chapter-7/sim/cells.js"
import { matsOf } from "../chapter-7/view/oxygen.js"

/**
 * Chapter 8, "A breath of fresh air": the `oxygen` tank of chapter 7's soup, where
 * mats of cyanobacteria in a corner fill the water with oxygen, which burns the
 * cells' food, less in those whose genome holds some tolerance. The player steers a
 * cell as in chapter 7; what counts is its family, which one of its descendants
 * carries on when it dies. Won with `familyGoal` of them alive when the
 * time is up (`oxygenTicks`), lost with fewer (its own card, `lostCard`), or with no
 * cell left at all.
 *
 * It plays chapter 7's soup, which has the oxygen (`sim/oxygen.js`): only the tank, the
 * goal, the texts and its opening, on where the mats come from, differ. Its spotlight is chapter 7's,
 * the family lit one by one, now in the water the oxygen has filled.
 */
export const chapter8 = {
  key: "chapter-8",
  tank: "oxygen",
  opening: matsOf,
  spotlight: chapter7.spotlight,
  heights: { intro: 540, complete: 330 },
  isComplete: (soup) => isTimeUp(soup) && hasFamily(soup),
  progress: (soup) => ({
    count: familySize(soup),
    goal: soup.params.familyGoal,
    time: timeLeft(soup),
  }),
  isLost: chapter7.isLost,
  isTimeUp: (soup) => isTimeUp(soup) && !hasFamily(soup),
  lostCard: "chapter-8.gameOver",
  soup: chapter7.soup,
}

function isTimeUp({ params, tick }) {
  return tick >= params.oxygenTicks
}

function hasFamily(soup) {
  return familySize(soup) >= soup.params.familyGoal
}

/** The time left at 1×, as `m:ss`. */
function timeLeft({ params, tick }) {
  const seconds = Math.ceil(
    Math.max(0, params.oxygenTicks - tick) / params.ticksPerSecond,
  )
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}
