import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { theme, withAlpha } from "../../../view/theme.js"
import { GENOME_LENGTH, REPLICASE } from "../sim/genome.js"
import { strandPointAt } from "./agents-view.js"

/**
 * A replicator copying itself, drawn close up for an opening or a spotlight: the
 * copy assembles beside its mother band by band, then peels off to where the copy
 * is in the soup. A copy that `drops` its replicase is a parasite being born: its
 * first bands break away and fade, and its red halo comes. In the tank's units, on
 * the page (y down), as the strands are drawn. It never changes the soup.
 */

export const POP = 1.5 // how long a band takes to appear, in bands' worth of the copy
const GAP = 3.5 // between the replicator and its copy, as a warmed one's
const STRAND_WIDTH = 2.2 // as `agents-view.js` draws a strand
const HALO = { width: 4.5, alpha: 0.6 } // a parasite's, as `agents-view.js` draws it
const DRIFT = 9 // how far the lost replicase drifts off as it fades

/**
 * The mother, and its copy: its first `built` bands beside the mother, then `peel`
 * of the way to the `child`'s own strand.
 */
export function drawCopy(ctx, soup, { mother, child, built, peel, drops }) {
  const { agents } = soup
  const head = strandPointAt(soup, mother, 0)
  const tail = strandPointAt(soup, mother, GENOME_LENGTH)
  const length = Math.hypot(tail[0] - head[0], tail[1] - head[1]) || 1
  // beside the replicator, on one side of it
  const nx = -(tail[1] - head[1]) / length
  const ny = (tail[0] - head[0]) / length
  const beside = (point) => {
    const [x, y] = strandPointAt(soup, mother, point)
    return [x + nx * GAP, y + ny * GAP]
  }
  const pointOf = (point, lost) => {
    const [x, y] = beside(point)
    if (lost) return [x + nx * DRIFT * peel, y + ny * DRIFT * peel]
    const [toX, toY] = strandPointAt(soup, child, point)
    return [lerp(x, toX, peel), lerp(y, toY, peel)]
  }
  const shown = (band) => Math.min(1, Math.max(0, (built - band) / POP))
  const { bricks, parasite: red } = theme.drop
  // a lost replicase is the mother's; the rest, the copy's own bands
  const colourOf = (band, lost) =>
    agents.genomes[(lost ? mother : child) * GENOME_LENGTH + band]

  ctx.save()
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  // the copy, once peeled off, a parasite: its halo
  if (drops && peel > 0) {
    ctx.strokeStyle = withAlpha(red, HALO.alpha * peel)
    ctx.lineWidth = HALO.width
    ctx.beginPath()
    ctx.moveTo(...pointOf(REPLICASE.length, false))
    for (let point = REPLICASE.length + 1; point <= GENOME_LENGTH; point++) {
      ctx.lineTo(...pointOf(point, false))
    }
    ctx.stroke()
  }
  ctx.lineWidth = STRAND_WIDTH
  for (let band = 0; band < GENOME_LENGTH; band++) {
    // the mother
    stroke(
      ctx,
      bricks[agents.genomes[mother * GENOME_LENGTH + band]],
      strandPointAt(soup, mother, band),
      strandPointAt(soup, mother, band + 1),
    )
    // its copy
    const size = shown(band)
    if (size <= 0) continue
    const lost = drops && band < REPLICASE.start + REPLICASE.length
    stroke(
      ctx,
      withAlpha(bricks[colourOf(band, lost)], lost ? 1 - peel : 1),
      pointOf(band, lost),
      pointOf(band + size, lost),
    )
  }
  ctx.restore()
}

function stroke(ctx, colour, from, to) {
  ctx.strokeStyle = colour
  ctx.beginPath()
  ctx.moveTo(...from)
  ctx.lineTo(...to)
  ctx.stroke()
}
