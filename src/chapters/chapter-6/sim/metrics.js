import { cellAt } from "../../../sim/space.js"

/**
 * What chapter 6's soup shows, measured: how far each cell is from the nearest
 * vent, whether a pump would feed it, the cells living on hydrogen, and the pump by
 * distance, for the rules, the goal, the batches and the simulated players.
 * Read-only.
 */

export const BANDS = 4 // by distance from the nearest vent
const BAND_WIDTH = 100 // the seep is 320 from the source: the last band is round it
const STEPS = 6 // a trait's region, in symbols: pumps go from 0 to 6

/**
 * The nearest vent to `x, z`, where a source is or was (`soup.vents`), and how far
 * it is (`Infinity` with none).
 */
export function nearestSource({ vents }, x, z) {
  let source = null
  let distance = Infinity
  for (const candidate of vents) {
    const away = Math.hypot(x - candidate.x, z - candidate.z)
    if (away < distance) [source, distance] = [candidate, away]
  }
  return { source, distance }
}

/** The distance band of a cell at `distance` from the nearest source's vent: 0 to `BANDS - 1`. */
export function bandOf(distance) {
  return Math.min(BANDS - 1, Math.floor(distance / BAND_WIDTH))
}

/**
 * Whether a cell's pump would make its upkeep where hydrogen is plenty: free of the
 * source. A person sees its pump, a blue stud, on its membrane.
 */
export function isFree({ cells, params }, index) {
  return cells.pump[index] * params.makeRate >= params.upkeep
}

/** Whether there is hydrogen enough where a cell is for a pump to feed it. */
export function inHydrogen({ cells, grid, hydrogen, params }, index) {
  const at = cellAt(grid, cells.x[index], cells.z[index])
  return hydrogen.field[at] >= params.upkeep
}

/**
 * Whether the cell at `index` belongs to the colony: born of a division while its
 * mother lived on her pump, and living on its own (`fed`, last tick): carried to
 * the seep does not count, nor a cell fed by the source's bricks.
 */
export function inColony({ cells, params }, index) {
  return cells.bornFed[index] === 1 && cells.fed[index] >= params.upkeep
}

/** The cells of the colony (`inColony`). */
export function colonyCells(soup) {
  let count = 0
  for (let index = 0; index < soup.cells.count; index++)
    count += inColony(soup, index)
  return count
}

/**
 * The line's pump in steps of the region (0 to 6): its mean and spread overall,
 * and by distance band the cells and their mean; plus the cells where there is
 * hydrogen enough (`inHydrogen`), those of them born of a mother living on her
 * pump (`settled`) and those of these living on their own (`colony`, as
 * `colonyCells`).
 */
export function pumpByDistance(soup) {
  const { cells } = soup
  const bands = Array.from({ length: BANDS }, () => ({ cells: 0, pump: 0 }))
  let sum = 0
  let squares = 0
  let gas = 0
  let settled = 0
  let colony = 0
  for (let index = 0; index < cells.count; index++) {
    const pump = cells.pump[index] * STEPS
    sum += pump
    squares += pump * pump
    if (inHydrogen(soup, index)) {
      gas++
      settled += cells.bornFed[index]
      colony += inColony(soup, index)
    }
    const { distance } = nearestSource(soup, cells.x[index], cells.z[index])
    const band = bands[bandOf(distance)]
    band.cells += 1
    band.pump += pump
  }
  const count = cells.count || 1
  const pump = sum / count
  for (const band of bands)
    band.pump = band.cells ? band.pump / band.cells : null
  return {
    pump,
    pumpSpread: Math.sqrt(Math.max(0, squares / count - pump * pump)),
    bands,
    hydrogen: gas,
    settled,
    colony,
  }
}
