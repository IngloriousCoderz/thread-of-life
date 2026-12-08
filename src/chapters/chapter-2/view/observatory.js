import { t } from "../../../i18n.js"
import { PANEL_BUTTON } from "../../../view/card-view.js"
import { drawInsetRect, drawPage, PAGE_PADDING } from "../../../view/page.js"
import { fontOf, theme, withAlpha } from "../../../view/theme.js"
import { PAGE } from "../../../view/world-view.js"
import { GENOME_LENGTH, REGIONS, trait } from "../sim/genome.js"
import { isReplicator, PLAYER_CLAN } from "../sim/replicators.js"

/**
 * The observatory: a page of the book on the right (`view/page.js`), opened and
 * closed with O or its button, with one strip per trait of the player's line, each a
 * strip of the drop's dark water framed on the page. Time runs left to right, from when
 * the soup started (or the last 8 minutes at 1×) to now at the right edge; the
 * trait's value from low at the bottom to high at the top. A line is the line's
 * average, and a soft band around it how spread out the line is (a standard deviation
 * either side): a wide band is a varied line, which selection has something to work
 * on; a band that moves up or down is selection, or drift, at work. Each strip is in
 * the colour of its trait's symbol, as the strands' segments are.
 *
 * Affinity for lipids shows only in a tank with lipids, where it matters. Parasites
 * are left out: they do not count as the line's replicators. It reads the soup and
 * never changes it.
 */

const SAMPLE_EVERY = 30 // ticks: one sample a second at 1×, as the population graph
const HISTORY = 480 // samples: 8 minutes at 1×
const ALL_TRAITS = ["speed", "fidelity", "stability", "affinity"]
const WITHOUT_LIPIDS = ["speed", "fidelity", "stability"]
// under the graph, down to just above its button, as the legend opens above its own
const PANEL = { width: 280, top: 136, above: 8 }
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

export function createTraitHistory() {
  const series = () =>
    Object.fromEntries(
      ALL_TRAITS.map((name) => [name, new Float32Array(HISTORY)]),
    )
  return { samples: 0, nextTick: 0, means: series(), spreads: series() }
}

/** The traits worth showing in this soup: affinity for lipids only where there are lipids. */
export function shownTraits({ environment }) {
  return environment.lipidZones.length ? ALL_TRAITS : WITHOUT_LIPIDS
}

/**
 * Every second of soup time, the mean and the standard deviation of each trait over
 * the line's replicators, as the newest sample (NaN with none left); past `HISTORY`
 * samples the oldest drops off.
 */
export function recordTraits(history, { agents, tick }) {
  if (tick < history.nextTick) return
  history.nextTick = tick + SAMPLE_EVERY
  history.samples = Math.min(HISTORY, history.samples + 1)
  const last = HISTORY - 1

  for (const name of ALL_TRAITS) {
    const means = history.means[name]
    const spreads = history.spreads[name]
    means.copyWithin(0, 1)
    spreads.copyWithin(0, 1)

    let total = 0
    let sum = 0
    let squares = 0
    for (let agent = 0; agent < agents.count; agent++) {
      if (agents.clan[agent] !== PLAYER_CLAN) continue
      if (!isReplicator(agents, agent)) continue
      const value = trait(agents.genomes, agent * GENOME_LENGTH, REGIONS[name])
      total++
      sum += value
      squares += value * value
    }
    const mean = total ? sum / total : Number.NaN
    means[last] = mean
    spreads[last] = total
      ? Math.sqrt(Math.max(0, squares / total - mean * mean))
      : Number.NaN
  }
}

export function drawObservatory(ctx, soup, history) {
  const names = shownTraits(soup)
  const left = PAGE.width - PANEL.width - PANEL_BUTTON.margin
  const top = -PAGE.depth + PANEL.top
  const bottom = PANEL_BUTTON.margin + PANEL_BUTTON.height + PANEL.above
  const height = PAGE.depth - PANEL.top - bottom
  const stripWidth = PANEL.width - 2 * PADDING
  const slot = (height - HEADER - 2 * PADDING) / names.length
  const stripHeight = slot - LABEL - GAP
  const { page, drop } = theme

  ctx.save()
  drawPage(ctx, left, top, PANEL.width, height)

  ctx.textBaseline = "top"
  ctx.fillStyle = page.ink
  ctx.font = fontOf("display", TITLE_SIZE, { weight: 700 })
  ctx.fillText(t("chapter-2.observatory.title"), left + PADDING, top + PADDING)

  names.forEach((name, index) => {
    const x = left + PADDING
    const labelTop = top + PADDING + HEADER + index * slot
    const y = labelTop + LABEL
    ctx.font = fontOf("text", FONT_SIZE)
    ctx.fillStyle = page.ink
    ctx.textAlign = "left"
    ctx.textBaseline = "top"
    ctx.fillText(t(`chapter-2.observatory.${name}.name`), x, labelTop)

    drawInsetRect(ctx, x, y, stripWidth, stripHeight, () => {
      drawTrait(ctx, history, name, {
        x,
        y: y + INSET,
        width: stripWidth,
        height: stripHeight - 2 * INSET,
      })

      // what high and low mean, in words, at the strip's left edge
      ctx.font = fontOf("text", SMALL_SIZE, { italic: true })
      ctx.fillStyle = withAlpha(drop.ink, 0.6)
      ctx.textBaseline = "top"
      ctx.fillText(t(`chapter-2.observatory.${name}.high`), x + EDGE, y + EDGE)
      ctx.textBaseline = "bottom"
      ctx.fillText(
        t(`chapter-2.observatory.${name}.low`),
        x + EDGE,
        y + stripHeight - EDGE,
      )
    })
  })
  ctx.restore()
}

/**
 * A trait over the samples so far, stretched across the strip: the band from a
 * standard deviation below the mean to one above, then the mean as a line on top.
 * A stretch without replicators leaves a gap.
 */
function drawTrait(ctx, history, name, { x, y, width, height }) {
  const { samples } = history
  const means = history.means[name]
  const spreads = history.spreads[name]
  const first = HISTORY - samples
  const step = width / Math.max(1, samples - 1)
  const at = (column) => x + (samples > 1 ? (column - first) * step : width)
  const level = (value) => y + height - clamp01(value) * height
  const color = theme.drop.bricks[REGIONS[name].symbol]

  // runs of samples with replicators, each drawn on its own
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
