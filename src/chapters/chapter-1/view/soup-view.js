import { drawSourceTimers } from "../../../view/labels.js"
import {
  BRICK_COLORS,
  drawBrush,
  drawStats,
  drawWorld,
  pointAtButtons,
  prepareView,
} from "../../../view/world-view.js"
import {
  createEvents,
  drawAgents,
  drawEffects,
  noticeEvents,
} from "./agents-view.js"
import {
  cellUnder,
  createCellEvents,
  drawCellFlashes,
  drawCells,
  noticeCells,
} from "./cells-view.js"
import { createHistory, drawGraph, recordHistory } from "./graph.js"
import { agentUnder, drawLabels } from "./tooltips.js"

/**
 * How chapter 1's soup looks: the world, with replicators, their births and deaths,
 * protocells, the names of things and the population graph on top. It reads the
 * soup and never changes it.
 */

let view

export function renderSoup(entity, ctx, api) {
  const { soup, pointer, dragging } = entity
  if (!soup) return
  pointAtButtons(ctx, pointer, api)
  const started = performance.now()

  view = prepareView(view, soup, () => ({
    events: createEvents(),
    cells: createCellEvents(),
    history: createHistory(),
  }))
  const ticks = Math.min(soup.tick - view.tick, 64)
  view.tick = soup.tick

  if (ticks > 0) noticeEvents(view.events, soup)
  if (ticks > 0) noticeCells(view.cells, soup)
  recordHistory(view.history, soup, dragging)

  drawWorld(ctx, soup, view, ticks)
  drawEffects(ctx, view.events, BRICK_COLORS)
  const agent = pointer ? agentUnder(soup, pointer) : -1
  drawCells(ctx, soup, pointer && agent < 0 ? cellUnder(soup, pointer) : -1)
  drawCellFlashes(ctx, view.cells)
  drawAgents(ctx, soup, agent)
  drawSourceTimers(ctx, soup)
  drawLabels(ctx, soup, pointer)
  drawGraph(ctx, soup, view.history)
  if (pointer) drawBrush(ctx, soup, pointer, dragging)

  drawStats.ms = drawStats.ms * 0.9 + (performance.now() - started) * 0.1
}
