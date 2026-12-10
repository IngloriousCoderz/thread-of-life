import { additively, drawGlow } from "@inglorious/renderer-2d/crowds/glow.js"

import { theme, withAlpha } from "../../../view/theme.js"
import { GENOME_LENGTH } from "../sim/genome.js"
import { inColony } from "../sim/metrics.js"

/**
 * How chapter 6's cells look, in the tank's units with z upwards (the caller flips
 * the page's y), in the protocells' visual language: a yellow membrane, firm when
 * fed, thin and pale when starving, and inside the chromosome, a ring of bands in
 * the genome's colours. Each pump is a stud on the membrane in the colour of its
 * symbol (A, blue): one to six. A cell of the colony (born at the seep, fed by its
 * pumps) glows gold and is ringed, gold being the player's line as in chapter 7. It
 * reads the soup and never changes it.
 */

const STUD_RADIUS = 2.2
const RING_GAP = 2.6
const GLOW = { radius: 3.2, opacity: 0.5 }
const TAU = Math.PI * 2
export const DIVIDING = 24 // ticks a division is drawn over: one cell pinching into two
const PUMP_SYMBOL = 0 // the pumps take the colour of their symbol, A

/**
 * Where a cell is drawn: where it is, but for `DIVIDING` ticks after a division
 * nearer where its mother was, so the two daughters start as one cell and pull
 * apart (the soup's positions are the daughters' own from the first tick).
 */
export function shownAt({ cells, params, tick }, index) {
  const x = cells.x[index]
  const z = cells.z[index]
  const share = (tick - cells.born[index]) / DIVIDING
  if (!cells.generation[index] || share >= 1) return [x, z]
  const back = params.cellRadius * (1 - share) * (1 - share)
  const angle = cells.splitAngle[index]
  return [x - Math.cos(angle) * back, z - Math.sin(angle) * back]
}

/** Every cell but `hidden`, the colony's glowing under them. */
export function drawCells(ctx, soup, highlighted = -1, hidden = -1) {
  const { cells } = soup
  const colony = new Uint8Array(cells.count)
  for (let index = 0; index < cells.count; index++) {
    colony[index] = inColony(soup, index) ? 1 : 0
  }
  additively(ctx, () => {
    for (let index = 0; index < cells.count; index++) {
      if (!colony[index]) continue
      drawGlow(
        ctx,
        ...shownAt(soup, index),
        soup.params.cellRadius * GLOW.radius,
        theme.drop.hand,
        GLOW.opacity,
      )
    }
  })
  for (let index = 0; index < cells.count; index++) {
    if (index === hidden) continue
    drawCell(ctx, soup, index, {
      colony: Boolean(colony[index]),
      highlighted: index === highlighted,
    })
  }
}

/** One cell, at its place. */
export function drawCell(
  ctx,
  soup,
  index,
  { colony = false, highlighted = false } = {},
) {
  const { cells } = soup
  const { bricks, hand, ink, lipids } = theme.drop
  const radius = soup.params.cellRadius
  const [x, z] = shownAt(soup, index)
  const fullness = Math.max(
    0,
    Math.min(1, cells.store[index] / cells.need[index]),
  )
  ctx.save()

  // the membrane, yellow as a protocell's: firm when fed, thin and pale when starving
  ctx.fillStyle = withAlpha(lipids, 0.06 + 0.12 * fullness)
  ctx.strokeStyle = withAlpha(lipids, 0.25 + 0.6 * fullness)
  ctx.lineWidth = 0.6 + 1.6 * fullness
  ctx.beginPath()
  ctx.arc(x, z, radius, 0, TAU)
  ctx.fill()
  ctx.stroke()

  // the chromosome
  ctx.lineWidth = 1.3
  const offset = index * GENOME_LENGTH
  for (let band = 0; band < GENOME_LENGTH; band++) {
    ctx.strokeStyle = bricks[cells.genome[offset + band]]
    const from = (band / GENOME_LENGTH) * TAU
    ctx.beginPath()
    ctx.arc(x, z, radius * 0.45, from, from + TAU / GENOME_LENGTH)
    ctx.stroke()
  }

  // the pump: a stud on the membrane for each sixth
  const studs = Math.round(cells.pump[index] * 6)
  ctx.fillStyle = bricks[PUMP_SYMBOL]
  for (let stud = 0; stud < studs; stud++) {
    const angle = Math.PI / 2 - (stud / 6) * TAU
    ctx.beginPath()
    ctx.arc(
      x + Math.cos(angle) * radius,
      z + Math.sin(angle) * radius,
      STUD_RADIUS,
      0,
      TAU,
    )
    ctx.fill()
  }

  if (colony || highlighted) {
    ctx.strokeStyle = colony ? withAlpha(hand, 0.9) : withAlpha(ink, 0.7)
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(x, z, radius + RING_GAP, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}

/** The live cell nearest `x, z`, if one is near enough to point at, else -1. */
export function cellUnder({ cells, params }, x, z) {
  let best = -1
  let nearest = params.cellRadius * 2
  for (let index = 0; index < cells.count; index++) {
    const distance = Math.hypot(cells.x[index] - x, cells.z[index] - z)
    if (distance < nearest) [nearest, best] = [distance, index]
  }
  return best
}
