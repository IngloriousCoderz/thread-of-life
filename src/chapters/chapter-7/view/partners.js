import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { theme, withAlpha } from "../../../view/theme.js"
import { PAGE } from "../../../view/world-view.js"
import { indexOf, PLAYING } from "../sim/cells.js"
import { DIVIDING, shownAt } from "./cells-view.js"
import { pullBackOf } from "./pull-back.js"

/**
 * Chapter 9's partners, little beans with folds inside, out in the water and, the
 * same but smaller, as lodgers inside the cells (`drawLodgers`, which `drawCell`
 * calls); a ring where one has just got in. Also the chapter's opening, a cell living
 * on what a partner leaks, and its spotlight, a cell dividing with lodgers in both
 * daughters. Drawn in the tank's units, z upwards. It reads the soup and never
 * changes it.
 */

const TAU = Math.PI * 2
const BEAN = { length: 1.25, width: 0.7, folds: 3 } // of its radius
const LODGER = 0.62 // a lodger's size, of a partner's
// where the lodgers lie inside the cell, in cell radii, heading right
const BERTHS = [
  [-0.72, 0.3],
  [0.72, -0.3],
  [0.72, 0.3],
  [-0.72, -0.3],
]
const ARRIVAL = { ticks: 40, spread: 2.2 } // the ring as one gets in, in cell radii
const LEAK = { motes: 6, radius: 1.3, life: 1.3 } // the opening's food, passing between them

/**
 * Chapter 9's opening, before its title card:
 *
 * - tank: the whole tank, the oxygen everywhere;
 * - closeIn: the camera on the player's cell and the partner beside it;
 * - feed: hydrogen passes from the partner to the cell;
 * - back: the camera as the game starts.
 */
export const PARTNERS_PHASES = { tank: 0.9, closeIn: 1.8, feed: 3.2, back: 1.4 }
const PAIR_ZOOM = 6

/** What chapter 9 opens on: the player's cell and the first partner; null without them. */
export function partnersOf({ soup }) {
  if (!soup?.partners || soup.state !== PLAYING) return null
  if (indexOf(soup, soup.player) < 0) return null
  return { kind: "partners", phases: PARTNERS_PHASES }
}

/** The opening `time` seconds in: the camera, and the food passing (`leak`, 0 to 1, and its `time`). */
export function partnersShot(soup, opening) {
  const { name, progress } = phaseAt(opening.phases, opening.time)
  const eased = smoothstep(progress)
  const { camera, cells, params, partners } = soup
  const player = indexOf(soup, soup.player)
  const whole = {
    x: params.width / 2,
    z: params.depth / 2,
    zoom: Math.min(PAGE.width / params.width, PAGE.depth / params.depth),
  }
  const pair = {
    x: (cells.x[player] + partners.x[0]) / 2,
    z: (cells.z[player] + partners.z[0]) / 2,
    zoom: PAIR_ZOOM,
  }
  const [from, to, share] = {
    tank: [whole, whole, 0],
    closeIn: [whole, pair, eased],
    feed: [pair, pair, 0],
    back: [pair, camera, eased],
  }[name]
  const shown = between(from, to, share)
  return {
    camera: shown,
    zoom: shown.zoom,
    shown: soup,
    ring: name === "back" ? { store: eased } : null,
    leak: { feed: Math.min(1, progress * 4), back: 1 - eased }[name] ?? 0,
    time: opening.time,
  }
}

/** The opening's food: motes of hydrogen passing from the first partner to the player's cell. */
export function drawLeak(ctx, soup, { leak, time }) {
  if (!leak) return
  const { cells, params, partners } = soup
  const player = indexOf(soup, soup.player)
  const dx = cells.x[player] - partners.x[0]
  const dz = cells.z[player] - partners.z[0]
  // from the partner's skin to the cell's
  const long = Math.hypot(dx, dz)
  const from = params.partnerRadius / long
  const to = 1 - params.cellRadius / long
  ctx.save()
  for (let mote = 0; mote < LEAK.motes; mote++) {
    const share = (time / LEAK.life + mote / LEAK.motes) % 1
    const along = lerp(from, to, share)
    const across = Math.sin(mote * 2.4 + share * 3) * 0.08
    ctx.fillStyle = withAlpha(
      theme.drop.hydrogen,
      0.9 * leak * Math.sin(Math.PI * share),
    )
    ctx.beginPath()
    ctx.arc(
      partners.x[0] + dx * along - dz * across,
      partners.z[0] + dz * along + dx * across,
      LEAK.radius,
      0,
      TAU,
    )
    ctx.fill()
  }
  ctx.restore()
}

/** Chapter 9's spotlight, in seconds: the camera on the cell, its division, a breath. */
export const LODGERS_PHASES = { closeIn: 1.6, look: 0.8, split: 2.6, rest: 1.8 }
const SPLIT_ZOOM = 7
const TWINS_APART = 3 // cell radii: no farther, or their division is too long gone to show

/**
 * What chapter 9's goal shows: the two daughters born last, each with a lodger; with
 * no such pair still together, the family, as in chapter 7.
 */
export function lodgersOf(soup) {
  const { cells, params } = soup
  let twins = null
  let latest = 0
  for (let a = 0; a < cells.count; a++) {
    if (!cells.lodgers[a] || cells.bornAt[a] < latest) continue
    for (let b = a + 1; b < cells.count; b++) {
      if (!cells.lodgers[b] || cells.bornAt[a] !== cells.bornAt[b]) continue
      const apart = Math.hypot(cells.x[a] - cells.x[b], cells.z[a] - cells.z[b])
      if (apart > TWINS_APART * params.cellRadius) continue
      twins = [cells.id[a], cells.id[b]]
      latest = cells.bornAt[a]
    }
  }
  if (!twins) return pullBackOf(soup)
  return { kind: "lodgers", twins, phases: LODGERS_PHASES }
}

/** The spotlight `time` seconds in: the camera, and the soup with the twins' division under way. */
export function lodgersShot(soup, spotlight) {
  const { name, progress } = phaseAt(spotlight.phases, spotlight.time)
  const [a, b] = spotlight.twins.map((id) => indexOf(soup, id))
  const { camera, cells, tick } = soup
  const pair = {
    x: (cells.x[a] + cells.x[b]) / 2,
    z: (cells.z[a] + cells.z[b]) / 2,
    zoom: SPLIT_ZOOM,
  }
  const near = name === "closeIn" ? smoothstep(progress) : 1
  const split = { closeIn: 0, look: 0, split: progress }[name] ?? 1
  const bornAt = Float64Array.from(cells.bornAt) // fractions of a tick, for a smooth pinch
  bornAt[a] = bornAt[b] = tick - split * DIVIDING
  const shown = between(camera, pair, near)
  return {
    camera: shown,
    zoom: shown.zoom,
    shown: { ...soup, cells: { ...cells, bornAt } },
    ring: null,
  }
}

/** The partners in the water. */
export function drawPartners(ctx, { params, partners }) {
  for (let index = 0; index < partners.count; index++) {
    drawBean(
      ctx,
      partners.x[index],
      partners.z[index],
      partners.heading[index],
      params.partnerRadius,
    )
  }
}

/** The rings round cells a partner has just got into. */
export function drawArrivals(ctx, soup) {
  const { cells, params, tick } = soup
  ctx.save()
  ctx.lineWidth = 2
  for (let index = 0; index < cells.count; index++) {
    const share = (tick - cells.lodgedAt[index]) / ARRIVAL.ticks
    if (share >= 1) continue
    const [x, z] = shownAt(soup, index)
    ctx.strokeStyle = withAlpha(theme.drop.partner, 0.9 * (1 - share))
    ctx.beginPath()
    ctx.arc(x, z, params.cellRadius * lerp(1, ARRIVAL.spread, share), 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}

/** A bean with folds inside, as mitochondria have, lying along `heading`. */
export function drawBean(ctx, x, z, heading, radius) {
  const { partner, waterEdge } = theme.drop
  const long = radius * BEAN.length
  const wide = radius * BEAN.width
  ctx.save()
  ctx.translate(x, z)
  ctx.rotate(heading)
  ctx.fillStyle = withAlpha(partner, 0.85)
  ctx.strokeStyle = partner
  ctx.lineWidth = radius * 0.16
  ctx.beginPath()
  ctx.ellipse(0, 0, long, wide, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  // the folds, from one side and the other in turn
  ctx.strokeStyle = withAlpha(waterEdge, 0.65)
  ctx.lineCap = "round"
  ctx.beginPath()
  for (let fold = 0; fold < BEAN.folds; fold++) {
    const along = long * 0.5 * (fold - (BEAN.folds - 1) / 2)
    const side = fold % 2 ? -1 : 1
    ctx.moveTo(along, wide * 0.75 * side)
    ctx.lineTo(along, -wide * 0.3 * side)
  }
  ctx.stroke()
  ctx.restore()
}

/** `count` lodgers inside a cell, drawn round 0, 0, the cell heading right. */
export function drawLodgers(ctx, count, { cellRadius, partnerRadius }) {
  for (let lodger = 0; lodger < count; lodger++) {
    const [along, across] = BERTHS[lodger % BERTHS.length]
    drawBean(
      ctx,
      along * cellRadius,
      across * cellRadius,
      Math.PI / 2 + across,
      partnerRadius * LODGER,
    )
  }
}

/** A camera on the way from one to another. */
function between(from, to, share) {
  return {
    x: lerp(from.x, to.x, share),
    z: lerp(from.z, to.z, share),
    zoom: lerp(from.zoom, to.zoom, share),
  }
}
