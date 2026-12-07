import { button, pressable } from "@inglorious/engine/behaviors/ui/button.js"
import { renderText } from "@inglorious/renderer-2d/shapes/text.js"

import { t } from "../i18n.js"
import { drawGutter } from "./desk.js"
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
 * `text` (menus have none), and a `height`; its buttons are entities of their own
 * (`cardButtons`): the engine's `button()`, pressed through its mouse and touch,
 * notifies the button's `event`. The game's state machine adds and removes them,
 * and a state's card has the state's id. The card's veil has a hitbox over the whole
 * tank (`veilOver`), so while it is up only its button (or Space) goes on: other
 * clicks land on the veil and do nothing.
 *
 * A card is a page of the book laid over the veiled drop (`page.js`). A chapter's
 * title card heads its page as the mockup's does: the chapter's number in small
 * spaced capitals, its name, the book's emblem, the text, and the goal in italics.
 * The start screen (`fullscreen`) is the book's title page, laid out as a real
 * book's (`renderTitlePage`).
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

const BUTTON_WIDTH = 220
const BUTTON_HEIGHT = 38
const PADDING = 28
const GAP = 12
const HEADER = 48 // the title, above the text or the buttons
const WIDTH = 520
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
  text: 124,
  numberSize: 12,
  spacing: "3px",
  emblemWidth: 100,
}
// the title page: the frontispiece on the left page, the title on the right one
const TITLE_PAGE = {
  quote: -125,
  emblem: -30,
  emblemWidth: 230,
  sketch: 75,
  name: -215,
  nameSize: 46,
  rule: -142,
  ruleWidth: 60,
  part: -124,
  partName: -100,
  partNameSize: 28,
  description: -50,
  columnWidth: 290,
  smallSize: 13,
}

export function renderCard(entity, ctx, api) {
  const [width, depth] = api.getEntity("game").size
  if (entity.fullscreen) {
    renderTitlePage(entity, ctx, width, depth)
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

/**
 * The start screen, the book's title page, laid out as a real book's: the left page
 * a frontispiece, Darwin's "I think" bush with its caption; the right page the
 * title, the part of the book this is and what it is about, with the buttons
 * (placed by the card's `column`) under them.
 */
export function renderTitlePage(entity, ctx, width, depth) {
  const { page } = theme
  const left = -width / 4
  const right = width / 4
  const T = TITLE_PAGE

  ctx.save()
  // the plate is the book's own page, with its fold, where the book has one
  const book = Boolean(theme.desk.book)
  drawPage(ctx, -width / 2, -depth / 2, width, depth, { laid: !book })
  ctx.save()
  ctx.translate(-width / 2, depth / 2)
  drawGutter(ctx, { params: { width, depth } }, { paper: true })
  ctx.restore()

  // the frontispiece
  ctx.textAlign = "center"
  ctx.textBaseline = "top"
  ctx.fillStyle = page.sepia
  ctx.font = fontOf("text", 18, { italic: true })
  ctx.fillText(t("title.quote"), left, T.quote)
  drawBush(ctx, page.sepia, left, T.emblem, T.emblemWidth)
  ctx.font = fontOf("text", T.smallSize, { italic: true })
  ctx.fillText(t("title.sketch"), left, T.sketch)

  // the title
  ctx.save()
  ctx.translate(right, T.name)
  renderText(
    {
      value: t(entity.title),
      size: T.nameSize,
      font: familyOf("display"),
      weight: "bold",
      color: page.ink,
      textAlign: "center",
      maxWidth: T.columnWidth,
      fit: true,
      minSize: MIN_TITLE_SIZE,
    },
    ctx,
  )
  ctx.restore()
  ctx.strokeStyle = page.sepia
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(right - T.ruleWidth / 2, T.rule)
  ctx.lineTo(right + T.ruleWidth / 2, T.rule)
  ctx.stroke()
  drawSpaced(ctx, t("title.part"), right, T.part)
  ctx.save()
  ctx.translate(right, T.partName)
  renderText(
    {
      value: t("title.partName"),
      size: T.partNameSize,
      font: familyOf("display"),
      weight: "bold",
      color: page.ink,
      textAlign: "center",
      maxWidth: T.columnWidth,
      fit: true,
      minSize: MIN_TITLE_SIZE,
    },
    ctx,
  )
  ctx.restore()
  drawLines(ctx, t("title.description"), {
    x: right,
    y: T.description,
    width: T.columnWidth,
    font: fontOf("text", TEXT_SIZE - 1, { italic: true }),
    color: page.sepia,
    align: "center",
    line: LINE - 2,
  })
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
 * card is a menu (`stack`). A `column` (`{ x, y, width }`) stacks them that wide,
 * centred on its point instead: the title page's, on its right page.
 */
export function cardLayout({ height, buttons = 1, stack = false, column }) {
  const top = -height / 2
  const stacked = buttons * (BUTTON_HEIGHT + GAP) - GAP
  const bottom = column ? column.y + stacked / 2 : top + height - PADDING
  const middle = column ? column.x : 0
  const width = column
    ? column.width
    : stack
      ? WIDTH - 2 * PADDING
      : BUTTON_WIDTH
  const row = buttons * (BUTTON_WIDTH + GAP) - GAP
  return {
    left: -WIDTH / 2,
    top,
    height,
    buttons: Array.from({ length: buttons }, (_, index) =>
      stack
        ? {
            x: middle - width / 2,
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
