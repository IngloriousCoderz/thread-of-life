import { PLAYING } from "./sim/cells.js"
import { createSoup, stepSoup, throughCamera } from "./sim/soup.js"
import { TANKS } from "./sim/tanks.js"
import { flagellumOf } from "./view/flagellum.js"
import { pullBackOf } from "./view/pull-back.js"
import { renderSoup } from "./view/soup-view.js"

/**
 * Chapter 7, "Run and tumble": the line's cells have grown a flagellum, and the hand
 * moves from the water to one cell. It goes where the player points, by running
 * straight and, once off course, tumbling back towards the pointer. Food is patchy and viruses float in the water:
 * each life's goal is to divide `divisionGoal` times (3) before the cell dies, of
 * hunger or of a virus. When it does, the player picks the cell to carry on with.
 * See docs/cell-phase-technical-design.md, Chapter 7.
 *
 * Its `opening` shows the hand leaving the water for the player's cell, which grows
 * its flagellum (`view/flagellum.js`), its `spotlight` the camera pulling back from it to the
 * family this life made, lit in gold one by one (`view/pull-back.js`). Its soup is its own (`sim/`); the player steers it with `handOf`, the
 * pointer and presses, rather than with strokes. Nothing is lost while any cell
 * lives. The player may let their cell go (C or the button) to choose another,
 * giving up the life's divisions. Its observatory shows the line's flagellum, its legend what the close-up
 * shows.
 */
export const chapter7 = {
  key: "chapter-7",
  tank: "base",
  opening: flagellumOf,
  spotlight: pullBackOf,
  heights: { intro: 478, complete: 260 },
  isComplete: (soup) => soup.goalReached,
  progress: ({ life, params }) => ({
    count: life.divisions,
    goal: params.divisionGoal,
  }),
  isLost: (soup) => soup.cells.count === 0,
  soup: {
    key: "chapter-7",
    createSoup,
    stepSoup,
    tanks: TANKS,
    render: renderSoup,
    handOf,
    observatory: true,
    legend: true,
    release: (soup) => soup.state === PLAYING,
  },
}

/** What the player's hand does to the cell this tick: points, presses, in the tank's units, and lets it go. */
function handOf(soup, { pointer, presses, release }) {
  if (!pointer && !presses.length && !release) return null
  const at = pointer && throughCamera(soup, pointer)
  return {
    ...(at && { target: { x: Math.round(at.x), z: Math.round(at.z) } }),
    presses: presses.map(({ x, z }) => throughCamera(soup, [x, 0, z])),
    ...(release && { release }),
  }
}
