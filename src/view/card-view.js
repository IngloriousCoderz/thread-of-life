import { button, pressable } from "@inglorious/engine/behaviors/ui/button.js"
import { renderText } from "@inglorious/renderer-2d/shapes/text.js"

import { t } from "../i18n.js"
import { drawGutter } from "./desk.js"
import { drawBush, drawButton, drawPage } from "./page.js"
import { familyOf, theme } from "./theme.js"

/**
 * The cards of the game's story: a chapter's title card and the card when it is
 * complete, the menu and the chapter selector, centred on their position, the middle
 * of the tank. Each card is an entity with the catalogue keys of its `title` and
 * `text` (menus have none), and a `height`; its buttons are entities of their own
 * (`cardButtons`): the engine's `button()`, pressed through its mouse and touch,
 * notifies the button's `event`. The game's state machine adds and removes them,
 * and a state's card has the state's id. The card's veil has a hitbox over the whole
 * tank (`veilOver`), so while it is up only its button (or Space) goes on: other
 * clicks land on the veil and do nothing.
 *
 * A card is a page of the book laid over the veiled drop (`page.js`); the start
 * screen, a fullscreen card, is a whole page, with the book's emblem under its title.
 */

/**
 * The buttons that open the soup's panels, at the bottom corners of the tank: the
 * Legend's at the left, the Traits' at the right; each panel opens just above its
 * button.
 */
export const PANEL_BUTTON = { width: 110, height: 32, margin: 16 }

const BUTTON_WIDTH = 220
const BUTTON_HEIGHT = 38
const PADDING = 28
const GAP = 12
const HEADER = 48 // the title, above the text or the buttons
const WIDTH = 520
const LINE = 22
const TITLE_SIZE = 28
const MIN_TITLE_SIZE = 18
const FULLSCREEN_TITLE_SIZE = 48
const TEXT_SIZE = 15
const BUTTON_TEXT_SIZE = 16
const FULLSCREEN_TITLE_ABOVE = 130 // the large title stands clear above the buttons
const EMBLEM = { width: 170, above: 36 } // the bush, between the title and the buttons

export function renderCard(entity, ctx, api) {
  const [width, depth] = api.getEntity("game").size
  const title = t(entity.title)
  const text = entity.text ? t(entity.text) : ""
  const { left, top, height } = cardLayout(entity)
  const { page } = theme

  ctx.save()
  // a fullscreen card is the whole view, with its title larger; others are a
  // page over the veiled scene
  if (entity.fullscreen) {
    // the plate is the book's own page, with its fold, where the book has one
    const book = Boolean(theme.desk.book)
    drawPage(ctx, -width / 2, -depth / 2, width, depth, { laid: !book })
    ctx.save()
    ctx.translate(-width / 2, depth / 2)
    drawGutter(ctx, { params: { width, depth } }, { paper: true })
    ctx.restore()
    drawBush(ctx, page.sepia, 0, top - EMBLEM.above, EMBLEM.width)
  } else {
    ctx.fillStyle = page.veil
    ctx.fillRect(-width / 2, -depth / 2, width, depth)
    drawPage(ctx, left, top, WIDTH, height)
  }

  const textWidth = WIDTH - 2 * PADDING
  ctx.save()
  ctx.translate(
    0,
    entity.fullscreen ? top - FULLSCREEN_TITLE_ABOVE : top + PADDING,
  )
  // a title too long in some language shrinks to fit the card
  renderText(
    {
      value: title,
      size: entity.fullscreen ? FULLSCREEN_TITLE_SIZE : TITLE_SIZE,
      font: familyOf("display"),
      weight: "bold",
      color: page.ink,
      textAlign: "center",
      maxWidth: textWidth,
      fit: true,
      minSize: MIN_TITLE_SIZE,
    },
    ctx,
  )
  ctx.restore()

  // a menu's line of text is centred, as its title and buttons are
  ctx.translate(entity.stack ? 0 : left + PADDING, top + PADDING + HEADER)
  renderText(
    {
      value: text,
      size: TEXT_SIZE,
      font: familyOf("text"),
      lineHeight: LINE,
      color: page.ink,
      maxWidth: textWidth,
      ...(entity.stack && { textAlign: "center" }),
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
 * A card's buttons, as entities at the bottom of the card: side by side, or stacked
 * when the card is a menu (`stack`). Each has a catalogue key for its `label`, and
 * pressing it notifies its `event`, with its `payload` if it has one.
 */
export function cardButtons(card, buttons) {
  const { buttons: places } = cardLayout({ ...card, buttons: buttons.length })
  const [x, , z] = card.position
  return buttons.map(({ id, label, event, payload }, index) => {
    const place = places[index]
    return {
      type: "CardButton",
      id,
      label,
      event,
      payload,
      layer: card.layer + 1,
      position: [
        x + place.x + place.width / 2,
        0,
        z - (place.y + place.height / 2),
      ],
      size: [place.width, 0, place.height],
      collisions: {
        hitbox: { shape: "rectangle" },
        touch: { shape: "rectangle" },
      },
    }
  })
}

/** How tall a menu card is: its title, `lines` of text, and its stacked buttons. */
export function menuHeight(buttons, lines = 0) {
  return (
    HEADER +
    lines * (LINE + GAP) +
    PADDING +
    buttons * (BUTTON_HEIGHT + GAP) -
    GAP +
    PADDING
  )
}

/**
 * A card's button: the engine's button, which notifies its event (with its payload)
 * when pressed by the mouse or a finger and lights up under the pointer, drawn as a
 * button of the book with its label translated. The soup's panel buttons (Legend,
 * Traits) are card buttons too.
 */
export const CardButton = [
  button(),
  pressable(),
  {
    render(entity, ctx) {
      const [width, , height] = entity.size
      drawButton(ctx, {
        width,
        height,
        label: t(entity.label),
        size: BUTTON_TEXT_SIZE,
        state: entity.state,
        hovered: entity.hovered,
      })
    },
  },
]

/**
 * An invisible veil over the tank that notifies its `event` when pressed: a click
 * anywhere, not on the scene, as in a cutscene that a click skips.
 */
export const Veil = [button(), pressable()]

/** The card shown in the game's current state, if any. */
export function shownCard(api) {
  const card = api.getEntity(api.getEntity("game").state)
  return card?.type === "Card" ? card : null
}

/**
 * Where a card's panel and buttons go, from its centre, in canvas coordinates (y
 * grows downwards): the panel is as tall as the card's `height`, its `buttons` (one
 * if not said) at the bottom, side by side, or stacked as wide as the text if the
 * card is a menu (`stack`).
 */
export function cardLayout({ height, buttons = 1, stack = false }) {
  const top = -height / 2
  const bottom = top + height - PADDING
  const width = stack ? WIDTH - 2 * PADDING : BUTTON_WIDTH
  const row = buttons * (BUTTON_WIDTH + GAP) - GAP
  return {
    left: -WIDTH / 2,
    top,
    height,
    buttons: Array.from({ length: buttons }, (_, index) =>
      stack
        ? {
            x: -width / 2,
            y: bottom - (buttons - index) * (BUTTON_HEIGHT + GAP) + GAP,
            width,
            height: BUTTON_HEIGHT,
          }
        : {
            x: -row / 2 + index * (BUTTON_WIDTH + GAP),
            y: bottom - BUTTON_HEIGHT,
            width,
            height: BUTTON_HEIGHT,
          },
    ),
  }
}
