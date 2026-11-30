/**
 * The story around the soup: a title card before a chapter starts and a card when
 * it is complete, drawn over the middle of the tank. Each card is an entity with a
 * `title`, a `text`, a `height` and a `button`; the game's state machine adds and
 * removes them. While a card is up, only its button (or Space) goes on: other clicks
 * do nothing.
 */

const VEIL = "rgba(4, 10, 20, 0.72)"
const PANEL = "rgba(8, 22, 38, 0.97)"
const BORDER = "rgba(255, 226, 140, 0.85)"
const TITLE = "rgba(255, 240, 200, 1)"
const TEXT = "rgba(255, 255, 255, 0.88)"
const BUTTON = "rgba(255, 226, 140, 0.15)"
const BUTTON_HOVER = "rgba(255, 226, 140, 0.35)"
const BUTTON_TEXT = "rgba(255, 240, 200, 1)"
const BUTTON_WIDTH = 220
const BUTTON_HEIGHT = 38
const PADDING = 28
const WIDTH = 520
const LINE = 22

export function renderCard(entity, ctx, api) {
  const size = api.getEntity("game").size
  const [width, depth] = size
  const { title, text = "", button: label } = entity
  const { left, top, height, button } = cardLayout(entity, size)

  ctx.save()
  ctx.fillStyle = VEIL
  ctx.fillRect(0, -depth, width, depth)

  ctx.fillStyle = PANEL
  ctx.fillRect(left, top, WIDTH, height)
  ctx.strokeStyle = BORDER
  ctx.lineWidth = 1.5
  ctx.strokeRect(left, top, WIDTH, height)

  ctx.textAlign = "center"
  ctx.textBaseline = "top"
  ctx.fillStyle = TITLE
  ctx.font = "bold 22px sans-serif"
  ctx.fillText(title, width / 2, top + PADDING)

  ctx.textAlign = "left"
  ctx.fillStyle = TEXT
  ctx.font = "15px sans-serif"
  wrap(ctx, text, WIDTH - 2 * PADDING).forEach((line, index) => {
    ctx.fillText(line, left + PADDING, top + PADDING + 40 + index * LINE)
  })

  if (label) {
    const pointer = api.getEntity("soup")?.pointer
    const hovered = pointer && onButton(entity, size, pointer)
    ctx.fillStyle = hovered ? BUTTON_HOVER : BUTTON
    ctx.fillRect(button.x, button.y, button.width, button.height)
    ctx.strokeStyle = BORDER
    ctx.strokeRect(button.x, button.y, button.width, button.height)
    ctx.textAlign = "center"
    ctx.textBaseline = "middle"
    ctx.fillStyle = BUTTON_TEXT
    ctx.font = "bold 15px sans-serif"
    ctx.fillText(label, width / 2, button.y + button.height / 2)
  }
  ctx.restore()
}

/**
 * Where a card and its button go, in canvas coordinates (y grows downwards from the
 * bottom of the tank, so it is negative): the card is centred in the tank and is as
 * tall as its `height`, the button sits at the bottom of it.
 */
export function cardLayout({ height }, [width, depth]) {
  const left = (width - WIDTH) / 2
  const top = -depth / 2 - height / 2
  return {
    left,
    top,
    height,
    button: {
      x: width / 2 - BUTTON_WIDTH / 2,
      y: top + height - PADDING - BUTTON_HEIGHT,
      width: BUTTON_WIDTH,
      height: BUTTON_HEIGHT,
    },
  }
}

/** Whether a point of the tank, `[x, y, z]` as the pointer gives it, is on the card's button. */
export function onButton(card, size, [x, , z]) {
  const { button } = cardLayout(card, size)
  const y = -z
  return (
    x >= button.x &&
    x <= button.x + button.width &&
    y >= button.y &&
    y <= button.y + button.height
  )
}

/** Splits a text into lines no wider than `maxWidth`; blank lines start paragraphs. */
export function wrap(ctx, text, maxWidth) {
  const lines = []
  for (const paragraph of text.split("\n")) {
    let line = ""
    for (const word of paragraph.split(" ")) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line)
        line = word
      } else {
        line = next
      }
    }
    lines.push(line)
  }
  return lines
}
