import {
  cellsInCircle,
  createField,
} from "@inglorious/utils/data-structures/field.js"
import { measureFlow, transport } from "@inglorious/utils/physics/transport.js"

import { cellAt } from "../../../sim/space.js"
import { TOLERANCE_LENGTH } from "./genome.js"

/**
 * Oxygen (chapter 8): a field given off by mats of cyanobacteria (`params.mats`),
 * from 0, none, to 1, water full of it. In the mats it rises steadily to full over
 * `oxygenRise` ticks, and from there it spreads through the still water, never
 * lost, so the water without it shrinks towards the far corner. It burns a cell's
 * store (`oxygenBurn`), less the more tolerance its genome holds. In
 * chapter 9 it is everywhere from the start (`oxygenAtStart`), with no mats in sight.
 * A tank with neither has none (null).
 */

/** The field, and the grid cells each mat covers; null without mats or any to start with. */
export function createOxygen(grid, { mats, oxygenAtStart }) {
  if (!mats.length && !oxygenAtStart) return null
  return {
    field: createField(grid).fill(oxygenAtStart),
    mats: mats.map(({ x, z, radius }) => ({
      x,
      z,
      radius,
      indices: cellsInCircle(grid, x, z, radius).indices,
    })),
  }
}

/** One tick: the mats give it off, and it spreads. */
export function stepOxygen({ fields, grid, oxygen, params, tick }) {
  if (!oxygen?.mats.length) return // with none giving it off, it is even already
  const level = Math.min(1, (tick + 1) / params.oxygenRise)
  for (const { indices } of oxygen.mats) {
    for (const index of indices) oxygen.field[index] = level
  }
  transport(
    oxygen.field,
    measureFlow(fields.u, fields.v, grid),
    params.oxygenDiffusion,
  )
}

/** How much oxygen there is at `x, z`, from 0 to 1. */
export function oxygenAt({ grid, oxygen }, x, z) {
  return oxygen ? oxygen.field[cellAt(grid, x, z)] : 0
}

/** The store the oxygen where a cell is costs it this tick, none with full tolerance or a lodger to breathe it. */
export function oxygenBurn(soup, index) {
  if (!soup.oxygen || soup.cells.lodgers[index]) return 0
  const { cells, params } = soup
  const bare = 1 - cells.tolerance[index] / TOLERANCE_LENGTH
  return (
    params.oxygenHarm * bare * oxygenAt(soup, cells.x[index], cells.z[index])
  )
}
