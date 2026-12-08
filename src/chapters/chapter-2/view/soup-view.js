import { drawGutter } from "../../../view/desk.js"
import { drawSourceTimers } from "../../../view/labels.js"
import { shotAt, SPOTLIGHT_ZOOM, spotlightOf } from "../../../view/spotlight.js"
import {
  drawBrush,
  drawStats,
  drawWorld,
  PAGE,
  prepareView,
  tankScale,
  toTank,
  zoomOn,
} from "../../../view/world-view.js"
import { agentPosition } from "../sim/soup.js"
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
import { drawCycleHint, showsCycleHint } from "./cycle-hint.js"
import { divisionFocus, posedDivision } from "./division.js"
import { createHistory, drawGraph, recordHistory } from "./graph.js"
import { drawLegend } from "./legend.js"
import {
  createTraitHistory,
  drawObservatory,
  recordTraits,
} from "./observatory.js"
import { agentUnder, drawLabels } from "./tooltips.js"

/**
 * How chapter 2's soup looks: the world, with replicators, their births and deaths,
 * protocells, the names of things and the population graph on top, and the
 * observatory and the legend when they are open (`observatory.js`, `legend.js`), and
 * in still water the lesson of the hot-cold cycle (`cycle-hint.js`). It reads the
 * soup and never changes it.
 *
 * A soup founded on chapter 1's strand opens close on its first replicator, a copy
 * of that strand, and pulls back to the whole tank once play begins: the strand
 * built brick by brick is one of many in the soup.
 *
 * In a spotlight (`view/spotlight.js`) the camera closes in on what reached the goal
 * and plays it, with nothing else on top: a protocell's division (`division.js`).
 *
 * A tank smaller than the page is drawn zoomed in to fill it (`tankScale`); the
 * names, the graph, the panels and the brush keep their size on the page.
 */

const PULL_BACK_ZOOM = 6
const PULL_BACK_HOLD = 30 // ticks close up after play begins
const PULL_BACK_TICKS = 120 // ticks to pull back to the whole tank

let view

export function renderSoup(entity, ctx, api) {
  const { soup, founded, founder } = entity
  if (!soup) return
  const spotlight = spotlightOf(api)
  const brush = api.getEntity("brush")
  const pointer = spotlight ? null : brush.pointer
  const scale = tankScale(soup.params)
  const inTank = pointer && toTank(soup.params, pointer)
  const dragging = spotlight ? false : brush.dragging
  const started = performance.now()

  view = prepareView(view, soup, () => ({
    events: createEvents(),
    cells: createCellEvents(),
    history: createHistory(),
    traits: createTraitHistory(),
    hint: {},
  }))
  const ticks = Math.min(soup.tick - view.tick, 64)
  view.tick = soup.tick

  if (ticks > 0) noticeEvents(view.events, soup)
  if (ticks > 0) noticeCells(view.cells, soup)
  recordHistory(view.history, soup, dragging)
  recordTraits(view.traits, soup)

  const { shown, focus, zoom, closeness } = spotlight
    ? spotlightShot(soup, spotlight)
    : pullBackShot(soup, founded && founder, scale)
  const page = ctx.getTransform() // the book's, without the camera
  ctx.save()
  ctx.scale(scale, scale)
  if (closeness > 0) zoomOn(ctx, soup, focus, zoom, closeness)

  // lipids show where membranes can form: none below the threshold, full haze at a
  // membrane's worth; the book's fold shades the water, under the life, so the
  // middle of the tank stays as bright as the rest, and stays put on the page
  // whatever the camera does
  drawWorld(
    ctx,
    soup,
    view,
    ticks,
    { from: soup.params.lipidThreshold, to: soup.params.membraneLipids },
    () => {
      ctx.save()
      ctx.setTransform(page)
      drawGutter(ctx, { params: PAGE })
      ctx.restore()
    },
  )
  drawEffects(ctx, view.events)
  const agent = inTank ? agentUnder(soup, inTank) : -1
  drawCells(ctx, shown, inTank && agent < 0 ? cellUnder(soup, inTank) : -1)
  // the division being shown would flash where it ends up before it happens
  if (spotlight) view.cells.flashes.length = 0
  drawCellFlashes(ctx, view.cells)
  drawAgents(ctx, shown, agent)
  ctx.restore()
  // names and timers keep their size, so they wait for the camera to pull back
  if (closeness === 0) {
    drawSourceTimers(ctx, soup)
    drawLabels(ctx, soup, inTank)
  }

  const panelOpen = entity.observatory || entity.legend
  if (
    !spotlight &&
    showsCycleHint(soup, dragging, view.hint) &&
    closeness === 0 &&
    !panelOpen
  ) {
    drawCycleHint(ctx, soup, view.hint, scale)
  }
  if (!spotlight) {
    drawGraph(ctx, soup, view.history)
    if (entity.observatory) drawObservatory(ctx, soup, view.traits)
    if (entity.legend) drawLegend(ctx, soup, pointer)
  }
  if (pointer) drawBrush(ctx, soup, pointer, dragging, view.trail)

  drawStats.ms = drawStats.ms * 0.9 + (performance.now() - started) * 0.1
}

/**
 * The camera for a soup founded on chapter 1's strand: close on its first
 * replicator, pulling back once play begins; as close on the page whatever the
 * tank's `scale`.
 */
function pullBackShot(soup, isFounded, scale) {
  const closeness =
    isFounded && soup.agents.count
      ? 1 -
        Math.min(1, Math.max(0, soup.tick - PULL_BACK_HOLD) / PULL_BACK_TICKS)
      : 0
  return {
    shown: soup,
    focus: closeness > 0 ? agentPosition(soup, 0) : null,
    zoom: PULL_BACK_ZOOM / scale,
    closeness,
  }
}

/** The camera and the posed soup for a spotlight, or the soup as it is if there is nothing to pose. */
function spotlightShot(soup, spotlight) {
  const focus =
    spotlight.kind === "division" ? divisionFocus(soup, spotlight) : null
  if (!focus) return { shown: soup, focus: null, zoom: 1, closeness: 0 }
  const { closeness, act } = shotAt(spotlight)
  return {
    shown: posedDivision(soup, spotlight, act),
    focus,
    zoom: SPOTLIGHT_ZOOM,
    closeness,
  }
}
