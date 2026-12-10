import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { theme, withAlpha } from "../../../view/theme.js"
import { GENOME_LENGTH, hasReplicase, REPLICASE } from "../sim/genome.js"
import { strandPointAt } from "./agents-view.js"
import { withoutAgent } from "./founding.js"

/**
 * Chapter 5's opening, before its title card: a parasite being born. Close on a
 * replicator, a copy assembles beside it band by band (its bands past the
 * replicase are the parasite's, a copy with its errors); it peels off, and its first
 * bands, the replicase that does the copying, break away and fade: what is left,
 * shorter, drifts to its place as one of the soup's parasites, which cannot copy
 * themselves, its red halo coming. The other strands are dimmed meanwhile. Then the
 * camera pulls back to the whole tank. Played over the paused
 * soup by the story's "opening" state; like a spotlight, it never changes the soup.
 *
 * Its phases, in seconds:
 *
 * - look: the replicator, close up;
 * - copy: the copy assembles beside it, band by band;
 * - peel: the copy peels off, drops its replicase and becomes the parasite;
 * - rest: a breath, on the parasite;
 * - pullBack: back to the whole tank.
 */
export const PARASITE_PHASES = {
  look: 0.8,
  copy: 2,
  peel: 1.8,
  rest: 0.6,
  pullBack: 1.6,
}

// Page units per unit of the tank, close up, whatever the tank's scale.
const ZOOM = 8
const GAP = 3.5 // between the replicator and its copy, as a warmed one's
const STRAND_WIDTH = 2.2 // as `agents-view.js` draws a strand
const HALO = { width: 4.5, alpha: 0.6 } // a parasite's, as `agents-view.js` draws it
const DRIFT = 9 // how far the lost replicase drifts off as it fades
const POP = 1.5 // how long a band takes to appear, in bands' worth of the copy
const CROWD = 0.25 // the other strands, dimmed while the opening plays

/**
 * What chapter 5 opens on: of its free parasites, the one farthest from the
 * sources' bright spots, where it shows best, and the free replicator nearest it,
 * which the opening shows copying it into being; null with neither.
 */
export function parasiteBirthOf({ soup }) {
  const agents = soup?.agents
  if (!agents) return null
  const free = (index) => agents.host[index] < 0
  const own = (index) => hasReplicase(agents.genomes, index * GENOME_LENGTH)
  const { sources } = soup.environment
  const clearance = (index) =>
    Math.min(
      ...sources.map(({ x, z }) =>
        Math.hypot(agents.x[index] - x, agents.z[index] - z),
      ),
    )
  let parasite = -1
  for (let index = 0; index < agents.count; index++) {
    if (!free(index) || own(index)) continue
    if (parasite < 0 || clearance(index) > clearance(parasite)) parasite = index
  }
  if (parasite < 0) return null
  let mother = -1
  let nearest = Infinity
  for (let index = 0; index < agents.count; index++) {
    if (!free(index) || !own(index)) continue
    const away = Math.hypot(
      agents.x[index] - agents.x[parasite],
      agents.z[index] - agents.z[parasite],
    )
    if (away < nearest) [nearest, mother] = [away, index]
  }
  if (mother < 0) return null
  return { kind: "parasite", mother, parasite, phases: PARASITE_PHASES }
}

/**
 * The camera and what to draw for the opening, `time` seconds in: how close the
 * camera is (`closeness`, for `zoomOn`, with `focus` and `zoom`), how many bands of
 * the copy are there (`built`), how far it has peeled off (`peel`, eased), how faint
 * the other strands are (`crowd`, an alpha), and the soup to draw, the mother and
 * the parasite hidden while the opening draws them, until the camera pulls back.
 */
export function parasiteShot(soup, opening, scale) {
  const { name, progress } = phaseAt(opening.phases, opening.time)
  const { agents } = soup
  const { mother, parasite } = opening
  const built =
    { look: 0, copy: progress * (GENOME_LENGTH + POP) }[name] ??
    GENOME_LENGTH + POP
  const peel = { look: 0, copy: 0, peel: smoothstep(progress) }[name] ?? 1
  const back = name === "pullBack"
  return {
    shown: back ? soup : withoutAgent(withoutAgent(soup, parasite), mother),
    crowd: back ? lerp(CROWD, 1, smoothstep(progress)) : CROWD,
    focus: [
      lerp(agents.x[mother], agents.x[parasite], peel),
      0,
      lerp(agents.z[mother], agents.z[parasite], peel),
    ],
    zoom: ZOOM / scale,
    closeness: back ? 1 - progress : 1,
    built,
    peel,
    back,
  }
}

/**
 * On the page (y down), as the strands are drawn: the mother, bright over the
 * dimmed crowd; its copy beside it, its first `built` bands there; then `peel` of
 * the way to the parasite's strand, its replicase drifting away and fading, the
 * parasite's red halo coming. The soup draws them both again once the camera pulls
 * back.
 */
export function drawParasiteBirth(ctx, soup, opening, { built, peel, back }) {
  if (back) return
  const { agents } = soup
  const { mother, parasite } = opening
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
    const [toX, toY] = strandPointAt(soup, parasite, point)
    return [lerp(x, toX, peel), lerp(y, toY, peel)]
  }
  const shown = (band) => Math.min(1, Math.max(0, (built - band) / POP))
  const { bricks, parasite: red } = theme.drop
  // the replicase is the mother's; the rest, the parasite's own bands
  const colourOf = (band, lost) =>
    agents.genomes[(lost ? mother : parasite) * GENOME_LENGTH + band]

  ctx.save()
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  // the copy, once peeled off, a parasite: its halo
  if (peel > 0) {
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
    const lost = band < REPLICASE.start + REPLICASE.length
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
