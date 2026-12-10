import { shotAt } from "../../../view/spotlight.js"
import { inColony } from "../sim/metrics.js"
import { DIVIDING } from "./cells-view.js"

/**
 * Chapter 6's spotlight, once the colony at the seep is 20 strong: the division that
 * made it, a cell dividing far from every source. The camera closes in on the two
 * daughters as one cell, and they pinch apart as the game draws a division
 * (`shownAt`), slowed down; then it pulls back. The usual phases
 * (`view/spotlight.js`). Over the paused soup; it never changes the soup.
 */

const ZOOM = 7 // page units per unit of the tank, close up, whatever its scale

/**
 * The colony's newest cell and its twin, the nearest cell born on the same tick of
 * the same generation; null without both.
 */
export function colonyDivisionOf(soup) {
  const { cells } = soup
  let newest = -1
  for (let index = 0; index < cells.count; index++) {
    if (!inColony(soup, index) || !cells.generation[index]) continue
    if (newest < 0 || cells.born[index] > cells.born[newest]) newest = index
  }
  if (newest < 0) return null
  let twin = -1
  let nearest = Infinity
  for (let index = 0; index < cells.count; index++) {
    if (index === newest || cells.born[index] !== cells.born[newest]) continue
    if (cells.generation[index] !== cells.generation[newest]) continue
    const away = Math.hypot(
      cells.x[index] - cells.x[newest],
      cells.z[index] - cells.z[newest],
    )
    if (away < nearest) [nearest, twin] = [away, index]
  }
  if (twin < 0) return null
  return { kind: "division", cells: [cells.id[newest], cells.id[twin]] }
}

/**
 * The camera, and the soup with the two daughters `act` of the way through their
 * division, as the game draws one; null if either is gone.
 */
export function colonyDivisionShot(soup, spotlight, scale) {
  const { cells } = soup
  const halves = spotlight.cells.map((id) => cells.id.indexOf(id))
  if (halves.some((half) => half < 0 || half >= cells.count)) return null
  const { closeness, act } = shotAt(spotlight)
  const born = Float64Array.from(cells.born) // fractions of a tick, for a smooth pinch
  for (const half of halves) born[half] = soup.tick - act * DIVIDING
  const [a, b] = halves
  return {
    focus: [(cells.x[a] + cells.x[b]) / 2, 0, (cells.z[a] + cells.z[b]) / 2],
    zoom: ZOOM / scale,
    closeness,
    shown: { ...soup, cells: { ...cells, born } },
  }
}
