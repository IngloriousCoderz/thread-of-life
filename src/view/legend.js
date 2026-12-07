import { wrapLines } from "@inglorious/renderer-2d/shapes/text.js"

import { t } from "../i18n.js"
import { fontOf, theme, withAlpha } from "./theme.js"
import { drawMineral, drawSource, paintLiquid } from "./world-view.js"

/**
 * The legend: a panel on the left, opened and closed with L or its button, saying
 * what each thing on screen is. Each chapter's view gives its entries, each with
 * the catalogue key of its text and how to draw its sample; the samples are drawn
 * by the same code that draws the soup, so the legend always looks like the tank.
 * Each row is as tall as its sample or its text, whichever is taller, so longer
 * languages still fit. It reads the soup and never changes it.
 */

const PANEL = { width: 300, margin: 16, top: 90 }
const HEADER = 36
const PADDING = 10
const ICON = 56 // the column of samples
const LINE = 16
const GAP = 6 // between entries
const ROW = 30 // a row's least height
const TITLE_SIZE = 18
const FONT_SIZE = 13
const SWATCH = { width: 40, height: 18 }
const MINERAL_RADIUS = 14
const SOURCE_STRENGTH = 1

/** A sample of liquid's height, for entries showing one. */
export const SWATCH_HEIGHT = SWATCH.height

/**
 * Draws the panel. `entries` are `{ key, draw, height }`: `key` the catalogue key of
 * its text, `draw(ctx, x, y, height, params)` its sample, centred on `x` in a row
 * from `y`, `height` the sample's (a row's least height if not given).
 */
export function drawLegend(ctx, { params }, entries) {
  const left = PANEL.margin
  const top = -params.depth + PANEL.top
  const textLeft = left + PADDING + ICON + PADDING
  const textWidth = PANEL.width - ICON - 3 * PADDING

  const { ink, waterEdge } = theme.drop
  ctx.save()
  const font = fontOf("text", FONT_SIZE)
  ctx.font = font
  const rows = entries.map((entry) => {
    const lines = wrapLines(ctx, t(entry.key), textWidth)
    const height = Math.max(entry.height ?? ROW, lines.length * LINE)
    return { entry, lines, height }
  })
  const height =
    HEADER + PADDING + rows.reduce((sum, row) => sum + row.height + GAP, 0)

  ctx.fillStyle = withAlpha(waterEdge, 0.92)
  ctx.fillRect(left, top, PANEL.width, height)

  ctx.textBaseline = "top"
  ctx.textAlign = "left"
  ctx.fillStyle = ink
  ctx.font = fontOf("display", TITLE_SIZE, { weight: 700 })
  ctx.fillText(t("legend.title"), left + PADDING, top + PADDING)

  let y = top + HEADER
  for (const { entry, lines, height: rowHeight } of rows) {
    ctx.save()
    entry.draw(ctx, left + PADDING + ICON / 2, y, rowHeight, params)
    ctx.restore()

    ctx.font = font
    ctx.fillStyle = withAlpha(ink, 0.85)
    ctx.textBaseline = "top"
    const textTop = y + (rowHeight - lines.length * LINE) / 2
    lines.forEach((line, index) =>
      ctx.fillText(line, textLeft, textTop + index * LINE),
    )
    y += rowHeight + GAP
  }
  ctx.restore()
}

/**
 * A sample of liquid, as the tank paints it (`liquid` as `paintLiquid` takes it),
 * fading into plain water at the edges; with `source`, a hot source in its middle.
 */
export function swatch(liquid, { source = false } = {}) {
  const color = liquidColor(liquid)
  const water = liquidColor({})
  return (ctx, x, y, height) => {
    const middle = y + height / 2
    const gradient = ctx.createRadialGradient(
      x,
      middle,
      0,
      x,
      middle,
      SWATCH.width / 2,
    )
    gradient.addColorStop(0, `rgb(${color})`)
    gradient.addColorStop(0.6, `rgb(${color})`)
    gradient.addColorStop(1, `rgb(${water})`)
    ctx.fillStyle = gradient
    ctx.fillRect(
      x - SWATCH.width / 2,
      middle - SWATCH.height / 2,
      SWATCH.width,
      SWATCH.height,
    )
    if (source) drawSource(ctx, x, -middle, SOURCE_STRENGTH)
  }
}

/** A sample of mineral surface: a small dashed circle, as the tank draws one. */
export function mineral(ctx, x, y, height) {
  drawMineral(ctx, x, -(y + height / 2), MINERAL_RADIUS)
}

function liquidColor(liquid) {
  const pixel = new Uint8ClampedArray(4)
  paintLiquid(pixel, 0, liquid)
  return Array.from(pixel.subarray(0, 3)).join(", ")
}
