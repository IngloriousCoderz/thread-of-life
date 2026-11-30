import { t } from "../../../i18n.js"
import { countClan, countParasites, PLAYER_CLAN } from "../sim/replicators.js"
import { PARASITE, RIVAL } from "./agents-view.js"

/**
 * A small graph of the population at the top right, shaded where the player was
 * stirring. Above it, one counter per row, each in its line's colour: replicators,
 * protocells once there are any, parasites from the start in a tank where copies can
 * make them, rivals once there are any. When the
 * chapter's goal is a number of replicators, the count reads "replicators 87 / 100"
 * and a dashed line marks the goal.
 */

const SAMPLE_EVERY = 30 // ticks: one sample a second at 1×
const HISTORY = 240
const GRAPH = { width: 180, height: 64, margin: 16 }
const ROW = 15 // each counter's row above the plot
const LABEL_TOP = 4
const FONT = "12px sans-serif"
const LINE = "#d8ffe0" // the line's replicators
const TEXT = "rgba(255, 255, 255, 0.85)"

export function createHistory() {
  return {
    counts: [],
    rivals: [],
    parasites: [],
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
  const parasites = countParasites(soup.agents)
  history.counts.push(countClan(soup.agents))
  history.parasites.push(parasites)
  history.rivals.push(countRivals(soup.agents))
  history.cells = soup.cells.count
  history.stirred.push(history.stirring)
  history.stirring = false
  history.nextTick = soup.tick + SAMPLE_EVERY
  if (history.counts.length > HISTORY) {
    history.counts.shift()
    history.rivals.shift()
    history.parasites.shift()
    history.stirred.shift()
  }
}

export function drawGraph(ctx, { params }, history, goal = null) {
  const { width, height, margin } = GRAPH
  const left = params.width - width - margin
  const top = -params.depth + margin
  const { counts, rivals, parasites, stirred } = history
  const peak =
    Math.max(10, goal ?? 0, ...counts, ...rivals, ...parasites) * 1.15
  const count = counts.at(-1) ?? 0
  const rows = [
    [
      goal
        ? t("chapter-1.graph.goal", { count, goal })
        : t("chapter-1.graph.replicators", { count }),
      LINE,
    ],
  ]
  if (history.cells) {
    rows.push([t("chapter-1.graph.protocells", { count: history.cells }), TEXT])
  }
  if (params.replicaseLoss > 0) {
    rows.push([
      t("chapter-1.graph.parasites", { count: parasites.at(-1) ?? 0 }),
      PARASITE,
    ])
  }
  if (rivals.some(Boolean)) {
    rows.push([
      t("chapter-1.graph.rivals", { count: rivals.at(-1) ?? 0 }),
      RIVAL,
    ])
  }
  const labels = LABEL_TOP + rows.length * ROW
  const step = width / (HISTORY - 1)
  const plotTop = top + labels
  const plotHeight = height - ROW - LABEL_TOP
  const total = labels + plotHeight

  ctx.save()
  ctx.fillStyle = "rgba(4, 10, 20, 0.6)"
  ctx.fillRect(left, top, width, total)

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
  if (goal) {
    const y = plotTop + plotHeight - (goal / peak) * plotHeight
    ctx.strokeStyle = "rgba(255, 226, 140, 0.7)"
    ctx.lineWidth = 1
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    ctx.moveTo(left, y)
    ctx.lineTo(left + width, y)
    ctx.stroke()
    ctx.setLineDash([])
  }
  if (rivals.some(Boolean)) plot(rivals, RIVAL)
  if (parasites.some(Boolean)) plot(parasites, PARASITE)
  plot(counts, LINE)

  ctx.font = FONT
  ctx.textBaseline = "top"
  rows.forEach(([label, color], row) => {
    ctx.fillStyle = color
    ctx.fillText(label, left + 6, top + LABEL_TOP + row * ROW)
  })
  ctx.restore()
}

function countRivals(agents) {
  let count = 0
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] !== PLAYER_CLAN) count++
  }
  return count
}
