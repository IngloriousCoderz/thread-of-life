import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { theme, withAlpha } from "../../../view/theme.js"
import { layOut } from "../../chapter-1/sim/shape.js"
import { GENOME_LENGTH } from "../sim/genome.js"
import { agentPosition } from "../sim/soup.js"
import { strandPointAt } from "./agents-view.js"

/**
 * Chapter 2's opening, before its title card: chapter 1's strand (or, played
 * without chapter 1, the first replicator's genome), close up, brick by brick in
 * its colours as chapter 1 left it, shrinks onto the soup's first
 * replicator, a copy of it, whose bands are those same bricks; then the camera pulls
 * back to the whole tank, where it is one of many. Played over the paused soup by the
 * story's "opening" state; like a spotlight, it never changes the soup.
 *
 * Its phases, in seconds:
 *
 * - build: the strand's bricks appear one after another, in order;
 * - look: a breath, on the whole strand;
 * - become: the bricks gather and shrink onto the replicator's bands;
 * - rest: a breath, on the replicator;
 * - pullBack: back to the whole tank.
 */
export const FOUNDING_PHASES = {
  build: 1.8,
  look: 0.6,
  become: 1.4,
  rest: 0.4,
  pullBack: 1.6,
}

// Page units per unit of the tank, close up, whatever the tank's scale.
const ZOOM = 6
// Between two bricks, close up, in the tank's units: 24 page units, as big as
// chapter 1's own spotlight showed them.
const SPACING = 4
const BRICK = 0.5 // a brick's radius, in spacings
const SETTLED = 1.1 // a band's half width, once the bricks have become one
const WAVE = 0.12 // radians each bond bends, at most, as in chapter 1
const WAVE_SPEED = 1.2 // radians per second
const WAVE_LENGTH = 0.6 // radians of wave from one bond to the next
const POP = 0.25 // how long a brick takes to appear, in bricks' worth of the build

/**
 * What chapter 2 opens on: its soup's first replicator, built brick by brick from
 * chapter 1's strand when the soup is founded on it, else from the replicator's own
 * genome (chapter 2 played without chapter 1); null with no replicator.
 */
export function foundingOf({ soup, founded, founder }) {
  if (!soup?.agents.count) return null
  const strand =
    founded && founder?.length
      ? Array.from(founder)
      : Array.from(soup.agents.genomes.subarray(0, GENOME_LENGTH))
  return { kind: "founding", founder: strand, phases: FOUNDING_PHASES }
}

/**
 * The camera and what to draw for the opening, `time` seconds in: how close the
 * camera is (`closeness`, for `zoomOn`, with `focus` and `zoom`), how many bricks
 * have appeared (`built`, fractional while one pops in), how far they have become the
 * replicator (`become`, eased), and the soup to draw, its first replicator hidden
 * until the bricks have become it.
 */
export function foundingShot(soup, opening, scale) {
  const { name, progress } = phaseAt(opening.phases, opening.time)
  const length = opening.founder.length
  const built = name === "build" ? progress * (length + POP) : length + POP
  const become =
    name === "build" || name === "look"
      ? 0
      : name === "become"
        ? smoothstep(progress)
        : 1
  return {
    shown: become < 1 ? withoutAgent(soup, 0) : soup,
    focus: agentPosition(soup, 0),
    zoom: ZOOM / scale,
    closeness: name === "pullBack" ? 1 - progress : 1,
    built,
    become,
  }
}

/**
 * Chapter 1's strand over the first replicator: its bricks laid out as chapter 1
 * coiled them, lying along the replicator, the first `built` of them shown, each
 * moving `become` of the way to its band on the replicator and shrinking to it.
 * Gone once it has become the replicator.
 */
export function drawFounding(ctx, soup, opening, { built, become }) {
  if (become >= 1) return
  const { founder, time } = opening
  const length = founder.length
  const head = strandPointAt(soup, 0, 0)
  const tail = strandPointAt(soup, 0, length)
  const [x, y] = strandPointAt(soup, 0, length / 2)
  // chapter 1 lays strands out in z up; the page's y is down, so the angle flips
  const angle = -Math.atan2(tail[1] - head[1], tail[0] - head[0])
  const bend = (bond) => WAVE * Math.sin(time * WAVE_SPEED + bond * WAVE_LENGTH)
  const laid = layOut(
    founder,
    0,
    length,
    angle,
    new Float64Array(length * 2),
    bend,
  )
  const spacing = SPACING / 6 // chapter 1's bricks are 6 apart

  const points = founder.map((_, brick) => {
    const [bandX, bandY] = strandPointAt(soup, 0, brick + 0.5)
    return [
      lerp(x + laid[brick * 2] * spacing, bandX, become),
      lerp(y - laid[brick * 2 + 1] * spacing, bandY, become),
    ]
  })
  const radius = lerp(SPACING * BRICK, SETTLED, become)
  const shown = (brick) => Math.min(1, Math.max(0, (built - brick) / POP))
  const { drop } = theme

  ctx.save()
  ctx.lineCap = "round"
  ctx.strokeStyle = withAlpha(drop.ink, 0.6 * (1 - become))
  ctx.lineWidth = lerp(SPACING / 3, 0, become)
  ctx.beginPath()
  for (let brick = 1; brick < length && shown(brick) >= 1; brick++) {
    ctx.moveTo(...points[brick - 1])
    ctx.lineTo(...points[brick])
  }
  ctx.stroke()
  founder.forEach((type, brick) => {
    const size = shown(brick)
    if (size <= 0) return
    ctx.fillStyle = drop.bricks[type]
    ctx.beginPath()
    ctx.arc(...points[brick], radius * size, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.restore()
}

/** The soup with one replicator out of sight, for drawing: an opening stands in for it. */
export function withoutAgent(soup, index) {
  const { agents } = soup
  const x = Float64Array.from(agents.x)
  x[index] = -1e6
  return { ...soup, agents: { ...agents, x } }
}
