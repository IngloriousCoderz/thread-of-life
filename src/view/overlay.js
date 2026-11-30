import { isFading } from "../sim/environment.js"
import { countClan, PLAYER_CLAN } from "../sim/replicators.js"
import { agentState, describeAgent, RIVAL } from "./agents-view.js"
import { cellUnder, describeCell } from "./cells-view.js"

/**
 * What is drawn over the soup to make it readable: a small graph of the population,
 * shaded where the player was stirring, and the names of things, shown for the first
 * seconds and then whenever the pointer is over them.
 */

const SAMPLE_EVERY = 30 // ticks: one sample a second at 1×
const HISTORY = 240
const GRAPH = { width: 180, height: 64, margin: 16 }
const LABEL_HEIGHT = 18
const INTRO_TICKS = 600 // names stay up for the first 20 seconds at 1×
const HOVER_REACH = 10
const FONT = "12px sans-serif"

export function createHistory() {
  return {
    counts: [],
    rivals: [],
    cells: 0,
    stirred: [],
    nextTick: 0,
    stirring: false,
  }
}

/** Takes a population sample every second of soup time, noting if anyone stirred. */
export function recordHistory(history, soup, stirring) {
  history.stirring ||= stirring
  if (soup.tick < history.nextTick) return
  const own = countClan(soup.agents)
  history.counts.push(own)
  history.rivals.push(soup.agents.count - own)
  history.cells = soup.cells.count
  history.stirred.push(history.stirring)
  history.stirring = false
  history.nextTick = soup.tick + SAMPLE_EVERY
  if (history.counts.length > HISTORY) {
    history.counts.shift()
    history.rivals.shift()
    history.stirred.shift()
  }
}

export function drawGraph(ctx, { params }, history) {
  const { width, height, margin } = GRAPH
  const left = params.width - width - margin
  const top = -params.depth + margin
  const { counts, rivals, stirred } = history
  const peak = Math.max(10, ...counts, ...rivals) * 1.15
  const step = width / (HISTORY - 1)
  const plotTop = top + LABEL_HEIGHT
  const plotHeight = height - LABEL_HEIGHT

  ctx.save()
  ctx.fillStyle = "rgba(4, 10, 20, 0.6)"
  ctx.fillRect(left, top, width, height)

  ctx.fillStyle = "rgba(255, 255, 255, 0.12)"
  stirred.forEach((touched, index) => {
    if (touched) {
      ctx.fillRect(left + index * step, plotTop, step + 0.5, plotHeight)
    }
  })

  const plot = (values, color) => {
    ctx.strokeStyle = color
    ctx.lineWidth = 1.5
    ctx.beginPath()
    values.forEach((count, index) => {
      const x = left + index * step
      const y = plotTop + plotHeight - (count / peak) * plotHeight
      if (index) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    ctx.stroke()
  }
  if (rivals.some(Boolean)) plot(rivals, RIVAL)
  plot(counts, "#d8ffe0")

  ctx.font = FONT
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)"
  ctx.textBaseline = "top"
  const label =
    `yours ${counts.at(-1) ?? 0}` +
    (history.cells ? `   protocells ${history.cells}` : "")
  ctx.fillText(label, left + 6, top + 4)
  if (rivals.some(Boolean)) {
    ctx.fillStyle = RIVAL
    ctx.textAlign = "right"
    ctx.fillText(`rivals ${rivals.at(-1) ?? 0}`, left + width - 6, top + 4)
  }
  ctx.restore()
}

/**
 * Names of the places, and a description of the replicator or protocell under the
 * pointer.
 * @returns {number} The replicator under the pointer, or -1.
 */
export function drawLabels(ctx, soup, pointer) {
  const { environment, tick } = soup
  const intro = tick < INTRO_TICKS ? 1 - tick / INTRO_TICKS : 0
  const places = [
    ...environment.sources.map((place) => {
      const news = sourceNews(place, tick)
      const name =
        (news ?? "hot source") +
        (rivalsAround(soup, place) >= RIVAL_COLONY ? ", rival colony" : "")
      return { ...place, name, always: Boolean(news) }
    }),
    ...environment.minerals.map((place) => ({
      ...place,
      name: "mineral surface",
    })),
    ...environment.lipidZones.map((place) => ({ ...place, name: "lipids" })),
  ]

  ctx.save()
  ctx.font = FONT
  ctx.textAlign = "center"
  ctx.textBaseline = "bottom"

  const agent = pointer ? agentUnder(soup, pointer) : -1
  const cell = pointer && agent < 0 ? cellUnder(soup, pointer) : -1
  for (const { x, z, radius, name, always } of places) {
    const over =
      agent < 0 &&
      cell < 0 &&
      pointer &&
      Math.hypot(pointer[0] - x, pointer[2] - z) <= radius + HOVER_REACH
    const alpha = over ? 0.95 : always ? 0.85 : 0.85 * intro
    if (alpha <= 0.01) continue
    tag(ctx, name, x, labelY(soup, z + radius + 4), alpha)
  }

  if (cell >= 0) {
    tag(
      ctx,
      describeCell(soup, cell),
      soup.cells.x[cell],
      labelY(soup, soup.cells.z[cell] + 22),
      0.95,
    )
  }

  if (agent >= 0) {
    const text =
      describeAgent(agentState(soup, agent)) +
      (soup.agents.host[agent] >= 0 ? ", inside a protocell" : "")
    tag(
      ctx,
      text,
      soup.agents.x[agent],
      labelY(soup, soup.agents.z[agent] + 12),
      0.95,
    )
  }
  ctx.restore()
  return agent
}

/**
 * What is happening to a source that the player should notice without looking for
 * it: a new one warming up, or one dying down. `null` when neither.
 */
export function sourceNews(source, tick) {
  if (isFading(source, tick)) return "hot source, dying down"
  if (source.strength < 1 && tick - source.born < source.ramp) {
    return "new hot source"
  }
  return null
}

/**
 * Around a source that is dying down, a ring that shortens as it goes, like a timer.
 */
export function drawSourceTimers(ctx, { environment, tick }) {
  ctx.save()
  ctx.strokeStyle = "rgba(255, 190, 110, 0.85)"
  ctx.lineWidth = 2
  for (const source of environment.sources) {
    if (!isFading(source, tick)) continue
    const left =
      Math.max(0, source.lifespan - (tick - source.born)) / source.fade
    ctx.beginPath()
    ctx.arc(
      source.x,
      -source.z,
      source.radius * 0.6,
      -Math.PI / 2,
      -Math.PI / 2 + left * Math.PI * 2,
    )
    ctx.stroke()
  }
  ctx.restore()
}

/** The replicator nearest to a point, if one is close enough. */
export function agentUnder({ agents }, [x, , z]) {
  let nearest = -1
  let best = HOVER_REACH * HOVER_REACH
  for (let index = 0; index < agents.count; index++) {
    const distance = (agents.x[index] - x) ** 2 + (agents.z[index] - z) ** 2
    if (distance < best) {
      best = distance
      nearest = index
    }
  }
  return nearest
}

const RIVAL_COLONY = 5 // rivals around a source for it to count as theirs
const RIVAL_REACH = 100

/** How many rivals live near a source. */
export function rivalsAround({ agents }, { x, z }) {
  let count = 0
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.clan[agent] === PLAYER_CLAN) continue
    const dx = agents.x[agent] - x
    const dz = agents.z[agent] - z
    if (dx * dx + dz * dz <= RIVAL_REACH * RIVAL_REACH) count++
  }
  return count
}

/** Where a label above `z` goes, kept inside the tank. */
function labelY({ params }, z) {
  return -Math.min(z, params.depth - 20)
}

function tag(ctx, text, x, y, alpha) {
  const width = ctx.measureText(text).width + 10
  ctx.globalAlpha = alpha
  ctx.fillStyle = "rgba(4, 10, 20, 0.7)"
  ctx.fillRect(x - width / 2, y - 16, width, 18)
  ctx.fillStyle = "rgba(255, 255, 255, 0.95)"
  ctx.fillText(text, x, y)
  ctx.globalAlpha = 1
}
