import { zoomOn } from "@inglorious/renderer-2d/zoom.js"

import { showsSystemCursor } from "../../../view/card-view.js"
import { drawGutter } from "../../../view/desk.js"
import { drawSourceTimers } from "../../../view/labels.js"
import {
  openingOf,
  shotAt,
  SPOTLIGHT_ZOOM,
  spotlightOf,
} from "../../../view/spotlight.js"
import {
  drawBrush,
  drawStats,
  drawWorld,
  PAGE,
  prepareView,
  tankScale,
  toTank,
} from "../../../view/world-view.js"
import {
  createEvents,
  drawAgents,
  drawEffects,
  noticeEvents,
} from "./agents-view.js"
import { birthShot, drawBirth } from "./birth.js"
import {
  cellUnder,
  createCellEvents,
  drawCellFlashes,
  drawCells,
  noticeCells,
} from "./cells-view.js"
import { countdownShot, drawCountdown } from "./countdown.js"
import { drawCycleHint, showsCycleHint } from "./cycle-hint.js"
import { divisionFocus, posedDivision } from "./division.js"
import { drawFounding, foundingShot } from "./founding.js"
import { createHistory, drawGraph, recordHistory } from "./graph.js"
import { drawHealthy, healthyShot } from "./healthy.js"
import { drawLegend } from "./legend.js"
import { drawNewHome, newHomeShot } from "./new-home.js"
import {
  createTraitHistory,
  drawObservatory,
  recordTraits,
} from "./observatory.js"
import { drawParasiteBirth, parasiteShot } from "./parasite-birth.js"
import { agentUnder, drawLabels } from "./tooltips.js"

/**
 * How chapter 2's soup looks: the world, with replicators, their births and deaths,
 * protocells, the names of things and the population graph on top, and the
 * observatory and the legend when they are open (`observatory.js`, `legend.js`), and
 * in still water the lesson of the hot-cold cycle (`cycle-hint.js`). It reads the
 * soup and never changes it.
 *
 * Before a chapter's title card, its opening, by `kind`: chapter 2's (`founding.js`),
 * chapter 1's strand, brick by brick, becoming the soup's first replicator, a copy
 * of it; chapter 3's (`countdown.js`), the home source's countdown ring running
 * down; chapter 5's (`parasite-birth.js`), a copy dropping its
 * replicase, a parasite. Each ends with the camera pulling back to the whole tank.
 *
 * In a spotlight (`view/spotlight.js`) the camera closes in on what reached the goal
 * and plays it, with nothing else on top, by `kind`: chapter 2's 100th copy born
 * (`birth.js`), chapter 3's dead source and the line's new home (`new-home.js`),
 * chapter 4's protocell division (`division.js`), chapter 5's healthy protocells
 * lit one by one (`healthy.js`).
 *
 * A tank smaller than the page is drawn zoomed in to fill it (`tankScale`); the
 * names, the graph, the panels and the brush keep their size on the page.
 */

let view

export function renderSoup(entity, ctx, api) {
  const { soup } = entity
  if (!soup) return
  const spotlight = SPOTLIGHTS[spotlightOf(api)?.kind] ? spotlightOf(api) : null
  const opening = OPENINGS[openingOf(api)?.kind] ? openingOf(api) : null
  const cutscene = spotlight || opening
  const brush = api.getEntity("brush")
  const pointer = cutscene ? null : brush.pointer
  const scale = tankScale(soup.params)
  const inTank = pointer && toTank(soup.params, pointer)
  const dragging = cutscene ? false : brush.dragging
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

  const shot = spotlight
    ? (SPOTLIGHTS[spotlight.kind].shot(soup, spotlight, scale) ??
      wholeTank(soup))
    : opening
      ? OPENINGS[opening.kind].shot(soup, opening, scale)
      : wholeTank(soup)
  const { focus, zoom, closeness } = shot
  const shown = shot.shown ?? soup
  const world = shot.world ?? soup
  const page = ctx.getTransform() // the book's, without the camera
  ctx.save()
  ctx.scale(scale, scale)
  if (closeness > 0)
    zoomOn(ctx, [soup.params.width, soup.params.depth], focus, zoom, closeness)

  // lipids show where membranes can form: none below the threshold, full haze at a
  // membrane's worth; the book's fold shades the water, under the life, so the
  // middle of the tank stays as bright as the rest, and stays put on the page
  // whatever the camera does
  drawWorld(
    ctx,
    world,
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
  ctx.save()
  ctx.globalAlpha = shot.crowd ?? 1
  drawCells(ctx, shown, inTank && agent < 0 ? cellUnder(soup, inTank) : -1)
  // the division being shown would flash where it ends up before it happens
  if (spotlight) view.cells.flashes.length = 0
  drawCellFlashes(ctx, view.cells)
  drawAgents(ctx, shown, agent)
  ctx.restore()
  if (opening) OPENINGS[opening.kind].draw(ctx, soup, opening, shot)
  if (spotlight && shot.closeness > 0)
    SPOTLIGHTS[spotlight.kind].draw?.(ctx, soup, spotlight, shot)
  ctx.restore()
  // names and timers keep their size, so they wait for the camera to pull back
  if (closeness === 0) {
    drawSourceTimers(ctx, soup)
    drawLabels(ctx, soup, inTank)
  }

  const panelOpen = entity.observatory || entity.legend
  if (
    !cutscene &&
    showsCycleHint(soup, dragging, view.hint) &&
    closeness === 0 &&
    !panelOpen
  ) {
    drawCycleHint(ctx, soup, view.hint, scale)
  }
  if (!cutscene) {
    drawGraph(ctx, soup, view.history)
    if (entity.observatory) drawObservatory(ctx, soup, view.traits)
    if (entity.legend) drawLegend(ctx, soup, pointer)
  }
  if (pointer && !showsSystemCursor(api)) {
    drawBrush(ctx, soup, pointer, dragging, view.trail)
  }

  drawStats.ms = drawStats.ms * 0.9 + (performance.now() - started) * 0.1
}

/** Each opening's camera and pose (`shot`), and what it draws over the soup. */
const OPENINGS = {
  founding: { shot: foundingShot, draw: drawFounding },
  countdown: { shot: countdownShot, draw: drawCountdown },
  parasite: { shot: parasiteShot, draw: drawParasiteBirth },
}

/** The camera on the whole tank, the soup as it is. */
function wholeTank(soup) {
  return { shown: soup, focus: null, zoom: 1, closeness: 0 }
}

/** Each spotlight's camera and pose (`shot`, null with nothing to show), and what it draws over the soup. */
const SPOTLIGHTS = {
  birth: { shot: birthShot, draw: drawBirth },
  newHome: { shot: newHomeShot, draw: drawNewHome },
  division: { shot: divisionShot },
  healthy: { shot: healthyShot, draw: drawHealthy },
}

/** The camera and the posed soup for a protocell's division; null if a half is gone. */
function divisionShot(soup, spotlight) {
  const focus = divisionFocus(soup, spotlight)
  if (!focus) return null
  const { closeness, act } = shotAt(spotlight)
  return {
    shown: posedDivision(soup, spotlight, act),
    focus,
    zoom: SPOTLIGHT_ZOOM,
    closeness,
  }
}
