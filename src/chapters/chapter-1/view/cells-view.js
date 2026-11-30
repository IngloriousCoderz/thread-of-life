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
 */

const MEMBRANE = [255, 226, 140] // the lipids' pale yellow
const WARMED = [255, 159, 67] // a warmed replicator's orange
const PADDING = 4
const FLASH_FRAMES = 40
const BAR_WIDTH = 18
const BAR_HEIGHT = 2
const BAR_BACK = "rgba(4, 10, 20, 0.8)"
const BAR_MEMBERS = "#7ee0a0" // the green of a replicator's bar

export function createCellEvents() {
  return {
    frame: 0,
    primed: false,
    known: new Set(),
    flashes: [],
  }
}

/**
 * Compares the protocells with the ones seen last time: a new one flashes.
 */
export function noticeCells(events, { cells }) {
  events.frame++
  const seen = new Set()
  for (let cell = 0; cell < cells.count; cell++) {
    const id = cells.id[cell]
    seen.add(id)
    if (events.primed && !events.known.has(id)) {
      events.flashes.push({ x: cells.x[cell], z: cells.z[cell], age: 0 })
    }
  }
  events.known = seen
  events.primed = true
}

export function drawCells(ctx, { agents, cells, params }, highlighted = -1) {
  const warmed = warmedShares(agents, cells)
  ctx.save()
  for (let cell = 0; cell < cells.count; cell++) {
    const color = blend(MEMBRANE, WARMED, warmed[cell])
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
 * second membrane (yellow, on top) and more than `cellSplit` replicators (green).
 * When both are full it divides. `bottom` is where the lower bar ends.
 */
function drawDivisionBars(ctx, cells, params, cell, x, bottom) {
  const lipids = Math.min(1, cells.membrane[cell] / (2 * params.membraneLipids))
  const members = Math.min(1, cells.members[cell] / (params.cellSplit + 1))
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

/** A colour between `from` and `to`, as "r, g, b". */
function blend(from, to, share) {
  return from
    .map((value, i) => Math.round(value + (to[i] - value) * share))
    .join(", ")
}

export function drawCellFlashes(ctx, events) {
  ctx.save()
  ctx.strokeStyle = `rgb(${MEMBRANE})`
  ctx.lineWidth = 2
  events.flashes = events.flashes.filter((flash) => ++flash.age <= FLASH_FRAMES)
  for (const flash of events.flashes) {
    const progress = flash.age / FLASH_FRAMES
    ctx.globalAlpha = 1 - progress
    ctx.beginPath()
    ctx.arc(flash.x, -flash.z, 10 + progress * 20, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
}

/** A protocell in a few words, for the tooltip. */
export function describeCell({ cells, params }, cell) {
  const members = cells.members[cell]
  const inside = t("chapter-1.protocell.inside", { count: members })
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
