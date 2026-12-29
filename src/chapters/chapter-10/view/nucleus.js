import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { PAGE } from "../../../view/world-view.js"
import { BACTERIUM, indexOf, PLAYING } from "../sim/eaters.js"
import { drawMeal, drawRod } from "./eaters-view.js"

/**
 * Chapter 10's opening, before its title card, over the paused soup:
 *
 * - tank: the whole tank, chapter 9's cells;
 * - closeIn: the camera on the player's;
 * - grow: it grows, its chromosome comes apart into rods and a skin closes round
 *   them, the nucleus, and cilia come out all round;
 * - swallow: a bacterium swims up, and the membrane closes round it;
 * - back: the camera as the game starts.
 */
export const NUCLEUS_PHASES = {
  tank: 0.8,
  closeIn: 1.5,
  grow: 2.4,
  swallow: 3,
  back: 1.4,
}
const CLOSE = 7
const MEETS = 0.45 // the share of "swallow" after which the bacterium is inside
const FROM = 60 // how far off it starts
const BESIDE = 0.35 // radians off the cell's heading it comes from

/** What chapter 10 opens on: the player's cell; null without it. */
export function nucleusOf({ soup }) {
  if (!soup?.eaters || soup.state !== PLAYING) return null
  if (indexOf(soup, soup.player) < 0) return null
  return { kind: "nucleus", phases: NUCLEUS_PHASES }
}

/** The opening `time` seconds in: the camera, how far the cells have grown, and the meal on its way in (`swallow`, 0 to 1). */
export function nucleusShot(soup, opening) {
  const { name, progress } = phaseAt(opening.phases, opening.time)
  const eased = smoothstep(progress)
  const { camera, eaters, params } = soup
  const index = indexOf(soup, soup.player)
  const whole = {
    x: params.width / 2,
    z: params.depth / 2,
    zoom: Math.min(PAGE.width / params.width, PAGE.depth / params.depth),
  }
  const cell = { x: eaters.x[index], z: eaters.z[index], zoom: CLOSE }
  const [from, to, share] = {
    tank: [whole, whole, 0],
    closeIn: [whole, cell, eased],
    back: [cell, camera, eased],
  }[name] ?? [cell, cell, 0]
  const swallow = { swallow: progress }[name] ?? null
  const angle = eaters.heading[index] + BESIDE
  return {
    camera: {
      x: lerp(from.x, to.x, share),
      z: lerp(from.z, to.z, share),
      zoom: lerp(from.zoom, to.zoom, share),
    },
    growth: { tank: 0, closeIn: 0, grow: eased }[name] ?? 1,
    // the membrane goes out to it as it comes near, and closes behind it
    reach:
      swallow === null
        ? null
        : { angle, far: Math.max(0, 1 - Math.abs(swallow - MEETS) / 0.25) },
    swallow,
    angle,
    ring: name === "back" ? eased : null,
    drift: opening.time * 3,
  }
}

/** The opening's bacterium, on its way to the player's cell and then inside it. */
export function drawFirstMeal(ctx, soup, { swallow, angle }) {
  if (swallow === null) return
  const { eaters, params } = soup
  const index = indexOf(soup, soup.player)
  const [x, z] = [eaters.x[index], eaters.z[index]]
  const { eaterRadius: radius, preyRadius: size } = params
  if (swallow < MEETS) {
    const away = lerp(FROM, radius, swallow / MEETS)
    drawRod(
      ctx,
      x + Math.cos(angle) * away,
      z + Math.sin(angle) * away,
      angle + Math.PI,
      size,
    )
    return
  }
  const share = (swallow - MEETS) / (1 - MEETS)
  drawMeal(ctx, { x, z, radius, angle, size, kind: BACTERIUM, share })
}
