import { circle, drawBatched } from "@inglorious/renderer-2d/crowds/batch.js"

import { theme, withAlpha } from "../../../view/theme.js"
import { layOut, reachOf } from "../sim/shape.js"
import { longestStrand, MAX_LENGTH } from "../sim/strands.js"

/**
 * How chapter 1's bricks and strands look: every brick a dot in its colour, a strand
 * a supple chain of them. It reads the soup and never changes it.
 */

export const BRICK_RADIUS = 3
const WAVE = 0.12 // how far the wave turns each bond, at most, in radians
const WAVE_SPEED = 0.04 // radians per tick: it runs as the soup turns, and stops when paused
const WAVE_LENGTH = 0.6 // radians of wave from one bond to the next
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
  ringed = longestStrand(strands),
) {
  const { count, length, bricks, x, z } = strands
  const { BONDS, LONGEST, BRICKS } = stylesOf(theme.drop)
  if (points.length < count * MAX_LENGTH * 2) {
    points = new Float64Array(count * MAX_LENGTH * 2 * 2)
  }
  const bend = waveAt(tick)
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

/**
 * The strokes and fills in the theme's colours, for `drawBatched`: bonds in faint
 * ink, the ring in ink, bricks in theirs. Made again only when the theme changes.
 */
function stylesOf(drop) {
  if (styles.drop !== drop) {
    styles = {
      drop,
      BONDS: { stroke: withAlpha(drop.ink, 0.6), lineWidth: 2 },
      LONGEST: { stroke: withAlpha(drop.ink, 0.9), lineWidth: 1 },
      BRICKS: drop.bricks.map((fill) => ({ fill })),
    }
  }
  return styles
}

let styles = {}

/** A strand's bricks laid out as `drawStrands` draws them, around its centre, z up. */
export function laidOut({ strands, tick }, strand) {
  return layOut(
    strands.bricks,
    strand * MAX_LENGTH,
    strands.length[strand],
    strands.angle[strand],
    new Float64Array(MAX_LENGTH * 2),
    waveAt(tick),
  )
}

/** The small wave running down every strand at `tick`, as a turn for each bond. */
function waveAt(tick) {
  return (bond) => WAVE * Math.sin(tick * WAVE_SPEED + bond * WAVE_LENGTH)
}
