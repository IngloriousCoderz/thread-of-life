import { zoomOn } from "@inglorious/renderer-2d/zoom.js"

import { showsSystemCursor } from "../../../view/card-view.js"
import { drawGutter } from "../../../view/desk.js"
import { drawPlaceLabels, placeLabels } from "../../../view/labels.js"
import { shotAt, SPOTLIGHT_ZOOM, spotlightOf } from "../../../view/spotlight.js"
import {
  drawBrush,
  drawStats,
  drawWorld,
  PAGE,
  prepareView,
} from "../../../view/world-view.js"
import { copyFocus, drawCopy } from "./copy.js"
import { drawHint, showsHint } from "./drag-hint.js"
import { drawLegend } from "./legend.js"
import { drawStrands } from "./strands-view.js"

/**
 * How chapter 1's soup looks: the world, with every brick as a dot in its colour and
 * strands as supple chains of bricks bonded together, the longest one ringed, and
 * the drag hint until the player first drags (`drag-hint.js`), and the legend when it
 * is open (`legend.js`). The goal is not shown: it is on the title card and in the
 * menu. It reads the soup and never changes it.
 *
 * In the spotlight, once the goal is reached, the camera closes in on the strand that
 * reached it and shows it copying itself (`copy.js`), with nothing else on top.
 */

let view

export function renderSoup(entity, ctx, api) {
  const { soup } = entity
  const spotlight = spotlightOf(api)
  const brush = api.getEntity("brush")
  const pointer = spotlight ? null : brush.pointer
  const dragging = spotlight ? false : brush.dragging
  if (!soup) return
  const started = performance.now()

  view = prepareView(view, soup, () => ({ hint: {} }))
  const ticks = Math.min(soup.tick - view.tick, 64)
  view.tick = soup.tick

  const { closeness, act } = spotlight ? shotAt(spotlight) : NO_SHOT
  const page = ctx.getTransform() // the book's, without the camera
  ctx.save()
  if (closeness > 0) {
    zoomOn(
      ctx,
      [soup.params.width, soup.params.depth],
      copyFocus(soup, spotlight),
      SPOTLIGHT_ZOOM,
      closeness,
    )
  }
  // the book's fold shades the water, under the strands, so they stay bright, and
  // stays put on the page whatever the camera does
  drawWorld(ctx, soup, view, ticks, undefined, () => {
    ctx.save()
    ctx.setTransform(page)
    drawGutter(ctx, { params: PAGE })
    ctx.restore()
  })
  drawStrands(ctx, soup, spotlight ? -1 : undefined)
  if (spotlight) drawCopy(ctx, soup, spotlight, act)
  ctx.restore()

  if (!spotlight) {
    drawPlaceLabels(ctx, soup, placeLabels(soup), pointer)
    if (showsHint(soup, dragging)) drawHint(ctx, soup, view.hint)
    if (entity.legend) drawLegend(ctx, soup, pointer)
  }
  if (pointer && !showsSystemCursor(api)) {
    drawBrush(ctx, soup, pointer, dragging, view.trail)
  }

  drawStats.ms = drawStats.ms * 0.9 + (performance.now() - started) * 0.1
}

const NO_SHOT = { closeness: 0, act: 0 }
