import { BOOK, drawBook } from "../src/view/desk.js"
import { drawBush, drawButton, drawPage } from "../src/view/page.js"
import { fontOf, theme, withAlpha } from "../src/view/theme.js"

/*
 * The pictures the book mockups share (book-cover.js draws the opening in 2D,
 * book-webgl.js in 3D): the closed book's cover, and the spread it opens onto, chapter
 * 1 or the contents, in the book's units (the plate is 800 by 600).
 */

export const WORLD = { width: 800, depth: 600 }
export const OUTER = BOOK.paper + BOOK.edges * BOOK.edgeStep + BOOK.cover
export const MIDDLE = WORLD.width / 2
// the right half of the book, which is the whole book when closed
export const HALF = {
  width: WORLD.width / 2 + OUTER,
  height: WORLD.depth + 2 * OUTER,
}
export const TEXTURE = 3 // pixels per unit in the offscreen pictures
const GILT = ["#f3d88a", "#c9a24a", "#8a6a2a"]
export const CHAPTERS = [
  "Waiter, there's a replicator in my soup!",
  "It's getting hot in here",
  "Get a room!",
  "Am I getting fat?",
  "Pirate copies",
]
export const DONE = 2 // chapters completed, for the contents' ticks

/** The cover, and the two halves of the spread it opens onto, painted once. */
export function paintPictures(open) {
  return {
    cover: paint(HALF.width, HALF.height, (c) => drawCover(c)),
    spread: paint(WORLD.width + 2 * OUTER, HALF.height, (c) => {
      c.translate(OUTER, OUTER)
      drawBook(c, theme.desk.book, WORLD.width, WORLD.depth)
      if (open === "contents") drawContents(c)
      else drawFirstChapter(c)
    }),
  }
}

export function paint(width, height, draw) {
  const picture = document.createElement("canvas")
  picture.width = Math.ceil(width * TEXTURE)
  picture.height = Math.ceil(height * TEXTURE)
  const c = picture.getContext("2d")
  c.scale(TEXTURE, TEXTURE)
  draw(c)
  return picture
}

/**
 * The front board, in the right half's units (x from the middle of the spine): emerald
 * leather lit from the top left, a gilt double frame, the title and the bush
 * stamped in gilt (a cover has the book's title and a picture, not its parts'), and the buttons as gilt-stamped panels.
 */
export function drawCover(c, { spine: withSpine = true } = {}) {
  const { book } = theme.desk
  const { width, height } = HALF
  // where the board meets the spine: none on a board alone (the 3D book's)
  const board = withSpine ? BOOK.spine : 0
  const middle = board + (width - board) / 2

  c.fillStyle = book.cover
  c.beginPath()
  c.roundRect(0, 0, width, height, [0, 10, 10, 0])
  c.fill()
  // the leather's grain, and the lamp from the top left
  const random = rng(1859)
  c.fillStyle = "rgba(0, 0, 0, 0.12)"
  for (let speck = 0; speck < 2600; speck++) {
    c.fillRect(random() * width, random() * height, 0.8, 0.8)
  }
  const light = c.createLinearGradient(0, 0, width, height)
  light.addColorStop(0, "rgba(255, 255, 255, 0.10)")
  light.addColorStop(1, "rgba(0, 0, 0, 0.25)")
  c.fillStyle = light
  c.fill()
  // the spine, rounder and darker, and its joint
  if (withSpine) drawSpine(c, board, height)

  // a double gilt frame round the board, with a small bush in each corner
  for (const [inset, lineWidth] of [
    [16, 1.4],
    [22, 0.6],
  ]) {
    c.strokeStyle = gilt(c, 0, height)
    c.lineWidth = lineWidth
    c.strokeRect(
      board + inset,
      inset,
      width - board - 2 * inset,
      height - 2 * inset,
    )
  }

  // a cover has the book's title and a picture, not its parts' titles
  stamp(c, "Thread", middle, 130, fontOf("display", 64, { weight: 700 }))
  stamp(c, "of Life", middle, 200, fontOf("display", 64, { weight: 700 }))
  c.strokeStyle = gilt(c, 240, 242)
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(middle - 40, 248)
  c.lineTo(middle + 40, 248)
  c.stroke()
  drawBush(c, GILT[1], middle, 340, 190)

  const labels = ["Play", "Chapters", "Language"]
  labels.forEach((label, index) => {
    drawStampedButton(c, label, middle, 480 + index * 52, 200, 38, index === 0)
  })
}

/** A button stamped into the leather: a gilt outline, the label in gilt, brighter under the pointer. */
function drawStampedButton(c, label, x, y, width, height, hovered) {
  c.save()
  c.beginPath()
  c.roundRect(x - width / 2, y - height / 2, width, height, height / 2)
  // pressed into the leather: dark on the upper edge, lit on the lower
  c.fillStyle = hovered ? "rgba(232, 200, 114, 0.16)" : "rgba(0, 0, 0, 0.18)"
  c.fill()
  c.strokeStyle = "rgba(0, 0, 0, 0.5)"
  c.lineWidth = 2
  c.stroke()
  c.strokeStyle = gilt(c, y - height / 2, y + height / 2)
  c.lineWidth = hovered ? 1.6 : 1.1
  c.stroke()
  c.restore()
  stamp(c, label, x, y + 1, fontOf("text", 17, { weight: 600 }))
}

/** Text tooled in gilt, centred on `x`: a dark line under it, pressed in, then the gold. */
function stamp(c, text, x, y, font, spacing = "0px") {
  c.save()
  c.font = font
  c.letterSpacing = spacing
  c.textAlign = "center"
  c.textBaseline = "middle"
  c.fillStyle = "rgba(0, 0, 0, 0.55)"
  c.fillText(text, x, y + 1.2)
  const size = Number.parseFloat(/(\d+)px/.exec(font)[1])
  c.fillStyle = gilt(c, y - size / 2, y + size / 2)
  c.fillText(text, x, y)
  c.restore()
}

function gilt(c, top, bottom) {
  const gradient = c.createLinearGradient(0, top, 0, bottom)
  gradient.addColorStop(0, GILT[0])
  gradient.addColorStop(0.55, GILT[1])
  gradient.addColorStop(1, GILT[2])
  return gradient
}

/** Play: the drop across the open book, chapter 1's title card over it. */
export function drawFirstChapter(c, { gutter = true } = {}) {
  const water = c.createRadialGradient(400, 300, 50, 400, 300, 520)
  water.addColorStop(0, theme.drop.water)
  water.addColorStop(1, theme.drop.waterEdge)
  c.fillStyle = water
  c.fillRect(0, 0, WORLD.width, WORLD.depth)
  const random = rng(7)
  for (let mote = 0; mote < 700; mote++) {
    c.fillStyle = withAlpha(theme.drop.bricks[mote % 4], 0.3 + random() * 0.4)
    c.fillRect(random() * 800, random() * 600, 1.5, 1.5)
  }
  if (gutter) gutterShade(c, 0.35)

  const left = 140
  const top = 46
  drawPage(c, left, top, 520, 508)
  const { page } = theme
  centred(
    c,
    "CHAPTER 1",
    400,
    top + 34,
    fontOf("text", 12, { weight: 600 }),
    page.sepia,
    "3px",
  )
  centred(
    c,
    CHAPTERS[0],
    400,
    top + 66,
    fontOf("display", 24, { weight: 700 }),
    page.ink,
  )
  drawBush(c, page.sepia, 400, top + 122, 100)
  const text =
    "Four billion years ago, in the warm water around a volcanic vent, the bricks of life drifted about on their own: no molecule could copy itself yet. You are not one of them: you are the water."
  c.font = fontOf("text", 15)
  c.fillStyle = page.ink
  c.textAlign = "left"
  c.textBaseline = "top"
  wrap(c, text, 464).forEach((line, index) =>
    c.fillText(line, left + 28, top + 168 + index * 22),
  )
  centred(
    c,
    "Goal: build a strand 32 bricks long.",
    400,
    top + 300,
    fontOf("text", 15, { italic: true }),
    page.sepia,
  )
  c.save()
  c.translate(400, top + 508 - 28 - 19)
  drawButton(c, { width: 220, height: 38, label: "Begin", size: 16 })
  c.restore()
}

/**
 * Chapters: the contents, as a real book's: each part a heading, its chapters
 * beneath it, numbered, with dotted leaders to a tick where completed. The left page
 * is the frontispiece, as on the title page.
 */
export function drawContents(c) {
  const { page } = theme
  drawPage(c, 0, 0, WORLD.width, WORLD.depth, { laid: false })
  gutterShade(c, 0.3)

  // the frontispiece
  centred(
    c,
    "“I think”",
    200,
    200,
    fontOf("text", 18, { italic: true }),
    page.sepia,
  )
  drawBush(c, page.sepia, 200, 300, 220)
  centred(
    c,
    "After Darwin’s Notebook B, 1837",
    200,
    420,
    fontOf("text", 13, { italic: true }),
    page.sepia,
  )

  // the contents
  const left = 440
  const right = 770
  centred(
    c,
    "Contents",
    605,
    92,
    fontOf("display", 34, { weight: 700 }),
    page.ink,
  )
  c.strokeStyle = page.sepia
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(575, 124)
  c.lineTo(635, 124)
  c.stroke()

  let y = 168
  part(c, "PART I", "Out of the Goo", left, y)
  y += 46
  CHAPTERS.forEach((name, index) => {
    const hovered = index === DONE
    y = entry(c, index + 1, name, left + 18, right, y, index < DONE, hovered)
    y += 36
  })
  y += 22
  part(c, "PART II", "in preparation", left, y, true)
}

function part(c, number, name, x, y, faded = false) {
  const { page } = theme
  c.save()
  c.globalAlpha = faded ? 0.45 : 1
  c.font = fontOf("text", 12, { weight: 600 })
  c.letterSpacing = "3px"
  c.fillStyle = page.sepia
  c.textAlign = "left"
  c.textBaseline = "alphabetic"
  c.fillText(number, x, y)
  c.letterSpacing = "0px"
  c.font = faded
    ? fontOf("text", 17, { italic: true })
    : fontOf("display", 20, { weight: 700 })
  c.fillStyle = faded ? page.sepia : page.ink
  c.fillText(name, x, y + 24)
  c.restore()
}

/** A chapter in the contents: its number, its name, dotted leaders and, if completed, a tick. */
/** @returns {number} The baseline of its last line. */
function entry(c, number, name, x, right, first, done, hovered) {
  const { page } = theme
  let y = first
  c.save()
  c.textBaseline = "alphabetic"
  c.font = fontOf("text", 15, { weight: hovered ? 600 : undefined })
  c.fillStyle = hovered ? page.sepia : page.ink
  c.textAlign = "right"
  c.fillText(`${number}`, x + 14, y)
  c.textAlign = "left"
  // a long name runs on to a second line, as in a printed book, the leaders after it
  const lines = wrap(c, name, right - x - 70)
  lines.forEach((line, index) => c.fillText(line, x + 24, y + index * 20))
  y += (lines.length - 1) * 20
  const end = x + 24 + c.measureText(lines.at(-1)).width + 6
  c.fillStyle = withAlpha(page.ink, 0.45)
  for (let dot = end; dot < right - 22; dot += 6)
    c.fillRect(dot, y - 2, 1.2, 1.2)
  if (done) {
    c.strokeStyle = theme.desk.book.tooling
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(right - 14, y - 6)
    c.lineTo(right - 9, y - 1)
    c.lineTo(right, y - 12)
    c.stroke()
  }
  if (hovered) {
    // a manicule, the printer's pointing hand, at the chapter under the pointer
    c.font = fontOf("text", 18)
    c.fillStyle = page.sepia
    c.textAlign = "right"
    c.fillText("☞", x - 8, first + 1)
  }
  c.restore()
  return y
}

function gutterShade(c, darkness) {
  const fold = c.createLinearGradient(
    MIDDLE - BOOK.gutter,
    0,
    MIDDLE + BOOK.gutter,
    0,
  )
  fold.addColorStop(0, "rgba(0, 0, 0, 0)")
  fold.addColorStop(0.5, `rgba(0, 0, 0, ${darkness})`)
  fold.addColorStop(1, "rgba(0, 0, 0, 0)")
  c.fillStyle = fold
  c.fillRect(MIDDLE - BOOK.gutter, 0, BOOK.gutter * 2, WORLD.depth)
}

function centred(c, text, x, y, font, color, spacing = "0px") {
  c.save()
  c.font = font
  c.letterSpacing = spacing
  c.fillStyle = color
  c.textAlign = "center"
  c.textBaseline = "middle"
  c.fillText(text, x, y)
  c.restore()
}

function wrap(c, text, width) {
  const lines = []
  let line = ""
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word
    if (line && c.measureText(next).width > width) {
      lines.push(line)
      line = word
    } else line = next
  }
  lines.push(line)
  return lines
}

export function rng(seed) {
  let value = seed
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296
    return value / 4294967296
  }
}

function drawSpine(c, board, height) {
  const spine = c.createLinearGradient(0, 0, board, 0)
  spine.addColorStop(0, "rgba(0, 0, 0, 0.45)")
  spine.addColorStop(1, "rgba(0, 0, 0, 0.1)")
  c.fillStyle = spine
  c.fillRect(0, 0, board, height)
  c.strokeStyle = "rgba(0, 0, 0, 0.5)"
  c.lineWidth = 1.4
  c.beginPath()
  c.moveTo(board, 0)
  c.lineTo(board, height)
  c.stroke()
}
