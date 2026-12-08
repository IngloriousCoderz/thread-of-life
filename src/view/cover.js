import { leatherGrain } from "./book-gl.js"
import { COVER, COVER_BUTTONS } from "./book-model.js"
import { drawBush } from "./page.js"
import { fontOf, theme } from "./theme.js"

/*
 * The book theme's cover, painted onto the front board (`book-gl.js`): emerald
 * leather lit from the top left, a double gilt frame, the game's title and the bush
 * stamped in gilt (a cover has the book's title and a picture, not its parts'), and
 * the start screen's buttons stamped into the leather, brighter under the pointer.
 * In the cover's units (`COVER`).
 */

const GILT = ["#f3d88a", "#c9a24a", "#8a6a2a"]
const FRAMES = [
  [16, 1.4],
  [22, 0.6],
]
const TITLE = { top: 130, line: 70, size: 64, width: 340 }
const RULE = { gap: 48, half: 40 }
const BUSH = { y: 340, width: 190 }
const LABEL_SIZE = 17

/**
 * The cover with the game's `title` and its `buttons` (`{ label, hovered }`, from
 * the top), in the cover's units.
 */
export function paintCover(ctx, { title, buttons }) {
  const { book } = theme.desk
  const { width, height } = COVER
  const middle = width / 2

  ctx.fillStyle = book.cover
  ctx.beginPath()
  ctx.roundRect(0, 0, width, height, [0, 10, 10, 0])
  ctx.fill()
  leatherGrain(ctx, width, height)
  const light = ctx.createLinearGradient(0, 0, width, height)
  light.addColorStop(0, "rgba(255, 255, 255, 0.10)")
  light.addColorStop(1, "rgba(0, 0, 0, 0.25)")
  ctx.fillStyle = light
  ctx.fill()

  for (const [inset, lineWidth] of FRAMES) {
    ctx.strokeStyle = gilt(ctx, 0, height)
    ctx.lineWidth = lineWidth
    ctx.strokeRect(inset, inset, width - 2 * inset, height - 2 * inset)
  }

  // the title, on as many lines as it needs, then a short rule
  const font = fontOf("display", TITLE.size, { weight: 700 })
  ctx.font = font
  const lines = balanced(ctx, wrap(ctx, title, TITLE.width))
  lines.forEach((line, index) =>
    stamp(ctx, line, middle, TITLE.top + index * TITLE.line, font),
  )
  const rule = TITLE.top + (lines.length - 1) * TITLE.line + RULE.gap
  ctx.strokeStyle = gilt(ctx, rule - 1, rule + 1)
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(middle - RULE.half, rule)
  ctx.lineTo(middle + RULE.half, rule)
  ctx.stroke()
  drawBush(ctx, GILT[1], middle, BUSH.y, BUSH.width)

  const [buttonWidth, buttonHeight] = COVER_BUTTONS.size
  buttons.forEach(({ label, hovered }, index) => {
    stampButton(
      ctx,
      label,
      COVER_BUTTONS.x,
      COVER_BUTTONS.y + index * COVER_BUTTONS.gap,
      buttonWidth,
      buttonHeight,
      hovered,
    )
  })
}

/** A button stamped into the leather: a gilt outline, the label in gilt, brighter under the pointer. */
function stampButton(ctx, label, x, y, width, height, hovered) {
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(x - width / 2, y - height / 2, width, height, height / 2)
  // pressed into the leather: dark round its edge, the gilt inside
  ctx.fillStyle = hovered ? "rgba(232, 200, 114, 0.16)" : "rgba(0, 0, 0, 0.18)"
  ctx.fill()
  ctx.strokeStyle = "rgba(0, 0, 0, 0.5)"
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.strokeStyle = gilt(ctx, y - height / 2, y + height / 2)
  ctx.lineWidth = hovered ? 1.6 : 1.1
  ctx.stroke()
  ctx.restore()
  stamp(ctx, label, x, y + 1, fontOf("text", LABEL_SIZE, { weight: 600 }))
}

/** Text tooled in gilt, centred on `x`: a dark line under it, pressed in, then the gold. */
function stamp(ctx, text, x, y, font) {
  ctx.save()
  ctx.font = font
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)"
  ctx.fillText(text, x, y + 1.2)
  const size = Number.parseFloat(/(\d+)px/.exec(font)[1])
  ctx.fillStyle = gilt(ctx, y - size / 2, y + size / 2)
  ctx.fillText(text, x, y)
  ctx.restore()
}

function gilt(ctx, top, bottom) {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom)
  gradient.addColorStop(0, GILT[0])
  gradient.addColorStop(0.55, GILT[1])
  gradient.addColorStop(1, GILT[2])
  return gradient
}

/**
 * Two `lines` made as even as they can be, as a title is set ("Thread / of Life",
 * not "Thread of / Life"); any other number of lines as they are.
 */
function balanced(ctx, lines) {
  if (lines.length !== 2) return lines
  const words = lines.join(" ").split(" ")
  let best = lines
  let widest = Infinity
  for (let cut = 1; cut < words.length; cut++) {
    const split = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")]
    const width = Math.max(...split.map((line) => ctx.measureText(line).width))
    if (width < widest) [best, widest] = [split, width]
  }
  return best
}

/** `text` in lines no wider than `width`, in the context's font. */
export function wrap(ctx, text, width) {
  const lines = []
  for (const word of text.split(" ")) {
    const last = lines.at(-1)
    if (last && ctx.measureText(`${last} ${word}`).width <= width) {
      lines[lines.length - 1] = `${last} ${word}`
    } else lines.push(word)
  }
  return lines
}
