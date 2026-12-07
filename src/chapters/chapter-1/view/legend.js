import { addTo } from "@inglorious/utils/data-structures/pool.js"

import { BRICK_TYPES } from "../../../sim/environment.js"
import {
  drawLegend as drawPanel,
  mineral,
  swatch,
} from "../../../view/legend.js"
import { createStrands, MAX_LENGTH } from "../sim/strands.js"
import { drawStrands } from "./strands-view.js"

/**
 * Chapter 1's soup in the legend (`view/legend.js`): bricks and strands drawn by the
 * code that draws the soup, on tiny posed soups of their own, and the two places
 * where bricks bond. It reads the soup and never changes it.
 */

const STRAND_SCALE = 0.7 // so the strand and its ring fit the eyepiece
const BRICK_SPREAD = 8 // between the sample's loose bricks
const NO_RING = -1
// a short strand, bent as its bricks make it, with every kind in it
const SEQUENCE = [0, 2, 1, 3, 1, 0]

const ENTRIES = [
  { key: "brick", draw: looseBricks },
  { key: "strand", draw: strand(NO_RING) },
  { key: "longest", draw: strand(0) },
  { key: "mineral", draw: mineral },
  { key: "pore", draw: swatch({ heat: 1 }, { source: true }) },
]

export function drawLegend(ctx, soup, pointer) {
  drawPanel(
    ctx,
    soup,
    ENTRIES.map((entry) => ({
      ...entry,
      key: `chapter-1.legend.${entry.key}`,
    })),
    pointer,
  )
}

/** One loose brick of each kind, side by side. */
function looseBricks(ctx, x, y, height) {
  bricksSample ??= sampleOf(
    Array.from({ length: BRICK_TYPES }, (_, type) => ({
      x: (type - (BRICK_TYPES - 1) / 2) * BRICK_SPREAD,
      bricks: [type],
    })),
  )
  ctx.translate(x, y + height / 2)
  drawStrands(ctx, bricksSample, NO_RING)
}

let bricksSample = null

/** The sample strand, ringed as the longest is when `ringed` is 0. */
function strand(ringed) {
  let sample = null
  return (ctx, x, y, height) => {
    sample ??= sampleOf([{ x: 0, bricks: SEQUENCE }])
    ctx.translate(x, y + height / 2)
    ctx.scale(STRAND_SCALE, STRAND_SCALE)
    drawStrands(ctx, sample, ringed)
  }
}

/** A tiny soup of strands, each `{ x, bricks }`, lying still on a line through 0. */
function sampleOf(laid) {
  const strands = createStrands(laid.length)
  for (const { x, bricks } of laid) {
    const strand = addTo(strands)
    strands.x[strand] = x
    strands.length[strand] = bricks.length
    strands.bricks.set(bricks, strand * MAX_LENGTH)
  }
  return { strands, tick: 0 }
}
