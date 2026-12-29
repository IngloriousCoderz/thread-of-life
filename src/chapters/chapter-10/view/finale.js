import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"

import { t } from "../../../i18n.js"
import { drawGutter } from "../../../view/desk.js"
import {
  bushBranches,
  drawBranch,
  drawInset,
  drawPage,
} from "../../../view/page.js"
import { lengthOf } from "../../../view/spotlight.js"
import { fontOf, theme, withAlpha } from "../../../view/theme.js"
import { PAGE } from "../../../view/world-view.js"
import { drawSampleCell } from "../../chapter-7/view/cells-view.js"
import { indexOf } from "../sim/eaters.js"
import { drawBody, drawGreen } from "./eaters-view.js"

/**
 * The end of part 1, chapter 10's spotlight, over the paused soup:
 *
 * - closeIn: the camera on the player's cell, everything else fading;
 * - swallow: a sister beside it takes in a cyanobacterium, one of chapter 8's;
 * - keep: this one is not digested: it stays, and divides inside, as a chloroplast;
 * - split, splitAgain: she drifts off with it; the player's cell divides twice, and
 *   its daughters stay together;
 * - page: the water turns into a page of the book;
 * - tree: Darwin's tree draws itself, branch after branch, the player's line in gold,
 *   with the four they have been on it, and the two lines that joined others from
 *   inside: the mitochondria's and the chloroplasts';
 * - rest: a breath, on the tree. It stays until the player presses (`holds`), with a line
 *   saying so, and then under the closing card.
 *
 * Every branch grows at the same pace, bacteria's too: a tree, not a ladder.
 */
export const FINALE_PHASES = {
  closeIn: 1.4,
  swallow: 2.2,
  keep: 1.8,
  split: 1.8,
  splitAgain: 1.8,
  page: 1.6,
  tree: 7,
  rest: 1.5,
}
const CLOSE = 5
const SISTER = [2.7, 3.6] // how far beside the player's cell, in radii: at first, and once off
const FROM = 60 // how far off the green one starts
const ANGLE = 1.1 // where it comes from
const MEETS = 0.6 // the share of "swallow" after which it is inside
const GREENS = 3
const APART = 0.93 // the daughters' distance, in radii: joined

const TREE = { x: 385, y: 320, width: 520 }
// the player's line through the bush: its branches, trunk first, to a living tip
const LINE = [0, 1, 2, 6, 8]
// lines that go on inside another: from a branch to a branch, how far along each
const JOINED = [
  { from: 19, at: 0.45, to: 1, into: 0.62, color: "partner" },
  { from: 20, at: 0.55, to: 15, into: 0.5, color: "mat" },
]
// where along the line each thing the player has been stands, and its little picture
const STATIONS = [
  { name: "strand", branch: 0, at: 0.02, lift: 72, draw: drawStrand },
  { name: "protocell", branch: 0, at: 0.52, lift: -72, draw: drawProtocell },
  { name: "cell", branch: 0, at: 1, lift: 84, draw: drawCellSample },
  { name: "eukaryote", branch: 1, at: 1, lift: 98, draw: drawEukaryote },
]
const STATION_RADIUS = 27
// names by the living tips, `y` from the tree's middle
const TIPS = [
  { name: "partTwo", y: -132, gold: true },
  { name: "plants", y: -12 },
  { name: "bacteria", y: 106 },
]
const TIPS_AT = 276

/** The end of part 1 is seen on the player's cell, or, just dead, on any of its family. */
export function finaleOf(soup) {
  const { eaters } = soup
  let index = indexOf(soup, soup.player)
  for (let other = 0; index < 0 && other < eaters.count; other++) {
    if (eaters.family[other]) index = other
  }
  if (index < 0) return null
  return {
    kind: "finale",
    id: eaters.id[index],
    phases: FINALE_PHASES,
    holds: true,
  }
}

/** The finale `time` seconds in: how far each phase has gone, and the camera. */
export function finaleShot(soup, spotlight) {
  const { name, progress } = phaseAt(spotlight.phases, spotlight.time)
  const order = Object.keys(spotlight.phases)
  const gone = (phase) => {
    const ahead = order.indexOf(name) - order.indexOf(phase)
    return ahead > 0 ? 1 : ahead < 0 ? 0 : progress
  }
  const near = smoothstep(gone("closeIn"))
  const { camera, eaters } = soup
  const index = Math.max(0, indexOf(soup, spotlight.id))
  const cell = { x: eaters.x[index], z: eaters.z[index] }
  return {
    camera: {
      x: lerp(camera.x, cell.x, near),
      z: lerp(camera.z, cell.z, near),
      zoom: lerp(camera.zoom, CLOSE, near),
    },
    cell,
    heading: eaters.heading[index],
    time: spotlight.time,
    others: 1 - near,
    swallow: gone("swallow"),
    keep: gone("keep"),
    split: smoothstep(gone("split")),
    again: smoothstep(gone("splitAgain")),
    page: smoothstep(gone("page")),
    tree: gone("tree"),
    waiting: spotlight.time >= lengthOf(spotlight),
  }
}

/**
 * The player's cell, whose daughters stay together, and a sister, who keeps her green
 * guest and drifts off with it: two lines from here on. In the tank's units.
 */
export function drawTogether(ctx, { params }, shot) {
  const { cell, heading, keep, swallow, split, again, time, others } = shot
  if (shot.page >= 1) return
  const radius = params.eaterRadius
  const phase = time * 3
  ctx.save()
  ctx.globalAlpha = 1 - others

  const sister = { x: cell.x + radius * lerp(...SISTER, split), z: cell.z }
  const inside = swallow >= MEETS
  drawBody(ctx, {
    ...sister,
    radius,
    heading: heading + 2,
    phase: phase + 5,
    greens: inside ? 1 + Math.floor(keep * (GREENS - 1) + 0.001) : 0,
    reach: {
      angle: ANGLE,
      far: Math.max(0, 1 - Math.abs(swallow - MEETS) / 0.3),
    },
  })
  if (!inside && swallow > 0) {
    const away = lerp(FROM, radius, swallow / MEETS)
    drawGreen(
      ctx,
      sister.x + Math.cos(ANGLE) * away,
      sister.z + Math.sin(ANGLE) * away,
      ANGLE,
      params.preyRadius,
    )
  }

  // one cell, then two side by side, then four in a square
  const apart = radius * APART
  const sides = split > 0 ? [-1, 1] : [0]
  const ups = again > 0 ? [-1, 1] : [0]
  sides.forEach((side, column) =>
    ups.forEach((up, row) =>
      drawBody(ctx, {
        x: cell.x + side * apart * split,
        z: cell.z + up * apart * again,
        radius,
        heading: heading + column * 1.4 * split + row * 2.8 * again,
        phase: phase + column + row * 2,
      }),
    ),
  )
  ctx.restore()
}

/** The page and its tree, over the whole plate, in the page's own units. */
export function drawTree(ctx, { page: turned, tree, time, waiting }) {
  if (turned <= 0) return
  const { page, drop } = theme
  ctx.save()
  ctx.globalAlpha = turned
  ctx.save()
  ctx.translate(0, -PAGE.depth)
  drawPage(ctx, 0, 0, PAGE.width, PAGE.depth, { laid: false })
  ctx.restore()
  drawGutter(ctx, { params: PAGE }, { paper: Boolean(theme.desk.book) })
  ctx.translate(0, -PAGE.depth)

  ctx.textAlign = "center"
  ctx.textBaseline = "alphabetic"
  ctx.fillStyle = page.sepia
  ctx.font = fontOf("text", 18, { italic: true })
  ctx.fillText(t("title.quote"), PAGE.width / 4, 72)

  const branches = bushBranches(TREE.width)
  const starts = startsOf(branches)
  const last = Math.max(...starts) + 1
  // each branch starts as the one it grows from ends; the names come last
  const drawn = tree * (last + 1.5)
  const grownOf = (index) => clamp01(drawn - starts[index])
  ctx.lineCap = "round"
  ctx.strokeStyle = withAlpha(page.sepia, 0.75)
  branches.forEach((branch, index) => {
    const grown = grownOf(index)
    if (grown > 0) drawBranch(ctx, branch, TREE.x, TREE.y, grown)
  })
  for (const { from, at, to, into, color } of JOINED) {
    const grown = clamp01(grownOf(to) * 2 - 1)
    if (grown <= 0) continue
    const [ax, ay] = along(branches[from], at)
    const [bx, by] = along(branches[to], into)
    ctx.save()
    ctx.strokeStyle = drop[color]
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(TREE.x + ax, TREE.y + ay)
    ctx.lineTo(TREE.x + lerp(ax, bx, grown), TREE.y + lerp(ay, by, grown))
    ctx.stroke()
    ctx.restore()
  }
  // the player's line, in gold over the ink
  ctx.save()
  ctx.strokeStyle = page.ring === page.rule ? drop.hand : page.ring
  ctx.shadowColor = ctx.strokeStyle
  ctx.shadowBlur = 6
  for (const index of LINE) {
    const grown = grownOf(index)
    if (grown <= 0) continue
    const wider = { ...branches[index], depth: branches[index].depth + 4 }
    drawBranch(ctx, wider, TREE.x, TREE.y, grown)
  }
  ctx.restore()

  for (const { name, branch, at, lift, draw } of STATIONS) {
    const seen = clamp01((drawn - starts[branch] - at) * 2)
    if (seen <= 0) continue
    const [x, y] = along(branches[branch], at)
    drawStation(
      ctx,
      TREE.x + x,
      TREE.y + y,
      lift,
      seen * turned,
      () => draw(ctx, time),
      name,
    )
  }
  const named = clamp01(drawn - last)
  ctx.globalAlpha = turned * named
  ctx.textAlign = "left"
  for (const { name, y, gold } of TIPS) {
    ctx.fillStyle = gold ? page.ink : page.sepia
    ctx.font = fontOf("text", 14, {
      italic: !gold,
      weight: gold ? 600 : undefined,
    })
    t(`chapter-10.finale.${name}`)
      .split("\n")
      .forEach((line, row) =>
        ctx.fillText(line, TREE.x + TIPS_AT, TREE.y + y + row * 17),
      )
  }
  ctx.textAlign = "center"
  ctx.fillStyle = page.ink
  ctx.font = fontOf("text", 17, { italic: true })
  ctx.fillText(t("chapter-10.finale.thread"), PAGE.width / 2, PAGE.depth - 46)
  if (waiting) {
    ctx.fillStyle = page.sepia
    ctx.font = fontOf("text", 13)
    ctx.fillText(t("chapter-10.finale.goOn"), PAGE.width / 2, PAGE.depth - 20)
  }
  ctx.restore()
}

/** One of the things the player has been: seen through an eyepiece off the line, a thread to its place, its name. */
function drawStation(ctx, x, y, lift, alpha, draw, name) {
  const { page } = theme
  const middle = y - lift
  const edge = middle + Math.sign(lift) * STATION_RADIUS
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = withAlpha(page.sepia, 0.6)
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x, edge)
  ctx.stroke()
  drawInset(ctx, x, middle, STATION_RADIUS, () => {
    ctx.translate(x, middle)
    ctx.scale(1, -1)
    draw()
  })
  ctx.fillStyle = page.ink
  ctx.textAlign = "center"
  ctx.font = fontOf("text", 13)
  const below = lift > 0 ? -STATION_RADIUS - 8 : STATION_RADIUS + 18
  ctx.fillText(t(`chapter-10.finale.${name}`), x, middle + below)
  ctx.restore()
}

/** Chapter 1's strand: bricks in a row. */
function drawStrand(ctx) {
  theme.drop.bricks.concat(theme.drop.bricks).forEach((color, brick) => {
    ctx.fillStyle = color
    ctx.fillRect(-20 + brick * 5, 3 * Math.sin(brick * 0.9) - 4, 4.4, 8)
  })
}

/** Chapter 4's protocell: a bubble with a few strands in it. */
function drawProtocell(ctx) {
  const { bricks, lipids } = theme.drop
  ctx.strokeStyle = withAlpha(lipids, 0.85)
  ctx.fillStyle = withAlpha(lipids, 0.12)
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(0, 0, 18, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  bricks.forEach((color, strand) => {
    const angle = strand * 1.6
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.arc(Math.cos(angle) * 8, Math.sin(angle) * 8, 4, angle, angle + 3)
    ctx.stroke()
  })
}

function drawCellSample(ctx, time) {
  ctx.scale(1.35, 1.35)
  drawSampleCell(ctx, { x: 4, flagellum: 4, beat: 1, phase: time * 8 })
}

function drawEukaryote(ctx, time) {
  drawBody(ctx, {
    x: 0,
    z: 0,
    radius: 19,
    heading: 0,
    phase: time * 3,
    greens: 0,
  })
}

/** When each branch starts growing: once the one it grows from has. */
function startsOf(branches) {
  const starts = []
  for (const { parent } of branches) {
    starts.push(parent < 0 ? 0 : starts[parent] + 1)
  }
  return starts
}

/** The point `share` of the way along a branch. */
function along({ from, through, to }, share) {
  return [0, 1].map((axis) =>
    lerp(
      lerp(from[axis], through[axis], share),
      lerp(through[axis], to[axis], share),
      share,
    ),
  )
}

function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value
}
