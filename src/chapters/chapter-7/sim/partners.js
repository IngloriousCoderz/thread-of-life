import {
  addTo,
  createPool,
  removeFrom,
} from "@inglorious/utils/data-structures/pool.js"

import { addBrick } from "./food.js"
import { oxygenAt } from "./oxygen.js"

/**
 * Partners (chapter 9): little bacteria that breathe oxygen, swim slowly about and
 * leak hydrogen, food for the cells. One that touches a cell with none inside may, by
 * chance (`engulfing` a tick), end up in it: a lodger. Another partner divides in its
 * place, so there are always as many.
 *
 * A cell's lodgers (`cells.lodgers`) breathe the oxygen that would burn it, and make
 * food of it (`breathOf`). They copy themselves inside, up to `lodgersMost`, and when
 * the cell divides each goes to one daughter by the toss of a coin (`shareLodgers`):
 * a daughter left with none is back where the line began. A tank without partners has
 * none of this (`soup.partners` null).
 */

const TURN = 0.25 // radians a tick at most: they wander
const BESIDE = 45 // how far from the player's cell the first one starts

/** The partners, one beside `x, z` and the others anywhere; null without any. */
export function createPartners({ params }, { x, z }, rng) {
  if (!params.partners) return null
  const partners = createPool(params.partners, {
    x: Float64Array,
    z: Float64Array,
    heading: Float64Array,
  })
  for (let partner = 0; partner < params.partners; partner++) {
    const index = addTo(partners)
    partners.x[index] = partner ? rng.random() * params.width : x + BESIDE
    partners.z[index] = partner ? rng.random() * params.depth : z
    partners.heading[index] = rng.random() * Math.PI * 2
  }
  return partners
}

/** One tick: they swim and leak, some end up inside a cell, and lodgers copy themselves. */
export function stepPartners(soup, rng) {
  const { cells, params, partners } = soup
  if (!partners) return
  for (let index = partners.count - 1; index >= 0; index--) {
    swim(partners, index, params, rng)
    if (rng.random() < params.partnerLeak) {
      addBrick(soup, partners.x[index], partners.z[index], rng, true)
    }
    const host = hostOf(soup, index)
    if (host < 0 || rng.random() >= params.engulfing) continue
    cells.lodgers[host] = 1
    cells.lodgedAt[host] = soup.tick
    replace(partners, index, rng)
  }
  for (let index = 0; index < cells.count; index++) {
    const lodgers = cells.lodgers[index]
    if (!lodgers || lodgers >= params.lodgersMost) continue
    if (rng.random() < params.lodgerCopying * lodgers) cells.lodgers[index]++
  }
}

/** The food a cell's lodgers make this tick of the oxygen where it is. */
export function breathOf(soup, index) {
  const { cells, params } = soup
  const lodgers = cells.lodgers[index]
  if (!lodgers) return 0
  return (
    params.breath * lodgers * oxygenAt(soup, cells.x[index], cells.z[index])
  )
}

/** At a division each lodger goes to the cell or to its `twin`, by the toss of a coin. */
export function shareLodgers({ cells }, index, twin, rng) {
  const lodgers = cells.lodgers[index]
  for (let lodger = 0; lodger < lodgers; lodger++) {
    if (rng.random() < 0.5) continue
    cells.lodgers[index]--
    cells.lodgers[twin]++
  }
}

/** The cells with a lodger inside. */
export function hostsOf({ cells }) {
  let hosts = 0
  for (let index = 0; index < cells.count; index++) {
    if (cells.lodgers[index]) hosts++
  }
  return hosts
}

/** A cell with no lodger that this partner touches, or -1. */
function hostOf({ cells, params, partners }, partner) {
  const reach = params.cellRadius + params.partnerRadius
  for (let index = 0; index < cells.count; index++) {
    if (cells.lodgers[index]) continue
    const dx = cells.x[index] - partners.x[partner]
    const dz = cells.z[index] - partners.z[partner]
    if (dx * dx + dz * dz < reach * reach) return index
  }
  return -1
}

/** Slowly on, wandering, off the walls as a ball off a cushion. */
function swim(partners, index, { partnerSwim, width, depth }, rng) {
  partners.heading[index] += (rng.random() - 0.5) * 2 * TURN
  const heading = partners.heading[index]
  const x = partners.x[index] + Math.cos(heading) * partnerSwim
  const z = partners.z[index] + Math.sin(heading) * partnerSwim
  if (x < 0 || x > width) partners.heading[index] = Math.PI - heading
  else partners.x[index] = x
  if (z < 0 || z > depth) partners.heading[index] = -partners.heading[index]
  else partners.z[index] = z
}

/** One partner is gone, inside a cell: another divides. */
function replace(partners, index, rng) {
  removeFrom(partners, index)
  const born = addTo(partners)
  if (born === 0) return
  const mother = rng.random(born - 1)
  partners.x[born] = partners.x[mother]
  partners.z[born] = partners.z[mother]
  partners.heading[born] = rng.random() * Math.PI * 2
}
