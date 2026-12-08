import { fontOf, theme, withAlpha } from "./theme.js"

/**
 * A ghost of the brush showing a gesture: it fades in, drags from `from` to `to`
 * and fades out, over and over, with a word above where it starts saying what to
 * do. Drawn in the hand's gilt, as the brush is: what the player touches. One loop
 * takes the same real time at any speed, so it reads the same at 1× and 16×.
 * Chapter 1's drag hint and chapter 2's lesson of the cycle use it.
 */

export const LOOP_MS = 2400 // one ghost drag, real time
const FADE_IN = 0.15 // shares of the loop
const MOVE_END = 0.75
const FONT_SIZE = 17
const LABEL_GAP = 14
const TIP_RADIUS = 4

/** The loop `now` falls in: a caller picks a new path when it changes. */
export function loopAt(now) {
  return Math.floor(now / LOOP_MS)
}

/**
 * Draws the ghost at `now`, in the context's units, y down: `from` and `to` as
 * `{ x, y }`, the brush's ring `radius` wide.
 */
export function drawGhostDrag(ctx, { from, to, radius, label, now }) {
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
  const x = from.x + (to.x - from.x) * moved
  const y = from.y + (to.y - from.y) * moved

  const { hand } = theme.drop
  ctx.save()
  ctx.strokeStyle = withAlpha(hand, 0.5 * alpha)
  ctx.lineWidth = 3
  ctx.lineCap = "round"
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(x, y)
  ctx.stroke()

  ctx.strokeStyle = withAlpha(hand, 0.9 * alpha)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = withAlpha(hand, alpha)
  ctx.beginPath()
  ctx.arc(x, y, TIP_RADIUS, 0, Math.PI * 2)
  ctx.fill()

  ctx.font = fontOf("text", FONT_SIZE, { weight: 700 })
  ctx.textAlign = "center"
  ctx.textBaseline = "bottom"
  ctx.fillText(label, from.x, from.y - radius - LABEL_GAP)
  ctx.restore()
}

function easeInOut(share) {
  return share * share * (3 - 2 * share)
}
