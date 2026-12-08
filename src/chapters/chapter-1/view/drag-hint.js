import { t } from "../../../i18n.js"
import { drawGhostDrag, loopAt } from "../../../view/ghost-drag.js"
import { placeAt, WATER } from "../sim/strands.js"

/**
 * A hint for whoever has not found out they can drag: once the soup has run a few
 * seconds and nobody has dragged yet, a ghost brush (`view/ghost-drag.js`) drags a
 * loose strand onto the mineral surface, over and over, with a word saying what to
 * do. It goes for good at the first drag. It reads the soup and never changes it.
 */

const HINT_AFTER = 150 // ticks the soup runs before the hint shows: 5 seconds at 1×
const BEHIND = 50 // how far behind the strand the ghost drag starts, at least
const MIN_DRAG = 180 // and how long it is, at least, so it reads as a gesture
const FALLBACK_START = 160 // left of the mineral, when no strand is in open water

let dragged = false

/** Whether to show it: the soup has run a while, and nobody has dragged, ever, in this page. */
export function showsHint(soup, dragging) {
  dragged ||= Boolean(dragging)
  return !dragged && soup.tick >= HINT_AFTER
}

/**
 * The hint, `hint` keeping its path from one frame to the next: a new one is chosen
 * at the start of each loop, from where the strands are then.
 */
export function drawHint(ctx, soup, hint, now = performance.now()) {
  const loop = loopAt(now)
  if (hint.loop !== loop) Object.assign(hint, { loop, ...pathOf(soup) })
  const { from, to } = hint
  drawGhostDrag(ctx, {
    from: { x: from.x, y: -from.z },
    to: { x: to.x, y: -to.z },
    radius: soup.params.brushRadius,
    label: t("chapter-1.hint"),
    now,
  })
}

/**
 * From behind the loose strand nearest the mineral surface, through it, to the
 * surface's centre; from its left when no strand is in open water.
 */
function pathOf(soup) {
  const { strands, environment, params } = soup
  const [mineral] = environment.minerals
  const to = { x: mineral.x, z: mineral.z }
  let nearest = Infinity
  let from = { x: mineral.x - FALLBACK_START, z: mineral.z }
  for (let strand = 0; strand < strands.count; strand++) {
    const x = strands.x[strand]
    const z = strands.z[strand]
    if (placeAt(soup, x, z) !== WATER) continue
    const distance = Math.hypot(to.x - x, to.z - z)
    if (distance >= nearest) continue
    nearest = distance
    const back = Math.max(BEHIND, MIN_DRAG - distance) / distance
    const margin = params.brushRadius
    from = {
      x: clamp(x - (to.x - x) * back, margin, params.width - margin),
      z: clamp(z - (to.z - z) * back, margin, params.depth - margin),
    }
  }
  return { from, to }
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value))
}
