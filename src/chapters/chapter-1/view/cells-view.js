import { t } from "../../../i18n.js"
import { cellRadius } from "../sim/protocells.js"

/**
 * How protocells look: a pale yellow membrane, the colour of the lipids it is made
 * of, around the replicators inside. The membrane thickens as it takes up lipids, so
 * a thick one with many replicators inside is about to divide. It turns orange as its
 * replicators are warmed, like a free replicator's halo: all orange, and they all
 * copy in cool water. Two bars over it, like a replicator's, show how near it is to
 * dividing: lipids for a second membrane, and replicators enough to share out. A protocell that has
 * just appeared, by forming or dividing, flashes.
 *
 * Parasites tint it magenta, their colour, as much as their share of what is inside:
 * a protocell turning magenta is being overrun. One that dies overrun, with no
 * replicator left, bursts in a magenta ring, wider and slower than a birth's.
 */

const MEMBRANE = [255, 226, 140] // the lipids' pale yellow
const WARMED = [255, 159, 67] // a warmed replicator's orange
const OVERRUN = [255, 79, 216] // the parasites' magenta
const PADDING = 4
const FLASH_FRAMES = 40
const BURST_FRAMES = 70
const BURST_REACH = 36 // how far an overrun protocell's ring spreads
const BAR_WIDTH = 18
const BAR_HEIGHT = 2
const BAR_BACK = "rgba(4, 10, 20, 0.8)"
const BAR_MEMBERS = "#7ee0a0" // the green of a replicator's bar

export function createCellEvents() {
  return {
    frame: 0,
    primed: false,
    known: new Map(), // id → where it was and whether it was overrun, last seen
    flashes: [],
  }
}

/**
 * Compares the protocells with the ones seen last time: a new one flashes, and one
 * gone that was overrun when last seen (parasites inside, no replicator) bursts. A
 * protocell keeps its id when it divides, so one that is gone has burst.
 */
export function noticeCells(events, { cells }) {
  events.frame++
  const seen = new Map()
  for (let cell = 0; cell < cells.count; cell++) {
    const id = cells.id[cell]
    const x = cells.x[cell]
    const z = cells.z[cell]
    seen.set(id, {
      x,
      z,
      overrun: cells.members[cell] > 0 && cells.replicators[cell] === 0,
    })
    if (events.primed && !events.known.has(id)) {
      events.flashes.push({ kind: "birth", x, z, age: 0 })
    }
  }
  for (const [id, { x, z, overrun }] of events.known) {
    if (overrun && !seen.has(id)) {
      events.flashes.push({ kind: "overrun", x, z, age: 0 })
    }
  }
  events.known = seen
  events.primed = true
}

export function drawCells(ctx, { agents, cells, params }, highlighted = -1) {
  const warmed = warmedShares(agents, cells)
  ctx.save()
  for (let cell = 0; cell < cells.count; cell++) {
    const members = cells.members[cell]
    const infested = members ? 1 - cells.replicators[cell] / members : 0
    const color = mix(
      mix(MEMBRANE, WARMED, warmed[cell]),
      OVERRUN,
      infested,
    ).join(", ")
    const x = cells.x[cell]
    const y = -cells.z[cell]
    const radius = cellRadius(params, cells.members[cell]) + PADDING
    const thickness = 1 + cells.membrane[cell] / params.membraneLipids

    ctx.fillStyle = `rgba(${color}, ${0.12 + 0.1 * warmed[cell]})`
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = `rgba(${color}, 0.85)`
    ctx.lineWidth = thickness
    ctx.stroke()

    drawDivisionBars(ctx, cells, params, cell, x, y - radius - thickness - 4)

    if (cell === highlighted) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.9)"
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(x, y, radius + 4, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/**
 * Two bars over a protocell, for the two things it needs to divide: lipids for a
 * second membrane (yellow, on top) and more than `cellSplit` replicators (green),
 * parasites left out.
 * When both are full it divides. `bottom` is where the lower bar ends.
 */
function drawDivisionBars(ctx, cells, params, cell, x, bottom) {
  const lipids = Math.min(1, cells.membrane[cell] / (2 * params.membraneLipids))
  const members = Math.min(1, cells.replicators[cell] / (params.cellSplit + 1))
  const left = x - BAR_WIDTH / 2
  const top = bottom - 2 * BAR_HEIGHT - 1
  ctx.fillStyle = BAR_BACK
  ctx.fillRect(left - 0.5, top - 0.5, BAR_WIDTH + 1, 2 * BAR_HEIGHT + 2)
  ctx.fillStyle = `rgb(${MEMBRANE})`
  ctx.fillRect(left, top, BAR_WIDTH * lipids, BAR_HEIGHT)
  ctx.fillStyle = BAR_MEMBERS
  ctx.fillRect(left, top + BAR_HEIGHT + 1, BAR_WIDTH * members, BAR_HEIGHT)
}

/** The share of each protocell's replicators that have been warmed. */
function warmedShares(agents, cells) {
  const shares = new Float64Array(cells.count)
  const members = new Float64Array(cells.count)
  for (let agent = 0; agent < agents.count; agent++) {
    const cell = agents.host[agent]
    if (cell < 0 || cell >= cells.count) continue
    members[cell]++
    shares[cell] += agents.melted[agent]
  }
  for (let cell = 0; cell < cells.count; cell++) {
    if (members[cell]) shares[cell] /= members[cell]
  }
  return shares
}

/** A colour between `from` and `to`, as [r, g, b]. */
function mix(from, to, share) {
  return from.map((value, i) => Math.round(value + (to[i] - value) * share))
}

export function drawCellFlashes(ctx, events) {
  ctx.save()
  events.flashes = events.flashes.filter(
    (flash) => ++flash.age <= framesOf(flash),
  )
  for (const flash of events.flashes) {
    const progress = flash.age / framesOf(flash)
    const overrun = flash.kind === "overrun"
    ctx.globalAlpha = 1 - progress
    ctx.strokeStyle = `rgb(${overrun ? OVERRUN : MEMBRANE})`
    ctx.lineWidth = overrun ? 3 : 2
    ctx.beginPath()
    const reach = overrun ? BURST_REACH : 20
    ctx.arc(flash.x, -flash.z, 10 + progress * reach, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

function framesOf({ kind }) {
  return kind === "overrun" ? BURST_FRAMES : FLASH_FRAMES
}

/** A protocell in a few words, for the tooltip. */
export function describeCell({ cells, params }, cell) {
  const members = cells.replicators[cell]
  const parasites = cells.members[cell] - members
  const replicators = t("chapter-1.protocell.inside", { count: members })
  const inside = parasites
    ? t("chapter-1.protocell.withParasites", {
        inside: replicators,
        count: parasites,
      })
    : replicators
  if (cells.membrane[cell] < 2 * params.membraneLipids) {
    return t("chapter-1.protocell.needsLipids", { inside })
  }
  if (members <= params.cellSplit) {
    return t("chapter-1.protocell.dividesAt", {
      inside,
      members: params.cellSplit + 1,
    })
  }
  return t("chapter-1.protocell.dividing", { inside })
}

/** The protocell under a point, if any. */
export function cellUnder({ cells, params }, [x, , z]) {
  for (let cell = cells.count - 1; cell >= 0; cell--) {
    const radius = cellRadius(params, cells.members[cell]) + PADDING
    if (Math.hypot(cells.x[cell] - x, cells.z[cell] - z) <= radius) return cell
  }
  return -1
}
