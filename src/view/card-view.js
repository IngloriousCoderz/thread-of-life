import { t } from "../i18n.js"

/**
 * The cards of a chapter's story: a title card before it starts and a card when it
 * is complete, drawn over the middle of the tank. Each card is an entity with the
 * catalogue keys of its `title`, `text` and `button`, and a `height`; the game's
 * state machine adds and removes them, and a state's card has the state's id.
 * While a card is up, only its button (or Space) goes on: other clicks do nothing.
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
const TITLE_SIZE = 22
const MIN_TITLE_SIZE = 16

export function renderCard(entity, ctx, api) {
  const size = api.getEntity("game").size
  const [width, depth] = size
  const title = t(entity.title)
  const text = entity.text ? t(entity.text) : ""
  const label = entity.button && t(entity.button)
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
  // a title too long in some language shrinks to fit the card
  for (let points = TITLE_SIZE; points >= MIN_TITLE_SIZE; points--) {
    ctx.font = `bold ${points}px sans-serif`
    if (ctx.measureText(title).width <= WIDTH - 2 * PADDING) break
  }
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

/** The card shown in the game's current state, if any. */
export function shownCard(api) {
  const card = api.getEntity(api.getEntity("game").state)
  return card?.type === "Card" ? card : null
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
