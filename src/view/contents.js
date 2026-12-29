import { button, pressable } from "@inglorious/engine/behaviors/ui/button.js"

import { t } from "../i18n.js"
import { drawGutter } from "./desk.js"
import { drawBush, drawPage } from "./page.js"
import { fontOf, theme, withAlpha } from "./theme.js"

/*
 * The chapters, as each look has them: in the book theme the book's contents, as a
 * real book's (the left page a frontispiece, the right page each part a heading with
 * its chapters beneath it, numbered, dotted leaders to a tick where completed, a
 * manicule at the one under the pointer); in the vent theme a depth chart (a line
 * down from the surface to the vent, the part a zone along it, each chapter a
 * station on it, lit and ticked once completed, pinging under the pointer). The next
 * part, still to come, faded at the bottom.
 *
 * The card (`contents`) draws the page or the chart; each chapter is an entry of its
 * own, pressable (`ContentsEntry`), placed by `contentsPlaces`. In the plate's
 * coordinates (y down) and units.
 */

const BOOK = {
  frontispiece: 200,
  quote: 200,
  bush: [300, 220],
  sketch: 420,
  left: 440,
  right: 770,
  heading: 92,
  rule: [124, 30],
  part: 168,
  first: 214,
  pitch: 50,
  slot: 40,
  span: 250, // the most the entries may take: more chapters sit closer
  back: [605, 556],
}
const CHART = {
  line: 250,
  heading: 76,
  surface: 104,
  part: 130,
  first: 196,
  pitch: 58,
  right: 720,
  slot: 44,
  span: 290,
  bottom: 590,
  back: [690, 556],
}
const BACK_SIZE = [150, 32]
const ENTRY_SIZE = 15
const STATION = 6

/** The distance between entries: closer when there are more than fit at the usual one. */
function pitchOf({ pitch, span }, count) {
  return Math.min(pitch, span / count)
}

/** An entry's height, a little short of the distance between entries. */
function slotOf(layout, count) {
  return Math.min(layout.slot, pitchOf(layout, count) - 2)
}

/**
 * Where the chapters' entries are, for `count` chapters, and the Back button: each
 * `{ x, y, width, height }`, its middle and size, in the theme on screen.
 */
export function contentsPlaces(count) {
  const book = Boolean(theme.desk.book)
  const entries = Array.from({ length: count }, (_, index) =>
    book
      ? {
          x: (BOOK.left + BOOK.right) / 2,
          y: BOOK.first + index * pitchOf(BOOK, count) + 4,
          width: BOOK.right - BOOK.left,
          height: slotOf(BOOK, count),
        }
      : {
          x: (CHART.line - 16 + CHART.right) / 2,
          y: CHART.first + index * pitchOf(CHART, count),
          width: CHART.right - CHART.line + 16,
          height: slotOf(CHART, count),
        },
  )
  const [x, y] = book ? BOOK.back : CHART.back
  return { entries, back: { x, y, width: BACK_SIZE[0], height: BACK_SIZE[1] } }
}

/**
 * The page or the chart under the entries, over the whole plate, `width` by
 * `depth`, from its middle; `reached`, the first chapter not yet completed.
 */
export function renderContents(card, ctx, width, depth) {
  ctx.save()
  ctx.translate(-width / 2, -depth / 2)
  if (theme.desk.book) drawContentsPage(ctx, card, width, depth)
  else drawChart(ctx, card, width, depth)
  ctx.restore()
}

function drawContentsPage(ctx, { count }, width, depth) {
  const { page } = theme
  drawPage(ctx, 0, 0, width, depth, { laid: false })
  ctx.save()
  ctx.translate(0, depth)
  drawGutter(ctx, { params: { width, depth } }, { paper: true })
  ctx.restore()

  // the frontispiece, as on the title page
  ctx.textAlign = "center"
  ctx.textBaseline = "alphabetic"
  ctx.fillStyle = page.sepia
  ctx.font = fontOf("text", 18, { italic: true })
  ctx.fillText(t("title.quote"), BOOK.frontispiece, BOOK.quote)
  drawBush(ctx, page.sepia, BOOK.frontispiece, ...BOOK.bush)
  ctx.font = fontOf("text", 13, { italic: true })
  ctx.fillText(t("title.sketch"), BOOK.frontispiece, BOOK.sketch)

  const middle = (BOOK.left + BOOK.right) / 2
  ctx.fillStyle = page.ink
  ctx.font = fontOf("display", 34, { weight: 700 })
  ctx.fillText(t("contents.title"), middle, BOOK.heading)
  ctx.strokeStyle = page.sepia
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(middle - BOOK.rule[1], BOOK.rule[0])
  ctx.lineTo(middle + BOOK.rule[1], BOOK.rule[0])
  ctx.stroke()

  ctx.textAlign = "left"
  drawPart(ctx, t("title.part"), t("title.partName"), BOOK.left, BOOK.part)
  const next = BOOK.first + count * pitchOf(BOOK, count) + 22
  drawPart(
    ctx,
    t("contents.part2"),
    t("contents.coming"),
    BOOK.left,
    next,
    true,
  )
}

/** A part's heading: its number in spaced capitals, its name under it. */
function drawPart(ctx, number, name, x, y, coming = false) {
  const { page } = theme
  ctx.save()
  ctx.globalAlpha = coming ? 0.45 : 1
  ctx.textAlign = "left"
  ctx.font = fontOf("text", 12, { weight: 600 })
  ctx.letterSpacing = "3px"
  ctx.fillStyle = page.sepia
  ctx.fillText(number.toLocaleUpperCase(), x, y)
  ctx.letterSpacing = "0px"
  ctx.font = coming
    ? fontOf("text", 17, { italic: true })
    : fontOf("display", 20, { weight: 700 })
  ctx.fillStyle = coming ? page.sepia : page.ink
  ctx.fillText(name, x, y + 24)
  ctx.restore()
}

function drawChart(ctx, { count, reached }, width, depth) {
  const { page, button, drop, desk } = theme
  ctx.fillStyle = desk.fill
  ctx.fillRect(0, 0, width, depth)
  const glow = ctx.createRadialGradient(400, 700, 0, 400, 700, 420)
  glow.addColorStop(0, withAlpha(drop.heat, 0.35))
  glow.addColorStop(1, withAlpha(drop.heat, 0))
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, depth)

  const { line } = CHART
  ctx.textBaseline = "alphabetic"
  ctx.textAlign = "left"
  ctx.font = fontOf("display", 34, { weight: 700 })
  ctx.fillStyle = page.ink
  ctx.fillText(t("chapters.title"), line - 40, CHART.heading)

  // the line: lit down to the chapter the player has reached, faint beyond
  const lit = CHART.first + Math.min(reached, count - 1) * pitchOf(CHART, count)
  ctx.lineWidth = 2
  ctx.strokeStyle = withAlpha(button.stroke, 0.8)
  ctx.beginPath()
  ctx.moveTo(line, CHART.surface)
  ctx.lineTo(line, lit)
  ctx.stroke()
  ctx.setLineDash([3, 6])
  ctx.strokeStyle = withAlpha(page.ink, 0.3)
  ctx.beginPath()
  ctx.moveTo(line, lit)
  ctx.lineTo(line, CHART.bottom)
  ctx.stroke()
  ctx.setLineDash([])

  ctx.font = fontOf("text", 11, { italic: true })
  ctx.textAlign = "right"
  ctx.fillStyle = withAlpha(page.sepia, 0.7)
  ctx.fillText(t("dive.surface"), line - 16, CHART.surface + 4)
  ctx.fillText(t("dive.vent"), line - 16, CHART.bottom - 6)

  drawPart(ctx, t("title.part"), t("title.partName"), line + 24, CHART.part)
  const next = CHART.first + count * pitchOf(CHART, count) + 30
  drawPart(
    ctx,
    t("contents.part2"),
    t("contents.coming"),
    line + 24,
    next,
    true,
  )
}

/**
 * A chapter in the contents, pressable: the engine's button, which notifies its
 * event (`chapterPlay`, the chapter's number) when pressed, drawn as the look has
 * it, `done` once completed, `reached` the first chapter not yet completed.
 */
export const ContentsEntry = [
  button(),
  pressable(),
  {
    render(entity, ctx) {
      if (theme.desk.book) drawEntry(ctx, entity)
      else drawStation(ctx, entity)
    },
  },
]

/** An entry of the book's contents, from the middle of its slot. */
function drawEntry(ctx, { number, label, done, hovered, size }) {
  const { page, desk } = theme
  const [width] = [size[0]]
  const left = -width / 2
  const right = width / 2
  const baseline = -4
  ctx.save()
  ctx.textBaseline = "alphabetic"
  ctx.font = fontOf("text", ENTRY_SIZE, { weight: hovered ? 600 : undefined })
  ctx.fillStyle = hovered ? page.sepia : page.ink
  ctx.textAlign = "right"
  ctx.fillText(`${number}`, left + 32, baseline)
  ctx.textAlign = "left"
  // a long name is set a little smaller, so every chapter keeps to its line
  const name = t(label)
  const room = width - 88
  const wide = ctx.measureText(name).width
  if (wide > room) {
    const weight = hovered ? 600 : undefined
    ctx.font = fontOf("text", (ENTRY_SIZE * room) / wide, { weight })
  }
  ctx.fillText(name, left + 42, baseline)
  const end = left + 42 + ctx.measureText(name).width + 6
  ctx.fillStyle = withAlpha(page.ink, 0.45)
  for (let dot = end; dot < right - 22; dot += 6) {
    ctx.fillRect(dot, baseline - 2, 1.2, 1.2)
  }
  if (done) {
    ctx.strokeStyle = desk.book?.tooling ?? page.sepia
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(right - 14, baseline - 6)
    ctx.lineTo(right - 9, baseline - 1)
    ctx.lineTo(right, baseline - 12)
    ctx.stroke()
  }
  if (hovered) {
    // a manicule, the printer's pointing hand, at the chapter under the pointer
    ctx.font = fontOf("text", 18)
    ctx.fillStyle = page.sepia
    ctx.textAlign = "right"
    ctx.fillText("☞", left + 10, baseline + 1)
  }
  ctx.restore()
}

/** A station of the vent's depth chart, from the middle of its slot. */
function drawStation(ctx, { number, label, done, reached, hovered, size }) {
  const { page, button, desk } = theme
  // the station on the line, at the slot's left
  const x = -size[0] / 2 + 16
  ctx.save()
  if (done) {
    ctx.shadowColor = button.stroke
    ctx.shadowBlur = 12
    ctx.fillStyle = button.stroke
    ctx.beginPath()
    ctx.arc(x, 0, STATION, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowBlur = 0
  } else {
    ctx.fillStyle = desk.fill
    ctx.strokeStyle =
      reached || hovered ? button.stroke : withAlpha(page.ink, 0.45)
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(x, 0, STATION, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
  }
  if (hovered) {
    // the sonar's ping, under the pointer
    ctx.strokeStyle = button.stroke
    ctx.lineWidth = 1
    for (const [radius, alpha] of [
      [12, 0.5],
      [19, 0.25],
    ]) {
      ctx.globalAlpha = alpha
      ctx.beginPath()
      ctx.arc(x, 0, radius, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
  ctx.textBaseline = "middle"
  ctx.textAlign = "left"
  ctx.font = fontOf("text", 16, { weight: hovered ? 600 : undefined })
  ctx.fillStyle = hovered
    ? button.text
    : done
      ? page.ink
      : withAlpha(page.ink, 0.7)
  ctx.fillText(`${number}`, x + 24, 1)
  const name = t(label)
  ctx.fillText(name, x + 46, 1)
  if (done) {
    const end = x + 46 + ctx.measureText(name).width + 12
    ctx.strokeStyle = button.stroke
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(end, 0)
    ctx.lineTo(end + 5, 5)
    ctx.lineTo(end + 14, -6)
    ctx.stroke()
  }
  ctx.restore()
}
