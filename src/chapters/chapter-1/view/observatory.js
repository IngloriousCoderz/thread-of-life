import { t } from "../../../i18n.js"
import { BRICK_COLORS } from "../../../view/world-view.js"
import { GENOME_LENGTH, REGIONS, trait } from "../sim/genome.js"
import { isReplicator, PLAYER_CLAN } from "../sim/replicators.js"

/**
 * The observatory: a panel on the right, opened and closed with O or its button,
 * with one strip per trait of the player's line. Time runs left to right, from when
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
const PANEL = { width: 260, margin: 16, top: 140, bottom: 70 }
const HEADER = 30
const LABEL = 18 // a strip's name, above it
const GAP = 10
const PADDING = 10
const EDGE = 3 // the words for high and low, inside the strip's corners
const INSET = 4 // the band keeps clear of the strip's frame
const BAND_ALPHA = 0.3
const MEAN_WIDTH = 2
const BACKGROUND = "rgba(4, 10, 20, 0.92)"
const TITLE = "rgba(255, 240, 200, 1)"
const TEXT = "rgba(255, 255, 255, 0.85)"
const DIM = "rgba(255, 255, 255, 0.5)"
const FRAME = "rgba(255, 255, 255, 0.15)"
const TITLE_FONT = "bold 14px sans-serif"
const FONT = "12px sans-serif"
const SMALL_FONT = "10px sans-serif"
const RGB = BRICK_COLORS.map((hex) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(", "),
)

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
  const { params } = soup
  const names = shownTraits(soup)
  const left = params.width - PANEL.width - PANEL.margin
  const top = -params.depth + PANEL.top
  const height = params.depth - PANEL.top - PANEL.bottom
  const stripWidth = PANEL.width - 2 * PADDING
  const slot = (height - HEADER - PADDING) / names.length
  const stripHeight = slot - LABEL - GAP

  ctx.save()
  ctx.fillStyle = BACKGROUND
  ctx.fillRect(left, top, PANEL.width, height)

  ctx.textBaseline = "top"
  ctx.fillStyle = TITLE
  ctx.font = TITLE_FONT
  ctx.fillText(t("chapter-1.observatory.title"), left + PADDING, top + PADDING)

  names.forEach((name, index) => {
    const x = left + PADDING
    const labelTop = top + HEADER + index * slot
    const y = labelTop + LABEL
    ctx.font = FONT
    ctx.fillStyle = TEXT
    ctx.textAlign = "left"
    ctx.fillText(t(`chapter-1.observatory.${name}.name`), x, labelTop)

    ctx.strokeStyle = FRAME
    ctx.lineWidth = 1
    ctx.strokeRect(x, y, stripWidth, stripHeight)
    drawTrait(ctx, history, name, {
      x,
      y: y + INSET,
      width: stripWidth,
      height: stripHeight - 2 * INSET,
    })

    // what high and low mean, in words, at the strip's left edge
    ctx.font = SMALL_FONT
    ctx.fillStyle = DIM
    ctx.textBaseline = "top"
    ctx.fillText(t(`chapter-1.observatory.${name}.high`), x + EDGE, y + EDGE)
    ctx.textBaseline = "bottom"
    ctx.fillText(
      t(`chapter-1.observatory.${name}.low`),
      x + EDGE,
      y + stripHeight - EDGE,
    )
    ctx.textBaseline = "top"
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
  const color = RGB[REGIONS[name].symbol]

  // runs of samples with replicators, each drawn on its own
  const runs = []
  for (let column = first; column < HISTORY; column++) {
    if (Number.isNaN(means[column])) continue
    if (column === first || Number.isNaN(means[column - 1])) runs.push([])
    runs.at(-1).push(column)
  }

  ctx.fillStyle = `rgba(${color}, ${BAND_ALPHA})`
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

  ctx.strokeStyle = `rgb(${color})`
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
