import { createRng } from "@inglorious/utils/math/rng.js"

import { theme, withAlpha } from "./theme.js"

/**
 * Around the drop (art brief, The frame): the walnut desk under the lamp and, in the
 * book theme, the open book the drop is printed in as a plate across its two pages.
 * It never changes while playing, so it is painted once (and again when the window
 * is resized) as the page's background, behind the game's canvas, which sits in the
 * plate: the game's coordinates, the pointer's and the screenshots' stay as they
 * were. Only the fold's shadow is drawn by the game, over the drop (`drawGutter`).
 *
 * The book is laid out in the tank's units, round a tank of `size`, then scaled with
 * it; the desk fills the window. A theme without a book (the vent) has a plain fill
 * and no margin, so the tank fills the window as before.
 */

export const BOOK = {
  paper: 16, // page margin round the plate
  edges: 4, // pages showing beneath the top one
  edgeStep: 1.6,
  cover: 12, // leather beyond the pages
  dip: 12, // how far the pages' edges sink into the gutter
  bend: 180, // over how much of the page they rise out of it
  gutter: 46, // half the width of the fold's shadow
  spine: 42, // half the width of the spine, between the cover's two joints
  sag: 3, // how far the spine's ends sink below the boards
  headband: 22, // half the width of the bead at each end of the page block
}
const GRAIN_LINES = 70
const GRAIN_SEED = 1859
const GUTTER_ON_PAGE = 0.3
const GUTTER_ON_DROP = 0.35

/**
 * Lays the desk out for the window: sizes the canvas's box to the plate, centred,
 * and paints the desk and the book round it as the page's background. Call again
 * when the window is resized.
 *
 * @returns {number[]} The plate's size on screen, in CSS pixels.
 */
export function layOutDesk(canvas, [width, depth]) {
  const { desk } = theme
  const windowWidth = innerWidth
  const windowHeight = innerHeight
  const scale = Math.min(
    (windowWidth - 2 * desk.margin) / width,
    (windowHeight - 2 * desk.margin) / depth,
  )
  canvas.style.width = `${width * scale}px`
  canvas.style.height = `${depth * scale}px`

  const ratio = devicePixelRatio || 1
  const background = document.createElement("canvas")
  background.width = Math.round(windowWidth * ratio)
  background.height = Math.round(windowHeight * ratio)
  const ctx = background.getContext("2d")
  ctx.scale(ratio, ratio)
  drawDesk(ctx, windowWidth, windowHeight)
  if (desk.book) {
    ctx.translate(
      (windowWidth - width * scale) / 2,
      (windowHeight - depth * scale) / 2,
    )
    ctx.scale(scale, scale)
    drawBook(ctx, desk.book, width, depth)
  }
  document.body.style.backgroundImage = `url(${background.toDataURL()})`
  document.body.style.backgroundSize = "100% 100%"
  return [width * scale, depth * scale]
}

/**
 * The fold of the book down the middle of the drop, shading it as it shades the
 * pages (as on the pages round it with `paper`, for a page filling the plate);
 * drawn in the tank's coordinates (y is `-z`). Nothing in a theme without a book.
 */
export function drawGutter(ctx, { params }, { paper = false } = {}) {
  if (!theme.desk.book) return
  const darkness = paper ? GUTTER_ON_PAGE : GUTTER_ON_DROP
  ctx.save()
  gutter(ctx, params.width, darkness, -params.depth, params.depth)
  ctx.restore()
}

/** The desk: walnut, its grain, the lamp's light from the top left. */
export function drawDesk(ctx, width, height) {
  const { desk } = theme
  ctx.fillStyle = desk.fill
  ctx.fillRect(0, 0, width, height)
  if (desk.grain) {
    const { random } = createRng(GRAIN_SEED)
    ctx.strokeStyle = desk.grain
    ctx.lineWidth = 1
    for (let line = 0; line < GRAIN_LINES; line++) {
      const z = random()
      const amplitude = 2 + random() * 6
      const period = 80 + random() * 200
      const phase = random() * Math.PI * 2
      ctx.beginPath()
      for (let x = 0; x <= width; x += 8) {
        const y = z * height + Math.sin(x / period + phase) * amplitude
        if (x) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      }
      ctx.stroke()
    }
  }
  if (desk.lamp) {
    const light = ctx.createRadialGradient(
      width * 0.2,
      height * 0.1,
      0,
      width * 0.2,
      height * 0.1,
      Math.max(width, height) * 0.9,
    )
    light.addColorStop(0, withAlpha(desk.lamp, 0.28))
    light.addColorStop(1, withAlpha(desk.lamp, 0))
    ctx.fillStyle = light
    ctx.fillRect(0, 0, width, height)
  }
}

/**
 * The open book round a plate of `width` by `depth`: an emerald cover, the stacked
 * edges of its pages, and the two pages dipping into the gutter.
 */
export function drawBook(ctx, book, width, depth) {
  const outer = BOOK.paper + BOOK.edges * BOOK.edgeStep + BOOK.cover

  ctx.save()
  ctx.shadowColor = "rgba(0, 0, 0, 0.55)"
  ctx.shadowBlur = 30
  ctx.shadowOffsetY = 10
  ctx.fillStyle = book.cover
  coverOutline(ctx, outer, width, depth)
  ctx.fill()
  ctx.restore()

  // the leather catching the lamp, darker towards the spine
  const leather = ctx.createLinearGradient(-outer, 0, width + outer, 0)
  leather.addColorStop(0, "rgba(255, 255, 255, 0.08)")
  leather.addColorStop(0.47, "rgba(0, 0, 0, 0.35)")
  leather.addColorStop(0.53, "rgba(0, 0, 0, 0.35)")
  leather.addColorStop(1, "rgba(0, 0, 0, 0.12)")
  ctx.fillStyle = leather
  coverOutline(ctx, outer, width, depth)
  ctx.fill()
  drawJoints(ctx, outer, width, depth)
  ctx.strokeStyle = withAlpha(book.tooling, 0.7)
  ctx.lineWidth = 1
  for (const side of [-1, 1]) {
    // the gilt rule runs round each board, stopping at the joint
    const inner =
      side < 0 ? width / 2 - BOOK.spine - 5 : width / 2 + BOOK.spine + 5
    const outerX = side < 0 ? -outer + 5 : width + outer - 5
    ctx.beginPath()
    ctx.roundRect(
      Math.min(inner, outerX),
      -outer + 5,
      Math.abs(outerX - inner),
      depth + (outer - 5) * 2,
      side < 0 ? [7, 0, 0, 7] : [0, 7, 7, 0],
    )
    ctx.stroke()
  }

  // the hollow inside the spine, seen at the head and the foot of the book, and
  // the bead across the page block, showing between the pages where they part
  for (const end of [-1, 1]) {
    drawSpineHollow(ctx, end, outer, width, depth)
    drawHeadband(ctx, book, end, width, depth)
  }

  // the edges of the pages beneath, then the top two pages
  for (let layer = BOOK.edges; layer >= 0; layer--) {
    const grow = layer * BOOK.edgeStep
    for (const side of [-1, 1]) {
      pageOutline(ctx, side, BOOK.paper + grow, width, depth)
      ctx.fillStyle = layer ? book.edge : book.paper
      ctx.fill()
      ctx.strokeStyle = withAlpha(book.ink, layer ? 0.25 : 0.15)
      ctx.lineWidth = 0.6
      ctx.stroke()
    }
  }
  gutter(ctx, width, GUTTER_ON_PAGE, -BOOK.paper, depth + BOOK.paper * 2)

  // the plate's printed border
  ctx.strokeStyle = withAlpha(book.ink, 0.7)
  ctx.lineWidth = 1
  ctx.strokeRect(-4, -4, width + 8, depth + 8)
}

/** The cover laid open: two boards with rounded corners, the spine sagging between. */
function coverOutline(ctx, outer, width, depth) {
  const middle = width / 2
  const left = -outer
  const right = width + outer
  const top = -outer
  const bottom = depth + outer
  const corner = 10
  ctx.beginPath()
  ctx.moveTo(left + corner, top)
  ctx.lineTo(middle - BOOK.spine, top)
  ctx.quadraticCurveTo(middle, top + BOOK.sag * 2, middle + BOOK.spine, top)
  ctx.arcTo(right, top, right, bottom, corner)
  ctx.arcTo(right, bottom, left, bottom, corner)
  ctx.lineTo(middle + BOOK.spine, bottom)
  ctx.quadraticCurveTo(
    middle,
    bottom - BOOK.sag * 2,
    middle - BOOK.spine,
    bottom,
  )
  ctx.arcTo(left, bottom, left, top, corner)
  ctx.arcTo(left, top, right, top, corner)
  ctx.closePath()
}

/** The two grooves where the boards hinge on the spine, lit on their outer side. */
function drawJoints(ctx, outer, width, depth) {
  const middle = width / 2
  for (const side of [-1, 1]) {
    const x = middle + side * BOOK.spine
    ctx.lineWidth = 1.4
    ctx.strokeStyle = "rgba(0, 0, 0, 0.5)"
    ctx.beginPath()
    ctx.moveTo(x, -outer)
    ctx.lineTo(x, depth + outer)
    ctx.stroke()
    ctx.lineWidth = 1
    ctx.strokeStyle = "rgba(255, 255, 255, 0.07)"
    ctx.beginPath()
    ctx.moveTo(x + side * 1.5, -outer)
    ctx.lineTo(x + side * 1.5, depth + outer)
    ctx.stroke()
  }
}

/**
 * Looking into the back of the spine, `end` -1 the head or 1 the foot: the leather
 * curls under the page block, leaving a dark tunnel between the joints.
 */
function drawSpineHollow(ctx, end, outer, width, depth) {
  const middle = width / 2
  const edge = end < 0 ? -outer + BOOK.sag : depth + outer - BOOK.sag
  const reach = outer - BOOK.paper + BOOK.dip
  const centre = edge - (end * reach) / 2
  const hollow = ctx.createRadialGradient(
    middle,
    edge - end * reach,
    0,
    middle,
    edge - end * reach,
    reach,
  )
  hollow.addColorStop(0, "rgba(0, 0, 0, 0.85)")
  hollow.addColorStop(1, "rgba(0, 0, 0, 0.35)")
  ctx.fillStyle = hollow
  ctx.beginPath()
  ctx.ellipse(middle, centre, BOOK.spine - 2, reach / 2, 0, 0, Math.PI * 2)
  ctx.fill()
  // the leather's turned-in edge, catching the lamp at the rim of the hollow
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)"
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.ellipse(
    middle,
    centre,
    BOOK.spine - 2,
    reach / 2,
    0,
    end < 0 ? Math.PI : 0,
    end < 0 ? Math.PI * 2 : Math.PI,
  )
  ctx.stroke()
}

/** The striped silk bead sewn across each end of the page block, in the gutter. */
function drawHeadband(ctx, book, end, width, depth) {
  const middle = width / 2
  const y =
    end < 0 ? -BOOK.paper + BOOK.dip - 5 : depth + BOOK.paper - BOOK.dip + 5
  const half = BOOK.headband
  const height = 4
  const stripe = 2
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(middle - half, y - height / 2, half * 2, height, height / 2)
  ctx.clip()
  for (
    let x = middle - half, index = 0;
    x < middle + half;
    x += stripe, index++
  ) {
    ctx.fillStyle = book.headband[index % book.headband.length]
    ctx.fillRect(x, y - height / 2, stripe, height)
  }
  // rounded like a bead: lit along its top, shaded beneath
  const bead = ctx.createLinearGradient(0, y - height / 2, 0, y + height / 2)
  bead.addColorStop(0, "rgba(255, 255, 255, 0.35)")
  bead.addColorStop(0.5, "rgba(255, 255, 255, 0)")
  bead.addColorStop(1, "rgba(0, 0, 0, 0.45)")
  ctx.fillStyle = bead
  ctx.fillRect(middle - half, y - height / 2, half * 2, height)
  ctx.restore()
}

/**
 * One page of the open book, `side` -1 left or 1 right, reaching `reach` beyond the
 * plate; its top and bottom edges dip into the gutter.
 */
function pageOutline(ctx, side, reach, width, depth) {
  const middle = width / 2
  const outerX = side < 0 ? -reach : width + reach
  const top = -reach
  const bottom = depth + reach
  // every page is sewn at the same two points in the gutter, so the pages beneath
  // fan out from there rather than running parallel to the top one
  const foldTop = -BOOK.paper + BOOK.dip
  const foldBottom = depth + BOOK.paper - BOOK.dip
  const rise = foldTop - top
  const bend = side * BOOK.bend
  ctx.beginPath()
  // the page rolls over and plunges into the gutter, nearly upright at the fold
  ctx.moveTo(middle, foldTop)
  ctx.bezierCurveTo(
    middle + side * BOOK.spine * 0.4,
    top + rise * 0.3,
    middle + bend / 4,
    top,
    middle + bend,
    top,
  )
  ctx.lineTo(outerX, top)
  ctx.lineTo(outerX, bottom)
  ctx.lineTo(middle + bend, bottom)
  ctx.bezierCurveTo(
    middle + bend / 4,
    bottom,
    middle + side * BOOK.spine * 0.4,
    bottom - rise * 0.3,
    middle,
    foldBottom,
  )
  ctx.closePath()
}

/** The fold's shadow, a band down the middle of `width`, from `top`, `height` tall. */
function gutter(ctx, width, darkness, top, height) {
  const middle = width / 2
  const fold = ctx.createLinearGradient(
    middle - BOOK.gutter,
    0,
    middle + BOOK.gutter,
    0,
  )
  fold.addColorStop(0, "rgba(0, 0, 0, 0)")
  fold.addColorStop(0.45, `rgba(0, 0, 0, ${darkness})`)
  fold.addColorStop(0.5, `rgba(0, 0, 0, ${darkness * 1.4})`)
  fold.addColorStop(0.55, `rgba(0, 0, 0, ${darkness})`)
  fold.addColorStop(1, "rgba(0, 0, 0, 0)")
  ctx.fillStyle = fold
  ctx.fillRect(middle - BOOK.gutter, top, BOOK.gutter * 2, height)
}
