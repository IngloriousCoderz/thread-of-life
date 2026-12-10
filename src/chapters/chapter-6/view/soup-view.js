import { zoomOn } from "@inglorious/renderer-2d/zoom.js"

import { t } from "../../../i18n.js"
import { showsSystemCursor } from "../../../view/card-view.js"
import { drawGutter } from "../../../view/desk.js"
import { drawSourceTimers } from "../../../view/labels.js"
import { openingOf, spotlightOf } from "../../../view/spotlight.js"
import { fontOf, theme, withAlpha } from "../../../view/theme.js"
import {
  createMotes,
  drawBrush,
  drawFieldMotes,
  drawStats,
  drawWorld,
  PAGE,
  prepareView,
  tankScale,
  toTank,
  updateFieldMotes,
} from "../../../view/world-view.js"
import { colonyCells, inColony, isFree } from "../sim/metrics.js"
import { cellUnder, drawCells } from "./cells-view.js"
import { chromosomeShot, drawChromosome } from "./chromosome.js"
import { colonyDivisionShot } from "./division.js"
import { drawLegend } from "./legend.js"
import {
  createTraitHistory,
  drawObservatory,
  recordTraits,
} from "./observatory.js"

/**
 * How chapter 6's soup looks: the world, the seep and its hydrogen as grey motes
 * (as the bricks are coloured ones); the cells
 * (`cells-view.js`), and over them what the player needs to read it: a hint at the
 * bottom, a tip over the cell under the pointer (its pumps, whether they are
 * enough out there, its store), and the legend and the observatory when open (`legend.js`, `observatory.js`). Its opening
 * (`chromosome.js`) and its spotlight (`division.js`, a cell of the colony dividing)
 * play over the paused soup. It reads the soup and never changes it.
 */

const TAU = Math.PI * 2
const GAS_MOTES = 900
const SEEP = { radius: 5, alpha: 0.7 }
const OTHERS_DIMMED = 0.8 // how much the opening fades the cells but the founder
const HINT = { size: 15, bottom: 64 } // above the panels' buttons
const TIP = { size: 13, line: 17, lift: 16, padding: 8 }

let view

export function renderSoup(entity, ctx, api) {
  const { soup } = entity
  if (!soup) return
  const opening = openingOf(api)?.kind === "chromosome" ? openingOf(api) : null
  const spotlight =
    spotlightOf(api)?.kind === "division" ? spotlightOf(api) : null
  const cutscene = opening || spotlight
  const brush = api.getEntity("brush")
  const pointer = cutscene ? null : brush.pointer
  const scale = tankScale(soup.params)
  const started = performance.now()

  view = prepareView(view, soup, () => ({
    traits: createTraitHistory(),
    gas: createMotes(GAS_MOTES),
  }))
  const ticks = Math.min(soup.tick - view.tick, 64)
  view.tick = soup.tick
  recordTraits(view.traits, soup)

  const inTank = pointer && toTank(soup.params, pointer)
  const under =
    inTank && !brush.dragging ? cellUnder(soup, inTank[0], inTank[2]) : -1
  const still = { closeness: 0, hidden: -1 }
  const shot = opening
    ? chromosomeShot(soup, opening, scale)
    : spotlight
      ? (colonyDivisionShot(soup, spotlight, scale) ?? still)
      : still

  const page = ctx.getTransform()
  ctx.save()
  ctx.scale(scale, scale)
  if (shot.closeness > 0)
    zoomOn(
      ctx,
      [soup.params.width, soup.params.depth],
      shot.focus,
      shot.zoom,
      shot.closeness,
    )
  drawWorld(ctx, soup, view, ticks, undefined, () => {
    ctx.save()
    ctx.setTransform(page)
    drawGutter(ctx, { params: PAGE })
    ctx.restore()
  })
  drawSeeps(ctx, soup)
  if (ticks > 0)
    updateFieldMotes(view.gas, soup, soup.hydrogen.field, ticks, Math.random)
  drawFieldMotes(ctx, view.gas, theme.drop.hydrogen)
  // the life, in the tank's units with z upwards
  ctx.scale(1, -1)
  // in the opening, the founder stands out of the crowd
  ctx.save()
  if (opening) ctx.globalAlpha = 1 - OTHERS_DIMMED * shot.closeness
  drawCells(ctx, shot.shown ?? soup, under, shot.hidden ?? -1)
  ctx.restore()
  if (opening) drawChromosome(ctx, soup, opening, shot)
  ctx.restore()
  if (cutscene) return

  drawSourceTimers(ctx, soup)
  const panelOpen = entity.observatory || entity.legend
  if (!panelOpen) drawHint(ctx, soup)
  if (under >= 0 && !panelOpen) drawTip(ctx, soup, under, scale)
  if (entity.observatory) drawObservatory(ctx, view.traits)
  if (entity.legend) drawLegend(ctx, soup, pointer)
  if (pointer && !showsSystemCursor(api)) {
    drawBrush(ctx, soup, pointer, brush.dragging, view.trail)
  }
  drawStats.ms = drawStats.ms * 0.9 + (performance.now() - started) * 0.1
}

/** Each seep: a dim grey spot, cool where a source glows. */
function drawSeeps(ctx, { hydrogen }) {
  ctx.save()
  ctx.fillStyle = withAlpha(theme.drop.hydrogen, SEEP.alpha)
  for (const { x, z } of hydrogen.seeps) {
    ctx.beginPath()
    ctx.arc(x, -z, SEEP.radius, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

function drawHint(ctx, soup) {
  const { cells } = soup
  let free = 0
  for (let index = 0; index < cells.count && !free; index++)
    free += isFree(soup, index)
  const dead = !soup.environment.sources.length
  const key =
    colonyCells(soup) > 0
      ? "colony"
      : dead
        ? "dead"
        : free > 0
          ? "carry"
          : "wait"
  ctx.save()
  ctx.font = fontOf("text", HINT.size)
  ctx.textAlign = "center"
  ctx.fillStyle = withAlpha(theme.drop.ink, 0.85)
  ctx.shadowColor = theme.drop.waterEdge
  ctx.shadowBlur = 6
  ctx.fillText(t(`chapter-6.hint.${key}`), PAGE.width / 2, -HINT.bottom)
  ctx.restore()
}

/** Over the cell under the pointer: its pumps, whether they feed it, and its store. */
function drawTip(ctx, soup, index, scale) {
  const { cells } = soup
  const pump = Math.round(cells.pump[index] * 6)
  const store = Math.round(
    Math.min(1, Math.max(0, cells.store[index] / cells.need[index])) * 100,
  )
  const state = inColony(soup, index)
    ? "colony"
    : cells.fed[index] >= soup.params.upkeep
      ? "fed"
      : isFree(soup, index)
        ? "enough"
        : "none"
  const lines = [
    t(`chapter-6.tip.${state}`, { pump }),
    store >= 100
      ? t("chapter-6.tip.full")
      : t("chapter-6.tip.store", { store }),
  ]
  const pointed = cells.x[index] * scale
  const y =
    -cells.z[index] * scale - (soup.params.cellRadius + TIP.lift) * scale
  ctx.save()
  ctx.font = fontOf("text", TIP.size)
  ctx.textAlign = "center"
  // on a dark box, so it reads over the crowd
  const width = Math.max(...lines.map((line) => ctx.measureText(line).width))
  // kept on the page
  const half = width / 2 + TIP.padding
  const x = Math.min(PAGE.width - half, Math.max(half, pointed))
  const top = y - lines.length * TIP.line - TIP.padding / 2
  ctx.fillStyle = withAlpha(theme.drop.waterEdge, 0.85)
  ctx.fillRect(
    x - width / 2 - TIP.padding,
    top,
    width + 2 * TIP.padding,
    lines.length * TIP.line + TIP.padding,
  )
  ctx.fillStyle = withAlpha(theme.drop.ink, 0.95)
  lines.forEach((line, row) => {
    ctx.fillText(line, x, y - (lines.length - 1 - row) * TIP.line)
  })
  ctx.restore()
}
