import { t } from "../../../i18n.js"
import { fontOf, theme, withAlpha } from "../../../view/theme.js"
import { placeAt, WATER } from "../sim/strands.js"

/**
 * A hint for whoever has not found out they can drag: once the soup has run a few
 * seconds and nobody has dragged yet, a ghost brush drags a loose strand onto the
 * mineral surface, over and over, with a word saying what to do. It goes for good at
 * the first drag. It reads the soup and never changes it.
 */

const HINT_AFTER = 150 // ticks the soup runs before the hint shows: 5 seconds at 1×
const LOOP_MS = 2400 // one ghost drag, real time, so it reads the same at any speed
const FADE_IN = 0.15 // shares of the loop
const MOVE_END = 0.75
const BEHIND = 50 // how far behind the strand the ghost drag starts, at least
const MIN_DRAG = 180 // and how long it is, at least, so it reads as a gesture
const FALLBACK_START = 160 // left of the mineral, when no strand is in open water
const FONT_SIZE = 17
const LABEL_GAP = 14
const TIP_RADIUS = 4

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
  const loop = Math.floor(now / LOOP_MS)
  if (hint.loop !== loop) Object.assign(hint, { loop, ...pathOf(soup) })
  const phase = (now % LOOP_MS) / LOOP_MS
  const moved = easeInOut(
    Math.min(1, Math.max(0, (phase - FADE_IN) / (MOVE_END - FADE_IN))),
  )
  const alpha =
    phase < FADE_IN
      ? phase / FADE_IN
      : phase > MOVE_END
        ? 1 - (phase - MOVE_END) / (1 - MOVE_END)
        : 1
  const { from, to } = hint
  const x = from.x + (to.x - from.x) * moved
  const z = from.z + (to.z - from.z) * moved
  const radius = soup.params.brushRadius

  // the hand's gilt, as the brush: what the player touches
  const { hand } = theme.drop
  ctx.save()
  ctx.strokeStyle = withAlpha(hand, 0.5 * alpha)
  ctx.lineWidth = 3
  ctx.lineCap = "round"
  ctx.beginPath()
  ctx.moveTo(from.x, -from.z)
  ctx.lineTo(x, -z)
  ctx.stroke()

  ctx.strokeStyle = withAlpha(hand, 0.9 * alpha)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(x, -z, radius, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = withAlpha(hand, alpha)
  ctx.beginPath()
  ctx.arc(x, -z, TIP_RADIUS, 0, Math.PI * 2)
  ctx.fill()

  ctx.font = fontOf("text", FONT_SIZE, { weight: 700 })
  ctx.textAlign = "center"
  ctx.textBaseline = "bottom"
  ctx.fillText(t("chapter-1.hint"), from.x, -from.z - radius - LABEL_GAP)
  ctx.restore()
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

function easeInOut(share) {
  return share * share * (3 - 2 * share)
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value))
}
