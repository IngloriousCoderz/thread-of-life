import { drawGutter } from "../../../view/desk.js"
import { drawPlaceLabels, placeLabels } from "../../../view/labels.js"
import {
  drawBrush,
  drawStats,
  drawWorld,
  prepareView,
} from "../../../view/world-view.js"
import { drawHint, showsHint } from "./drag-hint.js"
import { drawLegend } from "./legend.js"
import { drawStrands } from "./strands-view.js"

/**
 * How chapter 1's soup looks: the world, with every brick as a dot in its colour and
 * strands as supple chains of bricks bonded together, the longest one ringed, and
 * the drag hint until the player first drags (`drag-hint.js`), and the legend when it
 * is open (`legend.js`). The goal is not shown: it is on the title card and in the
 * menu. It reads the soup and never changes it.
 */

let view

export function renderSoup(entity, ctx, api) {
  const { soup } = entity
  const { pointer, dragging } = api.getEntity("brush")
  if (!soup) return
  const started = performance.now()

  view = prepareView(view, soup, () => ({ hint: {} }))
  const ticks = Math.min(soup.tick - view.tick, 64)
  view.tick = soup.tick

  // the book's fold shades the water, under the strands, so they stay bright
  drawWorld(ctx, soup, view, ticks, undefined, () => drawGutter(ctx, soup))
  drawStrands(ctx, soup)
  drawPlaceLabels(ctx, soup, placeLabels(soup), pointer)
  if (showsHint(soup, dragging)) drawHint(ctx, soup, view.hint)
  if (entity.legend) drawLegend(ctx, soup, pointer)
  if (pointer) drawBrush(ctx, soup, pointer, dragging, view.trail)

  drawStats.ms = drawStats.ms * 0.9 + (performance.now() - started) * 0.1
}
