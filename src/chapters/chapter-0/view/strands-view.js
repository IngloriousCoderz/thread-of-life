import { circle, drawBatched } from "@inglorious/renderer-2d/crowds/batch.js"

import { BRICK_COLORS } from "../../../view/world-view.js"
import { layOut, reachOf } from "../sim/shape.js"
import { MAX_LENGTH } from "../sim/strands.js"

/**
 * How chapter 0's bricks and strands look: every brick a dot in its colour, a strand
 * a supple chain of them. It reads the soup and never changes it.
 */

const BRICK_RADIUS = 3
const WAVE = 0.12 // how far the wave turns each bond, at most, in radians
const WAVE_SPEED = 0.04 // radians per tick: it runs as the soup turns, and stops when paused
const WAVE_LENGTH = 0.6 // radians of wave from one bond to the next
const BONDS = { stroke: "rgba(230, 240, 255, 0.6)", lineWidth: 2 }
const LONGEST = { stroke: "rgba(255, 226, 140, 0.9)", lineWidth: 1 }
const BRICKS = BRICK_COLORS.map((fill) => ({ fill }))
let points = new Float64Array(0) // every strand's bricks, laid out, reused between frames

/**
 * Each strand as a supple chain of its bricks, coiled as its sequence makes it (see
 * `sim/shape.js`), turning as it tumbles, with a small wave running down it so it
 * looks alive. Bonds are a pale line under the bricks. The `ringed` strand, the
 * longest unless told otherwise (-1 for none), is ringed close round its bricks.
 *
 * Drawn in batches with renderer-2d's `drawBatched`: every bond in one path, then the
 * ring, then the bricks in one path per colour. So the bonds of every strand are under
 * the bricks of every strand, which only shows where two strands cross.
 */
export function drawStrands(
  ctx,
  { strands, tick },
  ringed = longestOf(strands),
) {
  const { count, length, bricks, x, z } = strands
  if (points.length < count * MAX_LENGTH * 2) {
    points = new Float64Array(count * MAX_LENGTH * 2 * 2)
  }
  const bend = (bond) => WAVE * Math.sin(tick * WAVE_SPEED + bond * WAVE_LENGTH)
  for (let strand = 0; strand < count; strand++) {
    const laid = points.subarray(strand * MAX_LENGTH * 2)
    layOut(
      bricks,
      strand * MAX_LENGTH,
      length[strand],
      strands.angle[strand],
      laid,
      bend,
    )
  }
  // where a brick is drawn, by its slot in `bricks`
  const xAt = (slot) => x[Math.floor(slot / MAX_LENGTH)] + points[slot * 2]
  const yAt = (slot) =>
    -(z[Math.floor(slot / MAX_LENGTH)] + points[slot * 2 + 1])

  drawBatched(
    ctx,
    count,
    (strand) => (length[strand] > 1 ? BONDS : null),
    (ctx, strand) => {
      const first = strand * MAX_LENGTH
      ctx.moveTo(xAt(first), yAt(first))
      for (let slot = first + 1; slot < first + length[strand]; slot++) {
        ctx.lineTo(xAt(slot), yAt(slot))
      }
    },
  )

  if (ringed >= 0 && ringed < count && length[ringed] > 1) {
    const laid = points.subarray(ringed * MAX_LENGTH * 2)
    drawBatched(
      ctx,
      1,
      () => LONGEST,
      (ctx) =>
        circle(ctx, x[ringed], -z[ringed], reachOf(laid, length[ringed]) + 6),
    )
  }

  drawBatched(
    ctx,
    count * MAX_LENGTH,
    (slot) => {
      const strand = Math.floor(slot / MAX_LENGTH)
      return slot % MAX_LENGTH < length[strand] ? BRICKS[bricks[slot]] : null
    },
    (ctx, slot) => circle(ctx, xAt(slot), yAt(slot), BRICK_RADIUS),
  )
}

/** The longest strand's index. */
function longestOf(strands) {
  let longest = 0
  for (let strand = 1; strand < strands.count; strand++) {
    if (strands.length[strand] > strands.length[longest]) longest = strand
  }
  return longest
}
