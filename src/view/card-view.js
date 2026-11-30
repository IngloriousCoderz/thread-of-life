import { button, pressable } from "@inglorious/engine/behaviors/ui/button.js"
import { renderButton } from "@inglorious/renderer-2d/form/button.js"
import { renderText } from "@inglorious/renderer-2d/text.js"

import { t } from "../i18n.js"

/**
 * The cards of a chapter's story: a title card before it starts and a card when it
 * is complete, centred on its position, the middle of the tank. Each card is an entity with the
 * catalogue keys of its `title` and `text`, and a `height`; its button is an entity
 * of its own (`cardButton`): the engine's `button()` and `pressable()`, pressed
 * through its mouse and touch, notify the button's `action`. The game's state machine adds and removes both,
 * and a state's card has the state's id. The card's veil has a hitbox over the whole
 * tank (`veilOver`), so while it is up only its button (or Space) goes on: other
 * clicks land on the veil and do nothing.
 */

const VEIL = "rgba(4, 10, 20, 0.72)"
const PANEL = "rgba(8, 22, 38, 0.97)"
const BORDER = "rgba(255, 226, 140, 0.85)"
const GOLD = "rgb(255, 226, 140)"
const TITLE = "rgba(255, 240, 200, 1)"
const TEXT = "rgba(255, 255, 255, 0.88)"
const BUTTON_WIDTH = 220
const BUTTON_HEIGHT = 38
const PADDING = 28
const WIDTH = 520
const LINE = 22
const TITLE_SIZE = 22
const MIN_TITLE_SIZE = 16

export function renderCard(entity, ctx, api) {
  const [width, depth] = api.getEntity("game").size
  const title = t(entity.title)
  const text = entity.text ? t(entity.text) : ""
  const { left, top, height } = cardLayout(entity)

  ctx.save()
  ctx.fillStyle = VEIL
  ctx.fillRect(-width / 2, -depth / 2, width, depth)

  ctx.fillStyle = PANEL
  ctx.fillRect(left, top, WIDTH, height)
  ctx.strokeStyle = BORDER
  ctx.lineWidth = 1.5
  ctx.strokeRect(left, top, WIDTH, height)

  const textWidth = WIDTH - 2 * PADDING
  ctx.save()
  ctx.translate(0, top + PADDING)
  // a title too long in some language shrinks to fit the card
  renderText(
    {
      value: title,
      size: TITLE_SIZE,
      weight: "bold",
      color: TITLE,
      textAlign: "center",
      maxWidth: textWidth,
      fit: true,
      minSize: MIN_TITLE_SIZE,
    },
    ctx,
  )
  ctx.restore()

  ctx.translate(left + PADDING, top + PADDING + 40)
  renderText(
    {
      value: text,
      size: 15,
      lineHeight: LINE,
      color: TEXT,
      maxWidth: textWidth,
    },
    ctx,
  )
  ctx.restore()
}

/**
 * The collisions of a card's veil over a tank of `[width, depth]`, the card being in
 * its middle: it covers the tank, so the pointer lands on the card instead of the
 * scene (`scenePress` does not fire), while only the button, drawn above it, can be
 * pressed.
 */
export function veilOver([width, depth]) {
  const veil = { shape: "rectangle", size: [width, 0, depth] }
  return { hitbox: veil, touch: veil }
}

/**
 * A card's button, as an entity at the bottom of the card. Its `label` is a catalogue
 * key, and pressing it notifies `action`.
 */
export function cardButton(card, { id, label, action }) {
  const { button } = cardLayout(card)
  const [x, , z] = card.position
  return {
    type: "CardButton",
    id,
    label,
    action,
    layer: card.layer + 1,
    position: [
      x + button.x + button.width / 2,
      0,
      z - (button.y + button.height / 2),
    ],
    size: [button.width, 0, button.height],
    collisions: {
      hitbox: { shape: "rectangle" },
      touch: { shape: "rectangle" },
    },
  }
}

/**
 * A card's button: the engine's button, which notifies its action when pressed by the
 * mouse or a finger and lights up under the pointer, drawn in the card's gold with
 * its label translated.
 */
export const CardButton = [
  button(),
  pressable(),
  {
    render(entity, ctx) {
      renderButton(
        {
          ...entity,
          label: t(entity.label),
          color: GOLD,
          labelColor: TITLE,
          labelSize: 15,
        },
        ctx,
      )
    },
  },
]

/** The card shown in the game's current state, if any. */
export function shownCard(api) {
  const card = api.getEntity(api.getEntity("game").state)
  return card?.type === "Card" ? card : null
}

/**
 * Where a card's panel and button go, from its centre, in canvas coordinates (y grows
 * downwards): the panel is as tall as the card's `height`, its button at the bottom.
 */
export function cardLayout({ height }) {
  const top = -height / 2
  return {
    left: -WIDTH / 2,
    top,
    height,
    button: {
      x: -BUTTON_WIDTH / 2,
      y: top + height - PADDING - BUTTON_HEIGHT,
      width: BUTTON_WIDTH,
      height: BUTTON_HEIGHT,
    },
  }
}
