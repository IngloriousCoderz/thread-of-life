import { t } from "../../../i18n.js"
import { cellRadius } from "../sim/protocells.js"

/**
 * How protocells look: a pale yellow membrane, the colour of the lipids it is made
 * of, around the replicators inside. The membrane thickens as it takes up lipids, so
 * a thick one with many replicators inside is about to divide. A protocell that has
 * just appeared, by forming or dividing, flashes.
 */

const MEMBRANE = "rgba(255, 226, 140, 0.85)"
const INSIDE = "rgba(255, 226, 140, 0.12)"
const PADDING = 4
const FLASH_FRAMES = 40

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

export function drawCells(ctx, { cells, params }, highlighted = -1) {
  ctx.save()
  for (let cell = 0; cell < cells.count; cell++) {
    const x = cells.x[cell]
    const y = -cells.z[cell]
    const radius = cellRadius(params, cells.members[cell]) + PADDING
    const thickness = 1 + cells.membrane[cell] / params.membraneLipids

    ctx.fillStyle = INSIDE
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = MEMBRANE
    ctx.lineWidth = thickness
    ctx.stroke()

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

export function drawCellFlashes(ctx, events) {
  ctx.save()
  ctx.strokeStyle = MEMBRANE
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
