import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"

import { theme, withAlpha } from "../../../view/theme.js"
import { GENOME_LENGTH, hasReplicase } from "../sim/genome.js"
import { membraneRadius, NO_HOST } from "../sim/protocells.js"
import { PLAYER_CLAN } from "../sim/replicators.js"

/**
 * Chapter 5's spotlight, once the line has 10 protocells free of parasites: the
 * camera closes in on them, and they light up one by one, ringed in gold; then an
 * infected one nearby, if any, bursts alone, its parasites with it, and the camera
 * pulls back. Over the paused soup, like every spotlight; it never changes the soup.
 *
 * Its phases, in seconds:
 *
 * - closeIn: on the healthy protocells;
 * - light: each lit in turn;
 * - burst: the infected one bursting, alone;
 * - rest: a breath;
 * - pullBack: back to the whole tank.
 */
export const HEALTHY_PHASES = {
  closeIn: 1.2,
  light: 2.4,
  burst: 1.2,
  rest: 0.8,
  pullBack: 1,
}

const MARGIN = 50 // round the healthy protocells, in the tank's units, close up
const MAX_ZOOM = 3
const RING = { gap: 3, width: 1.6, alpha: 0.9 }
const BURST = { reach: 2.5, width: 2 } // how far the burst's ring spreads, in the cell's radius
const TAU = Math.PI * 2

/**
 * The line's protocells free of parasites, by their angle round their middle, and
 * the infected one nearest that middle (-1 if none); null without healthy ones.
 */
export function healthyOf({ agents, cells }) {
  const replicators = new Uint16Array(cells.count)
  const strands = new Uint16Array(cells.count)
  for (let agent = 0; agent < agents.count; agent++) {
    const host = agents.host[agent]
    if (agents.clan[agent] !== PLAYER_CLAN || host === NO_HOST) continue
    strands[host]++
    if (hasReplicase(agents.genomes, agent * GENOME_LENGTH)) replicators[host]++
  }
  const healthy = []
  const infected = []
  for (let cell = 0; cell < cells.count; cell++) {
    if (!strands[cell]) continue
    if (replicators[cell] === strands[cell]) healthy.push(cell)
    else if (replicators[cell]) infected.push(cell)
  }
  if (!healthy.length) return null
  const x = mean(healthy.map((cell) => cells.x[cell]))
  const z = mean(healthy.map((cell) => cells.z[cell]))
  const angle = (cell) => Math.atan2(cells.z[cell] - z, cells.x[cell] - x)
  healthy.sort((a, b) => angle(a) - angle(b))
  const away = (cell) => Math.hypot(cells.x[cell] - x, cells.z[cell] - z)
  const reach = Math.max(...healthy.map(away))
  const sick = infected.sort((a, b) => away(a) - away(b))[0] ?? -1
  return {
    kind: "healthy",
    healthy,
    infected: sick,
    middle: { x, z, reach: Math.max(reach, sick >= 0 ? away(sick) : 0) },
    phases: HEALTHY_PHASES,
  }
}

/**
 * The camera, `time` seconds in, framing the healthy protocells; how many are lit
 * (`lit`, up to all of them); how far the burst has gone (`burst`, 0 to 1); and the
 * soup to draw, without the infected protocell once it has burst.
 */
export function healthyShot(soup, spotlight) {
  const { name, progress } = phaseAt(spotlight.phases, spotlight.time)
  const { middle, healthy, infected } = spotlight
  const { params } = soup
  const zoom = Math.min(
    MAX_ZOOM,
    Math.max(
      1,
      Math.min(params.width, params.depth) / (2 * (middle.reach + MARGIN)),
    ),
  )
  const lit =
    { closeIn: 0, light: progress * healthy.length }[name] ?? healthy.length
  const burst =
    infected < 0 ? 0 : ({ closeIn: 0, light: 0, burst: progress }[name] ?? 1)
  return {
    focus: [middle.x, 0, middle.z],
    zoom,
    closeness:
      name === "closeIn" ? progress : name === "pullBack" ? 1 - progress : 1,
    shown: burst > 0 ? withoutCell(soup, infected) : soup,
    lit,
    burst,
  }
}

/** The gold rings of the lit protocells, and the infected one's burst. */
export function drawHealthy(ctx, soup, spotlight, { lit, burst, closeness }) {
  const { cells, params } = soup
  const ring = (cell, radius, colour, width) => {
    ctx.strokeStyle = colour
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(cells.x[cell], -cells.z[cell], radius, 0, TAU)
    ctx.stroke()
  }
  const radiusOf = (cell) => membraneRadius(params, cells.members[cell])
  ctx.save()
  spotlight.healthy.forEach((cell, order) => {
    const shown = Math.min(1, Math.max(0, lit - order)) * closeness
    if (shown <= 0) return
    ring(
      cell,
      radiusOf(cell) + RING.gap,
      withAlpha(theme.drop.hand, RING.alpha * smoothstep(shown)),
      RING.width,
    )
  })
  const { infected } = spotlight
  if (infected >= 0 && burst > 0 && burst < 1) {
    const eased = smoothstep(burst)
    ring(
      infected,
      radiusOf(infected) * (1 + (BURST.reach - 1) * eased),
      withAlpha(theme.drop.parasite, 1 - eased),
      BURST.width,
    )
  }
  ctx.restore()
}

/** The soup without the protocell `cell` and the strands inside it, for drawing. */
function withoutCell(soup, cell) {
  const { agents, cells } = soup
  const x = Float64Array.from(cells.x)
  x[cell] = -1e6
  const agentX = Float64Array.from(agents.x)
  for (let agent = 0; agent < agents.count; agent++) {
    if (agents.host[agent] === cell) agentX[agent] = -1e6
  }
  return {
    ...soup,
    cells: { ...cells, x },
    agents: { ...agents, x: agentX },
  }
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}
