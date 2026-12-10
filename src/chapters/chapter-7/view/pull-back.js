import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { theme, withAlpha } from "../../../view/theme.js"
import { PAGE } from "../../../view/world-view.js"
import { indexOf, PLAYING } from "../sim/cells.js"
import { shownAt } from "./cells-view.js"

/**
 * Chapter 7's spotlight, once the player's cell has divided 3 times: its line. The
 * camera pulls back from the cell until every cell descended from this life is in
 * view, the hand's ring keeping its size on the page; then they light up in gold one
 * by one, oldest first, the player's own cell among them: one life's divisions made
 * a family, which swims on without it. Over the paused soup, like every spotlight;
 * it never changes the soup.
 *
 * Its phases, in seconds:
 *
 * - look: the player's cell, as the game shows it;
 * - out: the camera pulls back to frame the family;
 * - light: each of them ringed in gold, in turn;
 * - rest: a breath, on the family.
 */
export const PULL_BACK_PHASES = {
  look: 0.6,
  out: 2.2,
  light: 2.4,
  rest: 1.6,
}

const MARGIN = 60 // round the family, in the tank's units
const RING = { radius: 1.3, width: 1.8, blur: 8 } // in cell radii as the game shows them: tighter than the hand's

/**
 * What chapter 7's goal shows: the player's cell and the cells descended from this
 * life (its `kin`), by birth; null without the player's cell.
 */
export function pullBackOf(soup) {
  const { cells, life } = soup
  if (soup.state !== PLAYING || indexOf(soup, soup.player) < 0) return null
  const family = []
  for (let index = 0; index < cells.count; index++) {
    if (cells.kin[index] === life.id) family.push(index)
  }
  family.sort((a, b) => cells.bornAt[a] - cells.bornAt[b])
  return {
    kind: "pullBack",
    family: family.map((index) => cells.id[index]),
    phases: PULL_BACK_PHASES,
  }
}

/**
 * The camera, `time` seconds in, from the game's to one framing the family
 * (`camera`, its `zoom` too, never closer than the game's); the hand's ring, as wide
 * as it looks in the game; and how many of the family are lit (`lit`).
 */
export function pullBackShot(soup, spotlight) {
  const { name, progress } = phaseAt(spotlight.phases, spotlight.time)
  const out = { look: 0, out: smoothstep(progress) }[name] ?? 1
  const { camera, cells, params } = soup
  const family = spotlight.family
    .map((id) => indexOf(soup, id))
    .filter((index) => index >= 0)
  const xs = family.map((index) => cells.x[index])
  const zs = family.map((index) => cells.z[index])
  const left = Math.min(camera.x, ...xs) - MARGIN
  const right = Math.max(camera.x, ...xs) + MARGIN
  const bottom = Math.min(camera.z, ...zs) - MARGIN
  const top = Math.max(camera.z, ...zs) + MARGIN
  const whole = Math.min(PAGE.width / params.width, PAGE.depth / params.depth)
  const framed = Math.max(
    whole,
    Math.min(
      camera.zoom,
      PAGE.width / (right - left),
      PAGE.depth / (top - bottom),
    ),
  )
  const zoom = lerp(camera.zoom, framed, out)
  return {
    camera: {
      x: lerp(camera.x, (left + right) / 2, out),
      z: lerp(camera.z, (bottom + top) / 2, out),
      zoom,
    },
    zoom,
    shown: soup,
    ring: { alpha: 1, spread: camera.zoom / zoom },
    family,
    lit:
      { look: 0, out: 0, light: progress * family.length }[name] ??
      family.length,
  }
}

/** The family's gold rings, lit in turn, their width kept on the page. */
export function drawFamily(ctx, soup, { family, lit, ring }) {
  const { hand } = theme.drop
  const radius = soup.params.cellRadius * RING.radius * ring.spread
  ctx.save()
  ctx.shadowColor = hand
  ctx.shadowBlur = RING.blur
  ctx.lineWidth = RING.width * ring.spread
  family.forEach((index, order) => {
    const shown = Math.min(1, Math.max(0, lit - order))
    if (shown <= 0) return
    const [x, z] = shownAt(soup, index)
    ctx.strokeStyle = withAlpha(hand, smoothstep(shown))
    ctx.beginPath()
    ctx.arc(x, z, radius, 0, Math.PI * 2)
    ctx.stroke()
  })
  ctx.restore()
}
