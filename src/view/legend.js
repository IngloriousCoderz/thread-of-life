import { t } from "../i18n.js"
import { PANEL_BUTTON } from "./card-view.js"
import { drawLines, drawTip, layOut, pointerFrom } from "./glossary.js"
import { drawInset, drawPage, PAGE_PADDING } from "./page.js"
import { fontOf, theme } from "./theme.js"
import { drawMineral, drawSource, PAGE, paintLiquid } from "./world-view.js"

/**
 * The legend: a page of the book opening upwards from its button at the bottom
 * left, like a menu (`page.js`), opened and closed with L or the button, saying what each thing on screen is. Each chapter's view gives its
 * entries, each with the catalogue key of its text and how to draw its sample; the
 * samples are drawn by the same code that draws the soup, each seen through a little
 * round eyepiece, so the legend always looks like the tank. Each row is as tall as
 * its eyepiece or its text, whichever is taller, so longer languages still fit. Words
 * marked in an entry open their definition under the pointer (`glossary.js`). It
 * reads the soup and never changes it.
 */

const PANEL = { width: 380, above: 8 } // `above` its button
const HEADER = 32 // the title, above the first row
const INSET = 15 // an eyepiece's radius
const GAP = 12 // between the eyepiece and the text
const LINE = 16
const ROW_GAP = 8 // between entries
const ROW = 2 * INSET // a row's least height
const TITLE_SIZE = 20
const FONT_SIZE = 13
const MINERAL_RADIUS = 11
const SOURCE_STRENGTH = 1

/**
 * Draws the page. `entries` are `{ key, draw }`: `key` the catalogue key of its
 * text, `draw(ctx, x, y, height, params)` its sample, centred on `x` and on the
 * middle of a row from `y`, `height` tall, clipped to its eyepiece. `pointer` is the
 * brush's, in the world, or null.
 */
export function drawLegend(ctx, { params }, entries, pointer) {
  const left = PANEL_BUTTON.margin
  const bottom = -(PANEL_BUTTON.margin + PANEL_BUTTON.height + PANEL.above)
  const insetX = left + PAGE_PADDING + INSET
  const textLeft = insetX + INSET + GAP
  const textWidth = left + PANEL.width - PAGE_PADDING - textLeft
  const { page } = theme

  ctx.save()
  const font = fontOf("text", FONT_SIZE)
  ctx.font = font
  const rows = entries.map((entry) => {
    const lines = layOut(ctx, t(entry.key), textWidth)
    return { entry, lines, height: Math.max(ROW, lines.length * LINE) }
  })
  const height =
    HEADER +
    2 * PAGE_PADDING +
    rows.reduce((sum, row) => sum + row.height + ROW_GAP, 0) -
    ROW_GAP
  const top = bottom - height

  drawPage(ctx, left, top, PANEL.width, height)

  ctx.textBaseline = "top"
  ctx.textAlign = "left"
  ctx.fillStyle = page.ink
  ctx.font = fontOf("display", TITLE_SIZE, { weight: 700 })
  ctx.fillText(t("legend.title"), left + PAGE_PADDING, top + PAGE_PADDING)

  const local = pointerFrom(pointer)
  let hovered = null
  let y = top + PAGE_PADDING + HEADER
  for (const { entry, lines, height: rowHeight } of rows) {
    drawInset(ctx, insetX, y + rowHeight / 2, INSET, () =>
      entry.draw(ctx, insetX, y, rowHeight, params),
    )

    ctx.font = font
    ctx.fillStyle = page.ink
    ctx.textBaseline = "top"
    const textTop = y + (rowHeight - lines.length * LINE) / 2
    hovered =
      drawLines(ctx, lines, {
        x: textLeft,
        y: textTop,
        line: LINE,
        align: "left",
        pointer: local,
      }) ?? hovered
    y += rowHeight + ROW_GAP
  }
  if (hovered) {
    drawTip(ctx, hovered, [0, -PAGE.depth, PAGE.width, 0])
  }
  ctx.restore()
}

/**
 * A sample of liquid filling its eyepiece, as the tank paints it (`liquid` as
 * `paintLiquid` takes it), fading into plain water at the edge; with `source`, a hot
 * source in its middle.
 */
export function swatch(liquid, { source = false } = {}) {
  return (ctx, x, y, height) => {
    const middle = y + height / 2
    const gradient = ctx.createRadialGradient(x, middle, 0, x, middle, INSET)
    gradient.addColorStop(0, `rgb(${liquidColor(liquid)})`)
    gradient.addColorStop(0.5, `rgb(${liquidColor(liquid)})`)
    gradient.addColorStop(1, `rgb(${liquidColor({})})`)
    ctx.fillStyle = gradient
    ctx.fillRect(x - INSET, middle - INSET, 2 * INSET, 2 * INSET)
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
