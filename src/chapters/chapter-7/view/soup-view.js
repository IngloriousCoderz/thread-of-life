import { t } from "../../../i18n.js"
import { wrap } from "../../../view/cover.js"
import { drawGutter } from "../../../view/desk.js"
import { fontOf, theme, withAlpha } from "../../../view/theme.js"
import {
  drawStats,
  drawWorld,
  PAGE,
  prepareView,
} from "../../../view/world-view.js"
import { cellUnder, CHOOSING, indexOf, PLAYING } from "../sim/cells.js"
import { throughCamera } from "../sim/soup.js"
import {
  drawBursts,
  drawCandidates,
  drawCell,
  drawChoice,
  drawDivisions,
  drawFood,
  drawHand,
  drawPhages,
} from "./cells-view.js"

/**
 * How chapter 7's soup looks: the water seen close up, the camera following the
 * player's cell (the soup's `camera`), the hand's gilt ring round it, its arc the
 * cell's store. When the cell dies: its burst, close up, then the whole tank, a few
 * words on what happened, and every cell's store, the player's descendants ringed in
 * gold, to choose the next. It reads the soup and never changes it.
 */

const HINT_LIVES = 1 // the hint shows through the first life
const WORDS = {
  width: 620,
  size: 16,
  line: 22,
  gap: 6,
  padding: 20,
  bottom: 24,
}
const POINTER_RADIUS = 6

let view

export function renderSoup(entity, ctx, api) {
  const { soup } = entity
  if (!soup) return
  const started = performance.now()
  const brush = api.getEntity("brush")
  view = prepareView(view, soup)
  const ticks = Math.min(soup.tick - view.tick, 64)
  view.tick = soup.tick

  const page = ctx.getTransform() // the book's, without the camera
  ctx.save()
  const { camera } = soup
  ctx.translate(PAGE.width / 2, -PAGE.depth / 2)
  ctx.scale(camera.zoom, camera.zoom)
  ctx.translate(-camera.x, camera.z)
  drawWorld(ctx, soup, view, ticks, undefined, () => {
    ctx.save()
    ctx.setTransform(page)
    drawGutter(ctx, { params: PAGE })
    ctx.restore()
  })
  // the life, in the tank's units with z upwards
  ctx.scale(1, -1)
  drawFood(ctx, soup)
  const player = soup.state === PLAYING ? indexOf(soup, soup.player) : -1
  for (let index = 0; index < soup.cells.count; index++) {
    drawCell(ctx, soup, index, index === player)
  }
  drawDivisions(ctx, soup)
  drawBursts(ctx, soup)
  drawPhages(ctx, soup)
  const pointer = brush.pointer && throughCamera(soup, brush.pointer)
  const under =
    soup.state === CHOOSING && pointer
      ? cellUnder(soup, pointer.x, pointer.z)
      : -1
  if (player >= 0) {
    const twin = soup.choice ? indexOf(soup, soup.choice.id) : -1
    if (twin >= 0) drawChoice(ctx, soup, twin)
    drawHand(ctx, soup, player, brush.dragging)
  }
  if (soup.state === CHOOSING) drawCandidates(ctx, soup, under)
  ctx.restore()

  if (under >= 0) drawCandidateTip(ctx, soup, under)
  if (soup.state === CHOOSING) drawDeathWords(ctx, soup)
  else if (player >= 0) drawHint(ctx, soup)
  if (brush.pointer) drawPointer(ctx, brush.pointer, brush.dragging)

  drawStats.ms = drawStats.ms * 0.9 + (performance.now() - started) * 0.1
}

/** Where the page shows a point of the tank, through the camera: `[x, y]` on the page. */
export function onPage({ camera, params }, x, z) {
  return [
    params.width / 2 + (x - camera.x) * camera.zoom,
    -(params.depth / 2 + (z - camera.z) * camera.zoom),
  ]
}

/** What to do, at the bottom: through the first life, and when a twin may be followed. */
function drawHint(ctx, soup) {
  const lines = []
  if (soup.lives <= HINT_LIVES) lines.push(t("chapter-7.hint"))
  if (soup.choice) lines.push(t("chapter-7.twin"))
  if (lines.length) drawWords(ctx, lines, false)
}

/** What happened, said plainly: dying is how things go, not a mistake. */
function drawDeathWords(ctx, { death }) {
  const { cause, divisions, descendants } = death
  const lines = [t(`chapter-7.death.${cause}`)]
  if (divisions > 0) {
    lines.push(t("chapter-7.death.divided", { count: divisions, descendants }))
  } else lines.push(t("chapter-7.death.undivided"))
  lines.push(t("chapter-7.death.choose"))
  drawWords(ctx, lines, true)
}

/** Lines of text at the bottom of the page, on a dark box when `boxed`. */
function drawWords(ctx, lines, boxed) {
  const { width, size, line, gap, padding, bottom } = WORDS
  ctx.save()
  ctx.font = fontOf("text", size)
  ctx.textAlign = "center"
  ctx.textBaseline = "alphabetic"
  const rows = lines.map((text) => wrap(ctx, text, width - 2 * padding))
  const height =
    rows.reduce((sum, wrapped) => sum + wrapped.length * line, 0) +
    gap * (rows.length - 1) +
    2 * padding
  const top = -bottom - height
  const middle = PAGE.width / 2
  if (boxed) {
    ctx.fillStyle = withAlpha(theme.drop.waterEdge, 0.85)
    ctx.fillRect(middle - width / 2, top, width, height)
  }
  ctx.fillStyle = withAlpha(theme.drop.ink, boxed ? 0.95 : 0.8)
  if (!boxed) {
    ctx.shadowColor = theme.drop.waterEdge
    ctx.shadowBlur = 6
  }
  let y = top + padding + size
  for (const wrapped of rows) {
    for (const row of wrapped) {
      ctx.fillText(row, middle, y)
      y += line
    }
    y += gap
  }
  ctx.restore()
}

/** Over the cell under the pointer, while choosing: its store and its flagellum. */
function drawCandidateTip(ctx, soup, index) {
  const { cells, params } = soup
  const [x, y] = onPage(soup, cells.x[index], cells.z[index])
  const store = Math.round(Math.min(1, Math.max(0, cells.store[index])) * 100)
  const lift = params.cellRadius * 2.6 * soup.camera.zoom
  ctx.save()
  ctx.font = fontOf("text", 13)
  ctx.textAlign = "center"
  ctx.fillStyle = withAlpha(theme.drop.ink, 0.95)
  ctx.shadowColor = theme.drop.waterEdge
  ctx.shadowBlur = 4
  ctx.fillText(
    t("chapter-7.candidate", { store, flagellum: cells.flagellum[index] }),
    x,
    y - lift,
  )
  ctx.restore()
}

/** The pointer, a small gilt ring: the brush is not the hand here. */
function drawPointer(ctx, [x, , z], dragging) {
  ctx.save()
  ctx.strokeStyle = withAlpha(theme.drop.hand, dragging ? 0.9 : 0.6)
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.arc(x, -z, POINTER_RADIUS, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}
