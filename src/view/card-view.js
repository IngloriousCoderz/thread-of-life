import { button, pressable } from "@inglorious/engine/behaviors/ui/button.js"
import { cardLayout } from "@inglorious/renderer-2d/form/card.js"
import { renderText } from "@inglorious/renderer-2d/shapes/text.js"

import { t } from "../i18n.js"
import { renderContents } from "./contents.js"
import {
  drawLines as drawMarkedLines,
  drawTip,
  layOut,
  pointerFrom,
} from "./glossary.js"
import { drawBush, drawButton, drawPage } from "./page.js"
import { familyOf, fontOf, theme } from "./theme.js"

/**
 * The cards of the game's story: a chapter's title card and the card when it is
 * complete, the menu and the chapter selector, centred on their position, the middle
 * of the tank. Each card is an entity with the catalogue keys of its `title` and
 * `text` (menus have none), and a `size` (`CARD_WIDTH` wide); its buttons are
 * entities of their own, placed by forge's `cardButtons` (`renderer-2d/form/card.js`,
 * side by side, stacked for a menu, or in a `column`): the engine's `button()`,
 * pressed through its mouse and touch, notifies the button's `event`. The game's
 * state machine adds and removes them, and a state's card has the state's id. The
 * card's veil has a hitbox over the whole tank (forge's `veilOver`), so while it is
 * up only its button (or Space) goes on: other clicks land on the veil and do
 * nothing.
 *
 * A card is a page of the book laid over the veiled drop (`page.js`). A chapter's
 * title card heads its page as the mockup's does: the chapter's number in small
 * spaced capitals, its name, the book's emblem, the text, and the goal in italics.
 * The start screen (`cover`) is drawn by the stage behind the plate (`stage.js`):
 * its card only clears the plate for it. The chapters (`contents`) are the book's
 * contents or the vent's depth chart, over the whole plate (`contents.js`).
 *
 * Words marked in a card's text open their definition under the pointer
 * (`glossary.js`).
 */

/**
 * The buttons that open the soup's panels, at the bottom corners of the tank: the
 * Legend's at the left, the Traits' at the right; each panel opens just above its
 * button.
 */
export const PANEL_BUTTON = { width: 110, height: 32, margin: 16 }

// forge's card defaults (`cardLayout`), which the game's cards use as they are
const BUTTON_HEIGHT = 38
const PADDING = 28
const GAP = 12
const HEADER = 48 // the title, above the text or the buttons
const WIDTH = 520
/** A card's width: forge's `cardLayout` lays out a card of `size: [CARD_WIDTH, height]`. */
export const CARD_WIDTH = WIDTH
const LINE = 22
const TITLE_SIZE = 28
const MIN_TITLE_SIZE = 18
const TEXT_SIZE = 15
const BUTTON_TEXT_SIZE = 16
// a chapter's title card: the chapter's number, its name, the emblem, then the text
const INTRO = {
  number: 0,
  title: 22,
  emblem: 88,
  text: 140, // clear of the emblem
  numberSize: 12,
  spacing: "3px",
  emblemWidth: 100,
}
export function renderCard(entity, ctx, api) {
  const [width, depth] = api.getEntity("game").size
  if (entity.cover) {
    // the plate left clear, for the stage behind it
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.restore()
    return
  }
  if (entity.contents) {
    renderContents(entity, ctx, width, depth)
    return
  }
  const title = t(entity.title)
  const text = entity.text ? t(entity.text) : ""
  const { left, top, height } = cardLayout(entity)
  const { page } = theme
  const intro = entity.number != null
  const textWidth = WIDTH - 2 * PADDING
  const pointer = pointerFrom(api.getEntity("brush")?.pointer, entity.position)

  ctx.save()
  ctx.fillStyle = page.veil
  ctx.fillRect(-width / 2, -depth / 2, width, depth)
  drawPage(ctx, left, top, WIDTH, height)

  if (intro) {
    drawSpaced(
      ctx,
      t("story.chapter", { number: entity.number }),
      0,
      top + PADDING + INTRO.number,
    )
    drawBush(
      ctx,
      page.sepia,
      0,
      top + PADDING + INTRO.emblem,
      INTRO.emblemWidth,
    )
  }

  ctx.save()
  ctx.translate(0, top + PADDING + (intro ? INTRO.title : 0))
  // a title too long in some language shrinks to fit the card
  renderText(
    {
      value: title,
      size: TITLE_SIZE,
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
  const textTop = top + PADDING + (intro ? INTRO.text : HEADER)
  const { lines, hovered } = drawLines(ctx, text, {
    x: entity.stack ? 0 : left + PADDING,
    y: textTop,
    width: textWidth,
    font: fontOf("text", TEXT_SIZE),
    color: page.ink,
    align: entity.stack ? "center" : "left",
    pointer,
  })
  if (entity.goal) {
    drawLines(ctx, t(entity.goal), {
      x: 0,
      y: textTop + lines * LINE + GAP,
      width: textWidth,
      font: fontOf("text", TEXT_SIZE, { italic: true }),
      color: page.sepia,
      align: "center",
    })
  }
  if (hovered) {
    drawTip(ctx, hovered, [-width / 2, -depth / 2, width / 2, depth / 2])
  }
  ctx.restore()
}

/** Small capitals spaced apart, in sepia, centred on `x` from `y` down. */
function drawSpaced(ctx, text, x, y) {
  ctx.save()
  ctx.fillStyle = theme.page.sepia
  ctx.font = fontOf("text", INTRO.numberSize, { weight: 600 })
  ctx.letterSpacing = INTRO.spacing
  ctx.textAlign = "center"
  ctx.textBaseline = "top"
  ctx.fillText(text.toLocaleUpperCase(), x, y)
  ctx.restore()
}

/**
 * Text wrapped to `width`, from `y` down, aligned on `x` as `align` says, its marked
 * words underlined (`glossary.js`).
 * @returns {{ lines: number, hovered: Object | null }} How many lines it took, blank
 *   lines between paragraphs too, and the marked word under `pointer`, if any.
 */
function drawLines(
  ctx,
  text,
  { x, y, width, font, color, align, line = LINE, pointer = null },
) {
  if (!text) return { lines: 0, hovered: null }
  ctx.save()
  ctx.font = font
  ctx.fillStyle = color
  const lines = layOut(ctx, text, width)
  const hovered = drawMarkedLines(ctx, lines, { x, y, line, align, pointer })
  ctx.restore()
  return { lines: lines.length, hovered }
}

/**
 * How tall a story card must be for its text to clear its buttons: the header (the
 * chapter's number, name and emblem on a title card), the `text` and the `goal`
 * wrapped as `renderCard` wraps them, then the buttons' row. Measured in the
 * fonts the player's browser has, since a wider font wraps into one more line (it
 * overlapped the buttons on an older Mac); 0 where there is no canvas to measure
 * with, as in the tests.
 */
export function storyCardHeight({ text, goal, intro = false }) {
  const ctx = measuringContext()
  if (!ctx) return 0
  const width = WIDTH - 2 * PADDING
  const linesOf = (value, font) => {
    if (!value) return 0
    ctx.font = font
    return layOut(ctx, value, width).length
  }
  const textLines = linesOf(text, fontOf("text", TEXT_SIZE))
  const goalLines = linesOf(goal, fontOf("text", TEXT_SIZE, { italic: true }))
  return (
    PADDING +
    (intro ? INTRO.text : HEADER) +
    textLines * LINE +
    (goalLines ? GAP + goalLines * LINE : 0) +
    GAP +
    BUTTON_HEIGHT +
    PADDING
  )
}

let measuring
/** A 2D context only for measuring text, or null without a real canvas (jsdom). */
function measuringContext() {
  if (measuring !== undefined) return measuring
  measuring = null
  if (typeof OffscreenCanvas !== "undefined") {
    measuring = new OffscreenCanvas(1, 1).getContext("2d")
  } else if (
    typeof document !== "undefined" &&
    !navigator.userAgent.includes("jsdom")
  ) {
    measuring = document.createElement("canvas").getContext("2d")
  }
  return measuring
}

/**
 * A menu's stacked buttons, a little slimmer than a card's so the pause menu's ten
 * fit on the page.
 */
const HAND = "hand" // the engine's cursor over something to press

export const MENU_BUTTON = { height: 32, gap: 8 }

/** How tall a menu card is: its title, `lines` of text, and its stacked buttons. */
export function menuHeight(buttons, lines = 0) {
  return (
    HEADER +
    lines * (LINE + GAP) +
    PADDING +
    buttons * (MENU_BUTTON.height + MENU_BUTTON.gap) -
    MENU_BUTTON.gap +
    PADDING
  )
}

/**
 * A card's button: the engine's button, which notifies its event (with its payload)
 * when pressed by the mouse or a finger and lights up under the pointer, drawn as a
 * button of the book with its label translated. The soup's panel buttons (Legend,
 * Traits) are card buttons too.
 */
export const CardButton = [button(), pressable(), { render: renderButton }]

/**
 * A card button that stands only while the soup says so: while its soup entity's
 * `releasable` is false it is not drawn and nothing presses it (no collisions), so
 * a press reaches what is under it. Chapter 7's "Change cell", hidden while choosing.
 */
export const SoupButton = [
  ...CardButton,
  {
    tick(entity, _, api) {
      const shown = Boolean(api.getEntity("soup")?.releasable)
      if (shown === !entity.hidden) return
      entity.hidden = !shown
      entity.hovered = false
      if (shown) entity.collisions = entity.shownCollisions
      else {
        entity.shownCollisions ??= entity.collisions
        entity.collisions = {}
      }
    },

    render(entity, ctx) {
      if (!entity.hidden) renderButton(entity, ctx)
    },
  },
]

function renderButton(entity, ctx) {
  const [width, , height] = entity.size
  drawButton(ctx, {
    width,
    height,
    label: t(entity.label),
    size: BUTTON_TEXT_SIZE,
    state: entity.state,
    hovered: entity.hovered,
  })
}

/**
 * An invisible veil over the tank that notifies its `event` when pressed: a click
 * anywhere, not on the scene, as in a cutscene that a click skips.
 */
export const Veil = [button(), pressable()]

/**
 * Whether the pointer is the system's cursor rather than the brush's ring: while a
 * card is up, over anything there is to press (a button of the HUD: the engine's
 * `hover` puts up the hand), and while a panel is open over the soup, which waits
 * then and has nothing to stir or steer. A ring of the soup's colours is hard to
 * see on a page or a button.
 */
export function showsSystemCursor(api) {
  if (shownCard(api)) return true
  // the hand stays up until the mouse moves, even over a button just gone (the
  // card's "Begin") or hidden: only one still there counts
  const mouse = api.getEntity("mouse")
  const under = mouse?.cursor === HAND && api.getEntity(mouse.hoveredId)
  if (under && !under.hidden) return true
  const soup = api.getEntity("soup")
  return Boolean(soup?.legend || soup?.observatory)
}

/** The card shown in the game's current state, if any. */
export function shownCard(api) {
  const card = api.getEntity(api.getEntity("game").state)
  return card?.type === "Card" ? card : null
}
