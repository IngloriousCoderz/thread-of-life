import { t } from "../../../i18n.js"
import { countClan } from "../sim/replicators.js"
import { RIVAL } from "./agents-view.js"

/**
 * A small graph of the population at the top right, shaded where the player was
 * stirring, with the count of protocells and, in tanks with rivals, theirs.
 */

const SAMPLE_EVERY = 30 // ticks: one sample a second at 1×
const HISTORY = 240
const GRAPH = { width: 180, height: 64, margin: 16 }
const LABEL_HEIGHT = 18
const FONT = "12px sans-serif"

export function createHistory() {
  return {
    counts: [],
    rivals: [],
    cells: 0,
    stirred: [],
    nextTick: 0,
    stirring: false,
  }
}

/** Takes a population sample every second of soup time, noting if anyone stirred. */
export function recordHistory(history, soup, stirring) {
  history.stirring ||= stirring
  if (soup.tick < history.nextTick) return
  const own = countClan(soup.agents)
  history.counts.push(own)
  history.rivals.push(soup.agents.count - own)
  history.cells = soup.cells.count
  history.stirred.push(history.stirring)
  history.stirring = false
  history.nextTick = soup.tick + SAMPLE_EVERY
  if (history.counts.length > HISTORY) {
    history.counts.shift()
    history.rivals.shift()
    history.stirred.shift()
  }
}

export function drawGraph(ctx, { params }, history) {
  const { width, height, margin } = GRAPH
  const left = params.width - width - margin
  const top = -params.depth + margin
  const { counts, rivals, stirred } = history
  const peak = Math.max(10, ...counts, ...rivals) * 1.15
  const step = width / (HISTORY - 1)
  const plotTop = top + LABEL_HEIGHT
  const plotHeight = height - LABEL_HEIGHT

  ctx.save()
  ctx.fillStyle = "rgba(4, 10, 20, 0.6)"
  ctx.fillRect(left, top, width, height)

  ctx.fillStyle = "rgba(255, 255, 255, 0.12)"
  stirred.forEach((touched, index) => {
    if (touched) {
      ctx.fillRect(left + index * step, plotTop, step + 0.5, plotHeight)
    }
  })

  const plot = (values, color) => {
    ctx.strokeStyle = color
    ctx.lineWidth = 1.5
    ctx.beginPath()
    values.forEach((count, index) => {
      const x = left + index * step
      const y = plotTop + plotHeight - (count / peak) * plotHeight
      if (index) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    ctx.stroke()
  }
  if (rivals.some(Boolean)) plot(rivals, RIVAL)
  plot(counts, "#d8ffe0")

  ctx.font = FONT
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)"
  ctx.textBaseline = "top"
  const label =
    t("chapter-1.graph.replicators", { count: counts.at(-1) ?? 0 }) +
    (history.cells
      ? `   ${t("chapter-1.graph.protocells", { count: history.cells })}`
      : "")
  ctx.fillText(label, left + 6, top + 4)
  if (rivals.some(Boolean)) {
    ctx.fillStyle = RIVAL
    ctx.textAlign = "right"
    ctx.fillText(
      t("chapter-1.graph.rivals", { count: rivals.at(-1) ?? 0 }),
      left + width - 6,
      top + 4,
    )
  }
  ctx.restore()
}
