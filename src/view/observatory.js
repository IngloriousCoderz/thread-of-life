import { t } from "../i18n.js"
import { PANEL_BUTTON } from "./card-view.js"
import { drawInsetRect, drawPage, PAGE_PADDING } from "./page.js"
import { fontOf, theme, withAlpha } from "./theme.js"
import { PAGE } from "./world-view.js"

/**
 * The observatory: a page of the book on the right (`page.js`), opened and closed
 * with O or its button, with one strip per trait of the player's line, each a strip
 * of the drop's dark water framed on the page. Time runs left to right, from when the
 * soup started (or the last 8 minutes at 1×) to now at the right edge; the trait's
 * value from low at the bottom to high at the top. A line is the line's average, and
 * a soft band around it how spread out the line is (a standard deviation either
 * side): a wide band is a varied line, which selection has something to work on; a
 * band that moves up or down is selection, or drift, at work.
 *
 * Each chapter's view says which traits its line has, how to read them from its
 * soup, and their words and colours. It reads the soup and never changes it.
 */

const SAMPLE_EVERY = 30 // ticks: one sample a second at 1×, as the population graph
const HISTORY = 480 // samples: 8 minutes at 1×
// down to just above its button, as the legend opens above its own; from `top` at
// most, under chapter 2's graph
const PANEL = { width: 280, top: 136, above: 8 }
const MAX_SLOT = 150 // a strip and its name, at most: one trait gets no tower
const HEADER = 34
const LABEL = 20 // a strip's name, above it
const GAP = 8
const PADDING = PAGE_PADDING
const EDGE = 3 // the words for high and low, inside the strip's corners
const INSET = 4 // the band keeps clear of the strip's frame
const BAND_ALPHA = 0.3
const MEAN_WIDTH = 2
const TITLE_SIZE = 20
const FONT_SIZE = 13
const SMALL_SIZE = 11

/** An empty history of the traits `names`. */
export function createTraitHistory(names) {
  const series = () =>
    Object.fromEntries(names.map((name) => [name, new Float32Array(HISTORY)]))
  return { names, samples: 0, nextTick: 0, means: series(), spreads: series() }
}

/**
 * Every second of soup time, at `tick`, the mean and the standard deviation of each
 * trait over the line, as the newest sample (NaN with none of the line left); past
 * `HISTORY` samples the oldest drops off. `collect(add)` calls `add(name, value)`
 * for each trait of each of the line's individuals, `value` from 0 to 1.
 */
export function recordTraits(history, tick, collect) {
  if (tick < history.nextTick) return
  history.nextTick = tick + SAMPLE_EVERY
  history.samples = Math.min(HISTORY, history.samples + 1)
  const last = HISTORY - 1

  const sums = {}
  for (const name of history.names)
    sums[name] = { total: 0, sum: 0, squares: 0 }
  collect((name, value) => {
    const sum = sums[name]
    sum.total++
    sum.sum += value
    sum.squares += value * value
  })

  for (const name of history.names) {
    const means = history.means[name]
    const spreads = history.spreads[name]
    means.copyWithin(0, 1)
    spreads.copyWithin(0, 1)
    const { total, sum, squares } = sums[name]
    const mean = total ? sum / total : Number.NaN
    means[last] = mean
    spreads[last] = total
      ? Math.sqrt(Math.max(0, squares / total - mean * mean))
      : Number.NaN
  }
}

/**
 * Draws the page: `title` its catalogue key, `strips` one per trait shown, each
 * `{ name, label, high, low, color }`, `label`, `high` and `low` catalogue keys
 * for the trait's name and what high and low mean.
 */
export function drawObservatory(ctx, history, { title, strips }) {
  const left = PAGE.width - PANEL.width - PANEL_BUTTON.margin
  const bottom = -(PANEL_BUTTON.margin + PANEL_BUTTON.height + PANEL.above)
  const room = PAGE.depth - PANEL.top + bottom
  const slot = Math.min(MAX_SLOT, (room - HEADER - 2 * PADDING) / strips.length)
  const height = HEADER + 2 * PADDING + slot * strips.length
  const top = bottom - height
  const stripWidth = PANEL.width - 2 * PADDING
  const stripHeight = slot - LABEL - GAP
  const { page, drop } = theme

  ctx.save()
  drawPage(ctx, left, top, PANEL.width, height)

  ctx.textBaseline = "top"
  ctx.fillStyle = page.ink
  ctx.font = fontOf("display", TITLE_SIZE, { weight: 700 })
  ctx.fillText(t(title), left + PADDING, top + PADDING)

  strips.forEach(({ name, label, high, low, color }, index) => {
    const x = left + PADDING
    const labelTop = top + PADDING + HEADER + index * slot
    const y = labelTop + LABEL
    ctx.font = fontOf("text", FONT_SIZE)
    ctx.fillStyle = page.ink
    ctx.textAlign = "left"
    ctx.textBaseline = "top"
    ctx.fillText(t(label), x, labelTop)

    drawInsetRect(ctx, x, y, stripWidth, stripHeight, () => {
      drawTrait(ctx, history, name, color, {
        x,
        y: y + INSET,
        width: stripWidth,
        height: stripHeight - 2 * INSET,
      })

      // what high and low mean, in words, at the strip's left edge
      ctx.font = fontOf("text", SMALL_SIZE, { italic: true })
      ctx.fillStyle = withAlpha(drop.ink, 0.6)
      ctx.textBaseline = "top"
      ctx.fillText(t(high), x + EDGE, y + EDGE)
      ctx.textBaseline = "bottom"
      ctx.fillText(t(low), x + EDGE, y + stripHeight - EDGE)
    })
  })
  ctx.restore()
}

/**
 * A trait over the samples so far, stretched across the strip: the band from a
 * standard deviation below the mean to one above, then the mean as a line on top.
 * A stretch without the line leaves a gap.
 */
function drawTrait(ctx, history, name, color, { x, y, width, height }) {
  const { samples } = history
  const means = history.means[name]
  const spreads = history.spreads[name]
  const first = HISTORY - samples
  const step = width / Math.max(1, samples - 1)
  const at = (column) => x + (samples > 1 ? (column - first) * step : width)
  const level = (value) => y + height - clamp01(value) * height

  // runs of samples with the line alive, each drawn on its own
  const runs = []
  for (let column = first; column < HISTORY; column++) {
    if (Number.isNaN(means[column])) continue
    if (column === first || Number.isNaN(means[column - 1])) runs.push([])
    runs.at(-1).push(column)
  }

  ctx.fillStyle = withAlpha(color, BAND_ALPHA)
  for (const run of runs) {
    ctx.beginPath()
    run.forEach((column, index) => {
      const point = [at(column), level(means[column] + spreads[column])]
      if (index) ctx.lineTo(...point)
      else ctx.moveTo(...point)
    })
    for (let index = run.length - 1; index >= 0; index--) {
      const column = run[index]
      ctx.lineTo(at(column), level(means[column] - spreads[column]))
    }
    ctx.closePath()
    ctx.fill()
  }

  ctx.strokeStyle = color
  ctx.lineWidth = MEAN_WIDTH
  ctx.lineJoin = "round"
  for (const run of runs) {
    ctx.beginPath()
    run.forEach((column, index) => {
      const point = [at(column), level(means[column])]
      if (index) ctx.lineTo(...point)
      else ctx.moveTo(...point)
    })
    if (run.length === 1)
      ctx.lineTo(at(run[0]) - MEAN_WIDTH, level(means[run[0]]))
    ctx.stroke()
  }
}

function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value
}
