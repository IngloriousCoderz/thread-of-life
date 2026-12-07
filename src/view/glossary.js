import { t } from "../i18n.js"
import { drawPage, PAGE_PADDING } from "./page.js"
import { fontOf, theme } from "./theme.js"

/**
 * Words the player may not know, explained where they read them. A catalogue marks
 * one as `[shown words](term)`, `term` being a key of the interface's `glossary`
 * (its `name` and `text`); the text is laid out (`layOut`) and drawn (`drawLines`)
 * with each marked word underlined with dots, and with the pointer over one, its
 * definition opens in a small page beside it (`drawTip`). On a touch screen it opens
 * while a finger rests on the word.
 *
 * Only the texts that are drawn through here may carry marks: the cards' texts and
 * the legend's entries (a test checks the catalogues).
 */

const MARK = /\[([^\]]+)\]\(([a-z-]+)\)/g
const UNDERLINE = { offset: 1, width: 1, dash: [1.5, 2] }
const TIP = {
  width: 300,
  padding: PAGE_PADDING, // inside the page's rules
  gap: 6, // between the word and its page
  nameSize: 15,
  textSize: 13,
  line: 17,
  header: 22, // the name, above the text
}

/** `text` without its marks, as the player reads it. */
export function plainText(text) {
  return text.replace(MARK, "$1")
}

/** The glossary's terms marked in `text`. */
export function markedTerms(text) {
  return Array.from(text.matchAll(MARK), ([, , term]) => term)
}

/**
 * `text` wrapped to `width` in the context's font, as `wrapLines` does: a line per
 * paragraph at least, blank lines kept. Each line is its `width` and its `pieces`,
 * runs of text with the `term` they belong to, if any, and their `x` from the line's
 * start.
 */
export function layOut(ctx, text, width) {
  const space = ctx.measureText(" ").width
  return text.split("\n").flatMap((paragraph) => {
    const lines = []
    let line = { pieces: [], width: 0 }
    for (const word of wordsOf(paragraph)) {
      const wordWidth = word.reduce(
        (sum, piece) => sum + ctx.measureText(piece.text).width,
        0,
      )
      const start = line.pieces.length ? line.width + space : 0
      if (line.pieces.length && start + wordWidth > width) {
        lines.push(line)
        line = { pieces: [], width: 0 }
      }
      let x = line.pieces.length ? line.width + space : 0
      for (const piece of word) {
        line.pieces.push({ ...piece, x })
        x += ctx.measureText(piece.text).width
      }
      line.width = x
    }
    lines.push(line)
    return lines
  })
}

/**
 * Draws laid out `lines` from `y` down, `line` apart, aligned on `x` as `align`
 * says ("left" or "center"), in the context's font and fill, the marked words
 * underlined, the one under `pointer` (in the context's coordinates) in sepia.
 * @returns {{ term: string, rect: number[] } | null} The marked word under the
 *   pointer, its `rect` as `[left, top, width, height]`.
 */
export function drawLines(ctx, lines, { x, y, line, align, pointer }) {
  let hovered = null
  ctx.save()
  ctx.textAlign = "left"
  ctx.textBaseline = "top"
  const ink = ctx.fillStyle
  lines.forEach(({ pieces, width }, index) => {
    const left = align === "center" ? x - width / 2 : x
    const top = y + index * line
    for (const piece of pieces) {
      const pieceWidth = ctx.measureText(piece.text).width
      const rect = [left + piece.x, top, pieceWidth, line]
      const over = piece.term && pointer && isInside(pointer, rect)
      if (over) hovered = { term: piece.term, rect }
      ctx.fillStyle = over ? theme.page.sepia : ink
      ctx.fillText(piece.text, rect[0], top)
      if (piece.term) underline(ctx, rect, top)
    }
  })
  ctx.restore()
  return hovered
}

/**
 * The definition of `term` in a small page beside its word (`rect`), above it if
 * there is room within `bounds` (`[left, top, right, bottom]`), else below.
 */
export function drawTip(ctx, { term, rect }, bounds) {
  const [left, top, right, bottom] = bounds
  const { padding, width, line, header } = TIP
  ctx.save()
  ctx.font = fontOf("text", TIP.textSize)
  const lines = layOut(ctx, t(`glossary.${term}.text`), width - 2 * padding)
  const height = 2 * padding + header + lines.length * line
  const [wordX, wordY, wordWidth, wordHeight] = rect
  const x = clamp(wordX + wordWidth / 2 - width / 2, left, right - width)
  const above = wordY - TIP.gap - height
  const y =
    above >= top
      ? above
      : Math.min(wordY + wordHeight + TIP.gap, bottom - height)

  drawPage(ctx, x, y, width, height)
  ctx.fillStyle = theme.page.ink
  ctx.textAlign = "left"
  ctx.textBaseline = "top"
  ctx.font = fontOf("display", TIP.nameSize, { weight: 700 })
  ctx.fillText(t(`glossary.${term}.name`), x + padding, y + padding)
  ctx.font = fontOf("text", TIP.textSize)
  drawLines(ctx, lines, {
    x: x + padding,
    y: y + padding + header,
    line,
    align: "left",
  })
  ctx.restore()
}

/**
 * A pointer in the world, `[x, y, z]`, in the coordinates an entity at `position`
 * draws in: from its position, y downwards.
 */
export function pointerFrom(pointer, [x, , z] = [0, 0, 0]) {
  return pointer ? [pointer[0] - x, z - pointer[2]] : null
}

/** The words of a paragraph, each a list of pieces: a marked word may carry punctuation. */
function wordsOf(paragraph) {
  const words = [[]]
  let at = 0
  const add = (text, term) =>
    text.split(" ").forEach((part, index) => {
      if (index > 0) words.push([])
      if (part) words.at(-1).push({ text: part, term })
    })
  for (const match of paragraph.matchAll(MARK)) {
    add(paragraph.slice(at, match.index), null)
    add(match[1], match[2])
    at = match.index + match[0].length
  }
  add(paragraph.slice(at), null)
  return words.filter((word) => word.length)
}

/** A dotted line under a word, just below the letters (the context's `textBaseline` is "top"). */
function underline(ctx, [x, , width], top) {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(ctx.font)?.[1] ?? 0)
  const y = top + size + UNDERLINE.offset
  ctx.save()
  ctx.strokeStyle = theme.page.sepia
  ctx.lineWidth = UNDERLINE.width
  ctx.setLineDash(UNDERLINE.dash)
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + width, y)
  ctx.stroke()
  ctx.restore()
}

function isInside([px, py], [x, y, width, height]) {
  return px >= x && px <= x + width && py >= y && py <= y + height
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}
