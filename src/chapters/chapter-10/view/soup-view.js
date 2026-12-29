import { t } from "../../../i18n.js"
import { showsSystemCursor } from "../../../view/card-view.js"
import { drawGutter } from "../../../view/desk.js"
import { openingOf, spotlightOf } from "../../../view/spotlight.js"
import { drawPointer, drawWords } from "../../../view/words.js"
import {
  drawStats,
  drawWorld,
  PAGE,
  prepareView,
} from "../../../view/world-view.js"
import { throughCamera } from "../../chapter-7/sim/soup.js"
import { CHOOSING, familySize, heirUnder, playerIndex } from "../sim/eaters.js"
import { drawEaters, drawHand, drawHeirs, drawPrey } from "./eaters-view.js"
import {
  drawTogether,
  drawTree,
  FINALE_PHASES,
  finaleOf,
  finaleShot,
} from "./finale.js"
import { drawLegend } from "./legend.js"
import { drawFirstMeal, nucleusShot } from "./nucleus.js"

/**
 * How chapter 10's soup looks: the water close up, the camera following the player's
 * cell, the hand's gilt ring round it, its arc how near it is to dividing. When it
 * dies, the whole tank, with the family ringed in gold to go on with one of them.
 * Before the title card its opening (`nucleus.js`), at the goal the end of part 1
 * (`finale.js`), whose tree stays under the closing card. It reads the soup and never
 * changes it.
 */
const HINT_TICKS = 450 // the hint shows for the first 15 seconds
const FINALE_LENGTH = Object.values(FINALE_PHASES).reduce((a, b) => a + b)

let view

export function renderSoup(entity, ctx, api) {
  const { soup } = entity
  if (!soup) return
  const started = performance.now()
  const opening =
    openingOf(api)?.kind === "nucleus"
      ? nucleusShot(soup, openingOf(api))
      : null
  const finale = finaleAt(soup, api)
  const cutscene = opening ?? finale
  const brush = api.getEntity("brush")
  view = prepareView(view, soup)
  const ticks = Math.min(soup.tick - view.tick, 64)
  view.tick = soup.tick

  const page = ctx.getTransform() // the book's, without the camera
  ctx.save()
  const camera = cutscene?.camera ?? soup.camera
  ctx.translate(PAGE.width / 2, -PAGE.depth / 2)
  ctx.scale(camera.zoom, camera.zoom)
  ctx.translate(-camera.x, camera.z)
  drawWorld(ctx, soup, view, ticks, undefined, () => {
    ctx.save()
    ctx.setTransform(page)
    drawGutter(ctx, { params: PAGE })
    ctx.restore()
  })
  ctx.scale(1, -1) // the life, with z upwards
  const player = playerIndex(soup)
  const under =
    soup.state === CHOOSING && brush.pointer && !cutscene
      ? heirAt(soup, brush.pointer)
      : -1
  ctx.save()
  ctx.globalAlpha = finale?.others ?? 1
  if (!finale || finale.others > 0) {
    drawPrey(ctx, soup)
    drawEaters(ctx, soup, opening ?? undefined)
  }
  ctx.restore()
  if (opening) drawFirstMeal(ctx, soup, opening)
  if (finale) drawTogether(ctx, soup, finale)
  if (player >= 0 && (!cutscene || opening?.ring)) {
    drawHand(ctx, soup, player, opening?.ring ?? 1)
  }
  if (soup.state === CHOOSING && !cutscene) drawHeirs(ctx, soup, under)
  ctx.restore()
  if (finale) drawTree(ctx, finale)
  if (cutscene) return

  if (!entity.legend) drawText(ctx, soup, player)
  if (entity.legend) drawLegend(ctx, soup, brush.pointer)
  if (brush.pointer && !showsSystemCursor(api)) {
    drawPointer(ctx, brush.pointer, brush.dragging)
  }
  drawStats.ms = drawStats.ms * 0.9 + (performance.now() - started) * 0.1
}

/** The end of part 1, while it plays, and as it ended under the closing card. */
function finaleAt(soup, api) {
  const spotlight = spotlightOf(api)
  if (spotlight?.kind === "finale") return finaleShot(soup, spotlight)
  if (api.getEntity("game").state !== "complete") return null
  const ended = finaleOf(soup)
  return ended && finaleShot(soup, { ...ended, time: FINALE_LENGTH })
}

function heirAt(soup, pointer) {
  const { x, z } = throughCamera(soup, pointer)
  return heirUnder(soup, x, z)
}

/** What to do at first; and once the player's cell has died, what happened. */
function drawText(ctx, soup, player) {
  if (soup.state === CHOOSING && familySize(soup) > 0) {
    const { cause } = soup.death
    drawWords(
      ctx,
      [t(`chapter-10.death.${cause}`), t("chapter-10.death.choose")],
      true,
    )
  } else if (player >= 0 && soup.tick < HINT_TICKS) {
    drawWords(ctx, [t("chapter-10.hint")], false)
  }
}
