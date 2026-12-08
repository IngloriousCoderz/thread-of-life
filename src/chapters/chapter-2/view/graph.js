import { fillTabular } from "@inglorious/renderer-2d/shapes/text.js"

import { t } from "../../../i18n.js"
import { fontOf, theme, withAlpha } from "../../../view/theme.js"
import { PAGE } from "../../../view/world-view.js"
import { countClan, countParasites, PLAYER_CLAN } from "../sim/replicators.js"

/**
 * A small graph of the population at the top right, shaded in the hand's gilt where
 * the player was stirring. Above it, one counter per row, each in its line's colour:
 * replicators in the instrument's ink, protocells in the lipids' yellow once there are any, parasites from the start in a tank where copies can
 * make them, rivals once there are any. The chapter's goal is not shown: it is
 * on the title card and in the menu.
 */

const SAMPLE_EVERY = 30 // ticks: one sample a second at 1×
const HISTORY = 240
const GRAPH = { width: 180, height: 64, margin: 16 }
const ROW = 15 // each counter's row above the plot
const LABEL_TOP = 4
const FONT_SIZE = 12.5
const STIRRED_ALPHA = 0.15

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

export function drawGraph(ctx, { params }, history) {
  const { width, height, margin } = GRAPH
  const left = PAGE.width - width - margin
  const top = -PAGE.depth + margin
  const { counts, rivals, parasites, stirred } = history
  const peak = Math.max(10, ...counts, ...rivals, ...parasites) * 1.15
  const count = counts.at(-1) ?? 0
  const { drop } = theme
  const rows = [[t("chapter-2.graph.replicators", { count }), drop.ink]]
  if (history.cells) {
    rows.push([
      t("chapter-2.graph.protocells", { count: history.cells }),
      drop.lipids,
    ])
  }
  if (params.replicaseLoss > 0) {
    rows.push([
      t("chapter-2.graph.parasites", { count: parasites.at(-1) ?? 0 }),
      drop.parasite,
    ])
  }
  if (rivals.some(Boolean)) {
    rows.push([
      t("chapter-2.graph.rivals", { count: rivals.at(-1) ?? 0 }),
      drop.rival,
    ])
  }
  const labels = LABEL_TOP + rows.length * ROW
  const step = width / (HISTORY - 1)
  const plotTop = top + labels
  const plotHeight = height - ROW - LABEL_TOP
  const total = labels + plotHeight

  ctx.save()
  ctx.fillStyle = withAlpha(drop.waterEdge, 0.7)
  ctx.fillRect(left, top, width, total)
  ctx.strokeStyle = withAlpha(drop.rule, 0.9)
  ctx.lineWidth = 1
  ctx.strokeRect(left + 0.5, top + 0.5, width - 1, total - 1)

  ctx.fillStyle = withAlpha(drop.hand, STIRRED_ALPHA)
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
  if (rivals.some(Boolean)) plot(rivals, drop.rival)
  if (parasites.some(Boolean)) plot(parasites, drop.parasite)
  plot(counts, drop.ink)

  ctx.font = fontOf("text", FONT_SIZE)
  ctx.textBaseline = "top"
  rows.forEach(([label, color], row) => {
    ctx.fillStyle = color
    fillTabular(ctx, label, left + 6, top + LABEL_TOP + row * ROW)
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
