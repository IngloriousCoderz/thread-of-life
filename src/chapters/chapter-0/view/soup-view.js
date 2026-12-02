import { drawPlaceLabels, placeLabels } from "../../../view/labels.js"
import {
  BRICK_COLORS,
  drawBrush,
  drawStats,
  drawWorld,
  prepareView,
} from "../../../view/world-view.js"
import { layOut, reachOf } from "../sim/shape.js"
import { MAX_LENGTH } from "../sim/strands.js"
import { drawHint, showsHint } from "./drag-hint.js"

/**
 * How chapter 0's soup looks: the world, with every brick as a dot in its colour and
 * strands as supple chains of bricks bonded together, the longest one ringed, and
 * the drag hint until the player first drags (`drag-hint.js`). The goal is
 * not shown: it is on the title card and in the menu. It reads the soup and never changes it.
 */

const BRICK_RADIUS = 3
const LONGEST_COLOR = "rgba(255, 226, 140, 0.9)"

let view

export function renderSoup(entity, ctx) {
  const { soup, pointer, dragging } = entity
  if (!soup) return
  const started = performance.now()

  view = prepareView(view, soup, () => ({ hint: {} }))
  const ticks = Math.min(soup.tick - view.tick, 64)
  view.tick = soup.tick

  drawWorld(ctx, soup, view, ticks)
  drawStrands(ctx, soup)
  drawPlaceLabels(ctx, soup, placeLabels(soup), pointer)
  if (showsHint(soup, dragging)) drawHint(ctx, soup, view.hint)
  if (pointer) drawBrush(ctx, soup, pointer, dragging)

  drawStats.ms = drawStats.ms * 0.9 + (performance.now() - started) * 0.1
}

/**
 * Each strand as a supple chain of its bricks, coiled as its sequence makes it (see
 * `sim/shape.js`), turning as it tumbles, with a small wave running down it so it
 * looks alive. Bonds are a pale line under the bricks. The longest strand is ringed,
 * close round its bricks.
 */
function drawStrands(ctx, { strands, tick }) {
  let longest = 0
  for (let strand = 1; strand < strands.count; strand++) {
    if (strands.length[strand] > strands.length[longest]) longest = strand
  }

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
    if (strand === longest && length > 1) {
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

const WAVE = 0.12 // how far the wave turns each bond, at most, in radians
const WAVE_SPEED = 0.04 // radians per tick: it runs as the soup turns, and stops when paused
const WAVE_LENGTH = 0.6 // radians of wave from one bond to the next
const points = new Float64Array(MAX_LENGTH * 2)
