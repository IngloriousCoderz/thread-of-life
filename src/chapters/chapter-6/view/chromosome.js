import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { theme, withAlpha } from "../../../view/theme.js"
import { GENOME_LENGTH } from "../sim/genome.js"
import { shownAt } from "./cells-view.js"

/**
 * Chapter 6's opening, before its title card: a protocell of chapter 5, close up,
 * its replicators loose inside a pale membrane; they link end to end into one ring,
 * the chromosome, as the membrane firms up and the pumps come out on it: the soup's
 * first cell, the founder. Then the camera pulls back to the whole tank, where its
 * line crowds the source. Played over the paused soup by the story's "opening" state;
 * like a spotlight, it never changes the soup.
 *
 * Its phases, in seconds:
 *
 * - loose: the replicators wriggle inside the protocell;
 * - link: they swim to their places and close into a ring;
 * - firm: the membrane firms up, the pumps come out;
 * - rest: a breath, on the cell;
 * - pullBack: back to the whole tank.
 */
export const CHROMOSOME_PHASES = {
  loose: 1.6,
  link: 1.8,
  firm: 1,
  rest: 0.5,
  pullBack: 1.6,
}

// Page units per unit of the tank, close up, whatever the tank's scale.
const ZOOM = 9
const STRANDS = 4 // replicators that become the chromosome, a quarter of it each
const RING = 0.45 // the chromosome's radius, in the cell's, as `cells-view.js` draws it
const LOOSE = { reach: 0.38, wave: 0.1, speed: 2.2, drift: 0.1, turn: 0.7 } // lengths in the cell's radius
const BAND_WIDTH = { loose: 0.9, linked: 1.3 } // linked, as `cells-view.js` draws a band
const PALE = 0.05 // the protocell's membrane, as full as a hungry cell's
const STUD_RADIUS = 2.2
const PUMP_SYMBOL = 0
const TAU = Math.PI * 2

/** What chapter 6 opens on: its founder, the soup's first cell. */
export function chromosomeOf({ soup }) {
  if (!soup?.cells.count) return null
  return { kind: "chromosome", phases: CHROMOSOME_PHASES }
}

/**
 * The camera and what to draw for the opening, `time` seconds in: how close the
 * camera is (`closeness`, for `zoomOn`, with `focus` and `zoom`), how far the
 * replicators have linked (`link`) and the membrane has firmed up (`firm`), both
 * eased; and the cell to hide while the opening draws it (`hidden`, -1 once done).
 */
export function chromosomeShot(soup, opening, scale) {
  const { name, progress } = phaseAt(opening.phases, opening.time)
  const order = Object.keys(opening.phases).indexOf(name)
  const done = (phase) => order > Object.keys(opening.phases).indexOf(phase)
  const [x, z] = shownAt(soup, 0)
  return {
    focus: [x, 0, z],
    zoom: ZOOM / scale,
    closeness: name === "pullBack" ? 1 - progress : 1,
    link: done("link") ? 1 : name === "link" ? smoothstep(progress) : 0,
    firm: done("firm") ? 1 : name === "firm" ? smoothstep(progress) : 0,
    hidden: done("firm") ? -1 : 0,
  }
}

/**
 * The founder as the opening shows it, in the tank's units with z upwards: its
 * membrane from pale to as it is, its genome in `STRANDS` replicators wriggling
 * inside, each `link` of the way to its quarter of the ring, and its pumps coming
 * out with `firm`. Once firm, the cell as the soup has it.
 */
export function drawChromosome(ctx, soup, opening, { link, firm }) {
  if (firm >= 1) return
  const { cells, params } = soup
  const radius = params.cellRadius
  const [x, z] = shownAt(soup, 0)
  const time = opening.time
  const fed = Math.min(1, cells.store[0] / cells.need[0])
  const fullness = lerp(PALE, fed, firm)
  const { bricks, lipids } = theme.drop

  ctx.save()
  ctx.fillStyle = withAlpha(lipids, 0.06 + 0.12 * fullness)
  ctx.strokeStyle = withAlpha(lipids, 0.25 + 0.6 * fullness)
  ctx.lineWidth = 0.6 + 1.6 * fullness
  ctx.beginPath()
  ctx.arc(x, z, radius, 0, TAU)
  ctx.fill()
  ctx.stroke()

  // the bands, each a short stroke from where it lies on its strand to its place
  // on the ring
  const per = GENOME_LENGTH / STRANDS
  ctx.lineWidth = lerp(BAND_WIDTH.loose, BAND_WIDTH.linked, link)
  ctx.lineCap = link < 1 ? "round" : "butt"
  for (let band = 0; band < GENOME_LENGTH; band++) {
    const [fromX, fromZ] = bandAt(band, per, radius, time, link)
    const [toX, toZ] = bandAt(band + 1, per, radius, time, link, band)
    ctx.strokeStyle = bricks[cells.genome[band]]
    ctx.beginPath()
    if (link < 1) {
      ctx.moveTo(x + fromX, z + fromZ)
      ctx.lineTo(x + toX, z + toZ)
    } else {
      // closed: an arc of the ring, as the cell draws it
      const from = (band / GENOME_LENGTH) * TAU
      ctx.arc(x, z, radius * RING, from, from + TAU / GENOME_LENGTH)
    }
    ctx.stroke()
  }

  // the pumps come out on the firm membrane
  const studs = Math.round(cells.pump[0] * 6)
  ctx.fillStyle = withAlpha(bricks[PUMP_SYMBOL], firm)
  for (let stud = 0; stud < studs; stud++) {
    const angle = Math.PI / 2 - (stud / 6) * TAU
    ctx.beginPath()
    ctx.arc(
      x + Math.cos(angle) * radius,
      z + Math.sin(angle) * radius,
      STUD_RADIUS * firm,
      0,
      TAU,
    )
    ctx.fill()
  }
  ctx.restore()
}

/**
 * Where the end of a band lies, from the cell's centre: `point` along the genome
 * (0 to `GENOME_LENGTH`), on its loose strand wriggling inside the protocell, and
 * `link` of the way to the ring. `band`, if given, says which strand the point
 * belongs to: a band's far end is its strand's, even where it is the next strand's
 * start.
 */
function bandAt(point, per, radius, time, link, band = point) {
  const strand = Math.min(STRANDS - 1, Math.floor(band / per))
  const along = (point - strand * per) / per // 0 to 1 along its strand
  // loose: each strand round the middle of the protocell, roughly along the ring
  // it will close into, turning and wriggling
  const middle = (strand / STRANDS) * TAU + time * LOOSE.drift + strand
  const heading =
    middle + Math.PI / 2 + LOOSE.turn * Math.sin(time * 0.9 + strand * 2)
  const length = (TAU * RING * radius) / STRANDS
  const across = (along - 0.5) * length
  const wave =
    Math.sin(time * LOOSE.speed + along * TAU + strand) * LOOSE.wave * radius
  const looseX =
    Math.cos(middle) * LOOSE.reach * radius +
    Math.cos(heading) * across -
    Math.sin(heading) * wave
  const looseZ =
    Math.sin(middle) * LOOSE.reach * radius +
    Math.sin(heading) * across +
    Math.cos(heading) * wave
  // linked: its place on the ring, as `cells-view.js` draws the chromosome
  const angle = (point / GENOME_LENGTH) * TAU
  const ringX = Math.cos(angle) * RING * radius
  const ringZ = Math.sin(angle) * RING * radius
  return [lerp(looseX, ringX, link), lerp(looseZ, ringZ, link)]
}
