import { BRICK_COLORS } from "../../../view/world-view.js"
import { layOut, reachOf } from "../sim/shape.js"
import { MAX_LENGTH } from "../sim/strands.js"

/**
 * How chapter 0's bricks and strands look: every brick a dot in its colour, a strand
 * a supple chain of them. It reads the soup and never changes it.
 */

const BRICK_RADIUS = 3
const LONGEST_COLOR = "rgba(255, 226, 140, 0.9)"
const WAVE = 0.12 // how far the wave turns each bond, at most, in radians
const WAVE_SPEED = 0.04 // radians per tick: it runs as the soup turns, and stops when paused
const WAVE_LENGTH = 0.6 // radians of wave from one bond to the next
const points = new Float64Array(MAX_LENGTH * 2)

/**
 * Each strand as a supple chain of its bricks, coiled as its sequence makes it (see
 * `sim/shape.js`), turning as it tumbles, with a small wave running down it so it
 * looks alive. Bonds are a pale line under the bricks. The `ringed` strand, the
 * longest unless told otherwise (-1 for none), is ringed close round its bricks.
 */
export function drawStrands(
  ctx,
  { strands, tick },
  ringed = longestOf(strands),
) {
  ctx.save()
  for (let strand = 0; strand < strands.count; strand++) {
    const length = strands.length[strand]
    const x = strands.x[strand]
    const z = strands.z[strand]
    const bend = (bond) =>
      WAVE * Math.sin(tick * WAVE_SPEED + bond * WAVE_LENGTH)
    layOut(
      strands.bricks,
      strand * MAX_LENGTH,
      length,
      strands.angle[strand],
      points,
      bend,
    )

    if (length > 1) {
      ctx.strokeStyle = "rgba(230, 240, 255, 0.6)"
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(x + points[0], -(z + points[1]))
      for (let brick = 1; brick < length; brick++) {
        ctx.lineTo(x + points[brick * 2], -(z + points[brick * 2 + 1]))
      }
      ctx.stroke()
    }
    if (strand === ringed && length > 1) {
      ctx.strokeStyle = LONGEST_COLOR
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(x, -z, reachOf(points, length) + 6, 0, Math.PI * 2)
      ctx.stroke()
    }
    for (let brick = 0; brick < length; brick++) {
      ctx.fillStyle = BRICK_COLORS[strands.bricks[strand * MAX_LENGTH + brick]]
      ctx.beginPath()
      ctx.arc(
        x + points[brick * 2],
        -(z + points[brick * 2 + 1]),
        BRICK_RADIUS,
        0,
        Math.PI * 2,
      )
      ctx.fill()
    }
  }
  ctx.restore()
}

/** The longest strand's index. */
function longestOf(strands) {
  let longest = 0
  for (let strand = 1; strand < strands.count; strand++) {
    if (strands.length[strand] > strands.length[longest]) longest = strand
  }
  return longest
}
