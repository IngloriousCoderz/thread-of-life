import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { theme, withAlpha } from "../../../view/theme.js"
import { drawBean } from "../../chapter-7/view/partners.js"
import {
  canSwallow,
  EATER,
  GREEN,
  playerIndex,
  radiusOf,
} from "../sim/eaters.js"

/**
 * How chapter 10's life looks: the eaters, big soft cells with cilia all round, the
 * chromosomes in a nucleus and chapter 9's lodgers, now mitochondria; what they have
 * swallowed, shrinking inside them; the bacteria, small rods, some green. The
 * player's family has the line's yellow membrane, strangers a teal one, with a red
 * rim while they could swallow the player's cell and a dashed gold one while it could
 * swallow them. Drawn in the tank's units, z
 * upwards. It reads the soup and never changes it.
 */

const TAU = Math.PI * 2
const POINTS = 44 // of an eater's outline
const CILIA = { count: 40, length: 4.5, beat: 3 }
const NUCLEUS = { radius: 0.36, back: 0.14 } // in radii of its cell
const CHROMOSOMES = 8
const MITOCHONDRIA = { count: 6, away: 0.7, size: 3.4 }
const GREENS = { away: 0.66, size: 3.6 }
const REACH = { ahead: 16, wide: 0.45, far: 7 } // the membrane going out round a meal
const RIM = { away: 5, width: 1.6, dashes: 14 }
const HAND = { away: 9, width: 2 }
const DIVIDING = 26 // ticks a division takes to draw
const PINCHED = 0.2
const BARE = 9 // the radius of chapter 9's cells, which the opening starts from

/** Where an eater is drawn: just born of a division, still nearer its twin. */
export function shownAt({ eaters, params, tick }, index) {
  const age = tick - eaters.bornAt[index]
  const [x, z] = [eaters.x[index], eaters.z[index]]
  if (age < 0 || age >= DIVIDING) return [x, z]
  const share = PINCHED + (1 - PINCHED) * smoothstep(age / DIVIDING)
  const back = params.eaterRadius * (1 - share)
  const angle = eaters.splitAngle[index]
  return [x - Math.cos(angle) * back, z - Math.sin(angle) * back]
}

/** Every eater, with its meals; `growth` as `drawBody` takes it, for the opening. */
export function drawEaters(ctx, soup, { growth = 1, reach = null } = {}) {
  const { eaters, meals, params } = soup
  const player = playerIndex(soup)
  for (let index = 0; index < eaters.count; index++) {
    const [x, z] = shownAt(soup, index)
    const radius = lerp(BARE, radiusOf(soup, index), growth)
    const heading = eaters.heading[index]
    drawBody(ctx, {
      x,
      z,
      radius,
      heading,
      phase: eaters.phase[index],
      stranger: !eaters.family[index],
      growth,
      reach: (index === player && reach) || reachOf(soup, index, x, z, radius),
    })
    for (let meal = 0; meal < meals.count; meal++) {
      if (meals.host[meal] !== eaters.id[index]) continue
      drawMeal(ctx, {
        x,
        z,
        radius,
        angle: heading + meals.angle[meal],
        size: meals.size[meal],
        kind: meals.kind[meal],
        share: meals.age[meal] / params.mealTicks,
      })
    }
    if (player < 0) continue
    if (canSwallow(soup, index, player)) {
      drawRim(ctx, x, z, radius + RIM.away, false)
    } else if (canSwallow(soup, player, index)) {
      drawRim(ctx, x, z, radius + RIM.away, true)
    }
  }
}

/** A stranger's rim: dashed gold for a `meal`, whole and red for a hunter. */
export function drawRim(ctx, x, z, radius, meal) {
  const { hand, parasite } = theme.drop
  ctx.save()
  ctx.strokeStyle = withAlpha(meal ? hand : parasite, 0.85)
  ctx.lineWidth = RIM.width
  if (meal) ctx.setLineDash([(radius * TAU) / RIM.dashes / 2])
  ctx.beginPath()
  ctx.arc(x, z, radius, 0, TAU)
  ctx.stroke()
  ctx.restore()
}

/** The nearest bacterium just outside, which the membrane goes out to meet, as an angle and how far. */
function reachOf({ prey }, index, x, z, radius) {
  let best = null
  let nearest = REACH.ahead
  for (let one = 0; one < prey.count; one++) {
    const dx = prey.x[one] - x
    const dz = prey.z[one] - z
    const gap = Math.hypot(dx, dz) - radius
    if (gap >= nearest) continue
    nearest = gap
    best = {
      angle: Math.atan2(dz, dx),
      far: 1 - Math.max(0, gap) / REACH.ahead,
    }
  }
  return best
}

/**
 * One eater's body. `growth` goes from 0, chapter 9's cell with its chromosome a bare
 * ring, to 1, with a nucleus and cilia; `reach` is where its membrane goes out
 * (`angle`, and `far`, 0 to 1); `greens`, the green lodgers it has kept.
 */
export function drawBody(
  ctx,
  {
    x,
    z,
    radius,
    heading,
    phase,
    stranger = false,
    growth = 1,
    reach = null,
    greens = 0,
  },
) {
  const { bricks, ink, lipids, mat, rival } = theme.drop
  const membrane = stranger ? rival : lipids
  const outline = (angle) => {
    const wobble =
      0.035 * Math.sin(3 * angle + phase * 0.5) +
      0.025 * Math.sin(5 * angle - phase * 0.4)
    let away = radius * (1 + growth * wobble + 0.07 * Math.cos(angle))
    if (reach) {
      const off = angle + heading - reach.angle
      const gap = Math.atan2(Math.sin(off), Math.cos(off)) / REACH.wide
      // two lips either side of the meal, rather than one bump
      away +=
        REACH.far * reach.far * Math.exp(-((Math.abs(gap) - 0.9) ** 2) * 2.5)
    }
    return away
  }
  ctx.save()
  ctx.translate(x, z)
  ctx.rotate(heading)
  ctx.lineCap = "round"

  if (growth > 0) {
    ctx.strokeStyle = withAlpha(ink, 0.4 * growth)
    ctx.lineWidth = 0.8
    ctx.beginPath()
    for (let hair = 0; hair < CILIA.count; hair++) {
      const angle = (hair / CILIA.count) * TAU
      const away = outline(angle)
      const lean = angle + 0.7 * Math.sin(phase * CILIA.beat - hair * 0.7)
      const long = CILIA.length * growth
      const [hx, hz] = [Math.cos(angle) * away, Math.sin(angle) * away]
      ctx.moveTo(hx, hz)
      ctx.lineTo(hx + Math.cos(lean) * long, hz + Math.sin(lean) * long)
    }
    ctx.stroke()
  }

  ctx.fillStyle = withAlpha(membrane, 0.16)
  ctx.strokeStyle = withAlpha(membrane, 0.85)
  ctx.lineWidth = 2
  ctx.beginPath()
  for (let point = 0; point < POINTS; point++) {
    const angle = (point / POINTS) * TAU
    const away = outline(angle)
    ctx.lineTo(Math.cos(angle) * away, Math.sin(angle) * away)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // the nucleus: a skin of its own round the chromosomes
  const middle = -NUCLEUS.back * radius * growth
  const inner = radius * NUCLEUS.radius
  ctx.fillStyle = withAlpha(ink, 0.12 * growth)
  ctx.strokeStyle = withAlpha(ink, 0.7 * growth)
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.arc(middle, 0, inner, 0, TAU)
  ctx.fill()
  ctx.stroke()
  // one ring at first, then rods of their own
  ctx.lineWidth = 1.8
  for (let rod = 0; rod < CHROMOSOMES; rod++) {
    const angle = (rod / CHROMOSOMES) * TAU
    const away = lerp(radius * 0.42, inner * (rod % 2 ? 0.68 : 0.34), growth)
    const along = angle + Math.PI / 2 + growth * rod * 1.9
    const half = lerp(
      (radius * 0.42 * Math.PI) / CHROMOSOMES,
      inner * 0.19,
      growth,
    )
    const [cx, cz] = [middle + Math.cos(angle) * away, Math.sin(angle) * away]
    ctx.strokeStyle = bricks[rod % bricks.length]
    ctx.beginPath()
    ctx.moveTo(cx - Math.cos(along) * half, cz - Math.sin(along) * half)
    ctx.lineTo(cx + Math.cos(along) * half, cz + Math.sin(along) * half)
    ctx.stroke()
  }

  for (let one = 0; one < MITOCHONDRIA.count; one++) {
    const angle = ((one + 0.5) / MITOCHONDRIA.count) * TAU
    const away = radius * MITOCHONDRIA.away
    drawBean(
      ctx,
      Math.cos(angle) * away,
      Math.sin(angle) * away,
      angle + 0.9,
      Math.min(MITOCHONDRIA.size, radius * 0.24),
    )
  }
  for (let one = 0; one < greens; one++) {
    const angle = (one / 6) * TAU
    drawGreen(
      ctx,
      Math.cos(angle) * radius * GREENS.away,
      Math.sin(angle) * radius * GREENS.away,
      angle,
      GREENS.size,
      mat,
    )
  }
  ctx.restore()
}

/** A meal inside: in a bubble of membrane, drawn in from where it entered, dissolving. */
export function drawMeal(ctx, { x, z, radius, angle, size, kind, share }) {
  const inwards = smoothstep(Math.min(1, share * 1.6))
  const away = radius * lerp(0.95, 0.5, inwards)
  const left = 1 - share
  const small = Math.min(size, radius * 0.5) * lerp(1, 0.45, share)
  const { lipids, mat, rival } = theme.drop
  ctx.save()
  ctx.globalAlpha = left
  ctx.translate(x + Math.cos(angle) * away, z + Math.sin(angle) * away)
  ctx.strokeStyle = withAlpha(lipids, 0.6)
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.arc(0, 0, small * 1.35, 0, TAU)
  ctx.stroke()
  if (kind === EATER) {
    ctx.fillStyle = withAlpha(rival, 0.6)
    ctx.beginPath()
    ctx.arc(0, 0, small, 0, TAU)
    ctx.fill()
  } else if (kind === GREEN) drawGreen(ctx, 0, 0, angle, small, mat)
  else drawRod(ctx, 0, 0, angle, small)
  ctx.restore()
}

export function drawPrey(ctx, { params, prey }) {
  for (let one = 0; one < prey.count; one++) {
    if (prey.eaten[one]) continue
    const draw = prey.green[one] ? drawGreen : drawRod
    draw(
      ctx,
      prey.x[one],
      prey.z[one],
      prey.heading[one],
      params.preyRadius,
      theme.drop.mat,
    )
  }
}

/** A bacterium, chapter 7's cell seen from farther off: a rod with its ring and its tail. */
export function drawRod(ctx, x, z, heading, size) {
  const { bricks, ink, lipids } = theme.drop
  ctx.save()
  ctx.translate(x, z)
  ctx.rotate(heading)
  ctx.strokeStyle = withAlpha(ink, 0.45)
  ctx.lineWidth = 0.7
  ctx.beginPath()
  ctx.moveTo(-size * 1.1, 0)
  ctx.quadraticCurveTo(-size * 1.7, size * 0.6, -size * 2.3, 0)
  ctx.stroke()
  ctx.fillStyle = withAlpha(lipids, 0.2)
  ctx.strokeStyle = withAlpha(lipids, 0.75)
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.ellipse(0, 0, size * 1.15, size * 0.75, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.lineWidth = 0.9
  for (let part = 0; part < bricks.length; part++) {
    ctx.strokeStyle = bricks[part]
    ctx.beginPath()
    ctx.arc(0, 0, size * 0.36, (part / 4) * TAU, ((part + 1) / 4) * TAU)
    ctx.stroke()
  }
  ctx.restore()
}

/** A cyanobacterium, one of chapter 8's, on its own: green, with folds that catch light. */
export function drawGreen(ctx, x, z, heading, size, color = theme.drop.mat) {
  ctx.save()
  ctx.translate(x, z)
  ctx.rotate(heading)
  ctx.fillStyle = withAlpha(color, 0.8)
  ctx.strokeStyle = color
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.ellipse(0, 0, size * 1.15, size * 0.75, 0, 0, TAU)
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = withAlpha(theme.drop.waterEdge, 0.45)
  ctx.lineWidth = size * 0.12
  for (const inside of [0.72, 0.4]) {
    ctx.beginPath()
    ctx.ellipse(0, 0, size * 1.15 * inside, size * 0.75 * inside, 0, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}

/**
 * The hand's gilt ring round the player's cell: its bright arc is the cell's mass,
 * from starving to dividing, pulsing when low; `store`, 0 to 1, brings it in.
 */
export function drawHand(ctx, soup, index, store = 1) {
  const { tick } = soup
  const [x, z] = shownAt(soup, index)
  const full = fullnessOf(soup, index)
  const radius = radiusOf(soup, index) + HAND.away
  const pulse = full < 0.15 ? 0.5 + 0.5 * Math.sin(tick * 0.5) : 1
  const { hand } = theme.drop
  ctx.save()
  ctx.strokeStyle = withAlpha(hand, 0.3)
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(x, z, radius, 0, TAU)
  ctx.stroke()
  ctx.strokeStyle = withAlpha(hand, 0.95 * pulse * store)
  ctx.lineWidth = HAND.width
  ctx.shadowColor = hand
  ctx.shadowBlur = 5
  ctx.beginPath()
  ctx.arc(x, z, radius, Math.PI / 2, Math.PI / 2 - full * TAU, true)
  ctx.stroke()
  ctx.restore()
}

/** While choosing: the family ringed in gold, the one under the pointer brighter. */
export function drawHeirs(ctx, soup, under) {
  const { eaters, tick } = soup
  const { hand } = theme.drop
  ctx.save()
  ctx.shadowColor = hand
  ctx.shadowBlur = 8
  for (let index = 0; index < eaters.count; index++) {
    if (!eaters.family[index]) continue
    const [x, z] = shownAt(soup, index)
    const hovered = index === under
    ctx.strokeStyle = withAlpha(
      hand,
      hovered ? 1 : 0.7 + 0.3 * Math.sin(tick * 0.3),
    )
    ctx.lineWidth = hovered ? 3.4 : 2.2
    ctx.beginPath()
    ctx.arc(x, z, radiusOf(soup, index) + HAND.away, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}

function fullnessOf({ eaters, params }, index) {
  const { divideAt, starveAt } = params
  const share = (eaters.mass[index] - starveAt) / (divideAt - starveAt)
  return Math.min(1, Math.max(0, share))
}
