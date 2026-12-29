import { wrap } from "./cover.js"
import { fontOf, theme, withAlpha } from "./theme.js"
import { PAGE } from "./world-view.js"

/**
 * What the chapters where the player is one cell (7 on) draw over the page: a few
 * words at the bottom, a hint or what has happened, and the pointer.
 */

const WORDS = {
  width: 620,
  size: 16,
  line: 22,
  gap: 6,
  padding: 20,
  bottom: 60, // above the buttons
}
const POINTER_RADIUS = 6

/** Lines of text at the bottom of the page, on a dark box when `boxed`. */
export function drawWords(ctx, lines, boxed) {
  const { width, size, line, gap, padding, bottom } = WORDS
  ctx.save()
  ctx.font = fontOf("text", size)
  ctx.textAlign = "center"
  ctx.textBaseline = "alphabetic"
  const rows = lines.map((text) => wrap(ctx, text, width - 2 * padding))
  const height =
    rows.reduce((sum, wrapped) => sum + wrapped.length * line, 0) +
    gap * (rows.length - 1) +
    2 * padding
  const top = -bottom - height
  const middle = PAGE.width / 2
  if (boxed) {
    ctx.fillStyle = withAlpha(theme.drop.waterEdge, 0.85)
    ctx.fillRect(middle - width / 2, top, width, height)
  }
  ctx.fillStyle = withAlpha(theme.drop.ink, boxed ? 0.95 : 0.8)
  if (!boxed) {
    ctx.shadowColor = theme.drop.waterEdge
    ctx.shadowBlur = 6
  }
  let y = top + padding + size
  for (const wrapped of rows) {
    for (const row of wrapped) {
      ctx.fillText(row, middle, y)
      y += line
    }
    y += gap
  }
  ctx.restore()
}

/** The pointer, a small gilt ring: the brush is not the hand here. */
export function drawPointer(ctx, [x, , z], dragging) {
  ctx.save()
  ctx.strokeStyle = withAlpha(theme.drop.hand, dragging ? 0.9 : 0.6)
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(x, -z, POINTER_RADIUS, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}
