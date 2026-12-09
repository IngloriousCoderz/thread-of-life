import { smoothstep } from "@inglorious/utils/math/easing.js"
import { v } from "@inglorious/utils/v.js"

import { SPOTLIGHT_PHASES } from "../../../view/spotlight.js"
import { theme, withAlpha } from "../../../view/theme.js"
import { longestStrand, MAX_LENGTH, NOT_YET } from "../sim/strands.js"
import { BRICK_RADIUS, laidOut } from "./strands-view.js"

/**
 * Chapter 1's ending, in the spotlight (`view/spotlight.js`): the strand that reached
 * the goal, close up, copies itself. Bricks line up along it one after another, each
 * beside the brick of its own kind (a copy uses one brick per symbol, of the same
 * kind, as in chapter 2), from one end to the other, then the finished copy peels
 * off. The soup stays as it stopped: the copy is only drawn.
 */

// a copy assembling brick by brick takes longer than a division
export const COPY_PHASES = { ...SPOTLIGHT_PHASES, act: 4 }

const ASSEMBLY = 0.75 // the share of the act spent assembling; the rest, peeling off
const POP = 0.04 // how long a brick takes to settle, as a share of the act
const GAP = 8 // from a brick of the strand to its copy's
const ARRIVAL = 14 // how much further out a brick comes from, before it settles
const PEEL = 60 // how far the finished copy drifts off

/** What chapter 1's spotlight shows: the strand that reached the goal, copying itself. */
export function copyOf(soup) {
  if (soup.copyingAt === NOT_YET || !soup.strands.count) return null
  return {
    kind: "copy",
    strand: longestStrand(soup.strands),
    phases: COPY_PHASES,
  }
}

/** Where the camera looks: the strand's centre. */
export function copyFocus({ strands }, { strand }) {
  return v(strands.x[strand], 0, strands.z[strand])
}

/**
 * The copy, `act` of the way through (0 before it starts, 1 once it has peeled
 * off): each brick of the strand gets its twin beside it, on the strand's left, in
 * order; once all are there the copy drifts off together.
 */
export function drawCopy(ctx, soup, { strand }, act) {
  const { strands } = soup
  const length = strands.length[strand]
  const start = strand * MAX_LENGTH
  const laid = laidOut(soup, strand)
  const x = strands.x[strand]
  const z = strands.z[strand]

  // the left of the strand at each brick, from its neighbours
  const sides = []
  let meanX = 0
  let meanZ = 0
  for (let brick = 0; brick < length; brick++) {
    const before = Math.max(0, brick - 1)
    const after = Math.min(length - 1, brick + 1)
    const dx = laid[after * 2] - laid[before * 2]
    const dz = laid[after * 2 + 1] - laid[before * 2 + 1]
    const norm = Math.hypot(dx, dz) || 1
    sides.push([-dz / norm, dx / norm])
    meanX -= dz / norm
    meanZ += dx / norm
  }
  const meanNorm = Math.hypot(meanX, meanZ) || 1
  const peel = smoothstep(Math.max(0, (act - ASSEMBLY) / (1 - ASSEMBLY))) * PEEL
  const peelX = (meanX / meanNorm) * peel
  const peelZ = (meanZ / meanNorm) * peel

  const placed = []
  for (let brick = 0; brick < length; brick++) {
    const arrives = (brick / length) * (ASSEMBLY - POP)
    const settled = Math.min(1, Math.max(0, (act - arrives) / POP))
    if (settled <= 0) break
    const out = GAP + ARRIVAL * (1 - smoothstep(settled))
    const [sideX, sideZ] = sides[brick]
    placed.push({
      x: x + laid[brick * 2] + sideX * out + peelX,
      y: -(z + laid[brick * 2 + 1] + sideZ * out + peelZ),
      type: strands.bricks[start + brick],
      settled,
    })
  }

  const { drop } = theme
  ctx.save()
  ctx.lineCap = "round"
  ctx.strokeStyle = withAlpha(drop.ink, 0.6)
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let brick = 1; brick < placed.length; brick++) {
    if (placed[brick].settled < 1) break
    ctx.moveTo(placed[brick - 1].x, placed[brick - 1].y)
    ctx.lineTo(placed[brick].x, placed[brick].y)
  }
  ctx.stroke()
  for (const { x: bx, y: by, type, settled } of placed) {
    ctx.globalAlpha = settled
    ctx.fillStyle = drop.bricks[type]
    ctx.beginPath()
    ctx.arc(bx, by, BRICK_RADIUS, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}
