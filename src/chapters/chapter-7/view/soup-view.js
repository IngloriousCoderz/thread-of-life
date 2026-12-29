import { additively, drawGlow } from "@inglorious/renderer-2d/crowds/glow.js"

import { t } from "../../../i18n.js"
import { showsSystemCursor } from "../../../view/card-view.js"
import { wrap } from "../../../view/cover.js"
import { drawGutter } from "../../../view/desk.js"
import { openingOf, spotlightOf } from "../../../view/spotlight.js"
import { fontOf, theme, withAlpha } from "../../../view/theme.js"
import {
  drawBrush,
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
  drawDivisions,
  drawFood,
  drawHand,
  drawPhages,
  shownAt,
} from "./cells-view.js"
import { flagellumShot } from "./flagellum.js"
import { drawLegend } from "./legend.js"
import {
  createTraitHistory,
  drawObservatory,
  recordTraits,
} from "./observatory.js"
import { createHaze, drawOxygen, drawPlaceNames, matsShot } from "./oxygen.js"
import {
  drawArrivals,
  drawLeak,
  drawPartners,
  lodgersShot,
  partnersShot,
} from "./partners.js"
import { drawFamily, pullBackShot } from "./pull-back.js"

/**
 * How chapter 7's soup looks: the water seen close up, the camera following the
 * player's cell (the soup's `camera`), the hand's gilt ring round it, its arc the
 * cell's store. When the cell dies: its burst, close up, then the whole tank, a few
 * words on what happened, and every cell's store, the player's descendants ringed in
 * gold, to choose the next. Before the title card, its opening (`flagellum.js`): the
 * hand leaving the water for the player's cell, which grows its flagellum. At the
 * goal, its spotlight (`pull-back.js`): the camera pulling back from the player's
 * cell to the family this life made, each of them lit in gold in turn. It reads the soup and never changes it.
 */

const HINT_LIVES = 1 // the hint shows through the first life
const WORDS = {
  width: 620,
  size: 16,
  line: 22,
  gap: 6,
  padding: 20,
  bottom: 60, // above the buttons
}
const POINTER_RADIUS = 6
// The other cells' sense of smell: a soft warm glow while the food around one is
// richer than half a second ago (its `better`, from `from`, none, to `to`, full),
// eased from frame to frame, by cell id, so it swells and fades rather than
// flickers. A glowing cell runs on, a dim one tumbles: their chemotaxis, seen. Not
// on the player's cell: the player is its sense of smell.
const SCENT = { from: 0.05, to: 0.45, ease: 0.12, radius: 2.4, opacity: 0.45 }
const scents = new Map()
// the candidate's flagellum in words, up to each length of 6
const SWIMMERS = [
  { name: "none", upTo: 0 },
  { name: "slow", upTo: 2 },
  { name: "medium", upTo: 4 },
  { name: "fast", upTo: 6 },
]

// the openings and spotlights drawn here, by kind: chapters 7, 8 and 9's
const OPENINGS = {
  flagellum: flagellumShot,
  mats: matsShot,
  partners: partnersShot,
}
const SPOTLIGHTS = { pullBack: pullBackShot, lodgers: lodgersShot }

let view

export function renderSoup(entity, ctx, api) {
  const { soup: real } = entity
  if (!real) return
  const started = performance.now()
  const opening = OPENINGS[openingOf(api)?.kind] ? openingOf(api) : null
  const spotlight = SPOTLIGHTS[spotlightOf(api)?.kind] ? spotlightOf(api) : null
  const cutscene = opening || spotlight
  const shot = opening
    ? OPENINGS[opening.kind](real, opening)
    : spotlight
      ? SPOTLIGHTS[spotlight.kind](real, spotlight)
      : null
  const soup = shot ? shot.shown : real
  const brush = cutscene
    ? { pointer: null, dragging: false }
    : api.getEntity("brush")
  view = prepareView(view, soup, () => ({ traits: createTraitHistory() }))
  const ticks = Math.min(soup.tick - view.tick, 64)
  view.tick = soup.tick
  recordTraits(view.traits, soup)

  const page = ctx.getTransform() // the book's, without the camera
  ctx.save()
  const camera = shot?.camera ?? soup.camera
  ctx.translate(PAGE.width / 2, -PAGE.depth / 2)
  const zoom = shot ? shot.zoom : camera.zoom
  ctx.scale(zoom, zoom)
  ctx.translate(-camera.x, camera.z)
  drawWorld(ctx, soup, view, ticks, undefined, () => {
    ctx.save()
    ctx.setTransform(page)
    drawGutter(ctx, { params: PAGE })
    ctx.restore()
  })
  if (soup.oxygen) {
    view.haze ??= createHaze(soup.grid)
    const time =
      soup.tick / soup.params.ticksPerSecond + (cutscene ? cutscene.time : 0)
    drawOxygen(ctx, soup, view.haze, {
      time,
      ticks,
      glow: shot?.glow,
      light: shot?.light,
      divided: shot?.divided,
      grown: shot?.grown,
      bubbling: shot?.bubbling,
    })
  }
  // the life, in the tank's units with z upwards
  ctx.scale(1, -1)
  drawFood(ctx, soup)
  const player = soup.state === PLAYING ? indexOf(soup, soup.player) : -1
  drawScents(ctx, soup, player)
  if (soup.partners) drawPartners(ctx, soup)
  if (shot?.leak) drawLeak(ctx, soup, shot)
  for (let index = 0; index < soup.cells.count; index++) {
    drawCell(ctx, soup, index, index === player)
  }
  drawDivisions(ctx, soup)
  drawBursts(ctx, soup)
  if (soup.partners) drawArrivals(ctx, soup)
  drawPhages(ctx, soup)
  const pointer = brush.pointer && throughCamera(soup, brush.pointer)
  const under =
    soup.state === CHOOSING && pointer
      ? cellUnder(soup, pointer.x, pointer.z)
      : -1
  if (player >= 0 && (!shot || shot.ring)) {
    drawHand(ctx, soup, player, brush.dragging, shot?.ring)
  }
  if (soup.state === CHOOSING && !cutscene) drawCandidates(ctx, soup, under)
  if (shot?.family) drawFamily(ctx, soup, shot)
  ctx.restore()
  if (shot?.stroke) {
    // the hand still in the water, over the whole tank
    const [x, y] = onPage({ ...soup, camera }, shot.stroke.x, shot.stroke.z)
    drawBrush(ctx, soup, [x, 0, -y], true, view.trail)
  } else view.trail.length = 0
  // the opening on the mats names them once they have grown; the family's spotlight needs no names
  if (soup.oxygen && !spotlight && !entity.legend && shot?.bubbling !== 0) {
    drawPlaceNames(ctx, soup, zoom, (x, z) => onPage({ ...soup, camera }, x, z))
  }
  if (cutscene) return

  // the words make way for a panel; the tip goes over them
  const panelOpen = entity.observatory || entity.legend
  if (!panelOpen && soup.state === CHOOSING) drawDeathWords(ctx, soup)
  else if (!panelOpen && player >= 0) drawHint(ctx, soup)
  if (under >= 0) drawCandidateTip(ctx, soup, under)
  if (entity.observatory) drawObservatory(ctx, view.traits, soup)
  if (entity.legend) drawLegend(ctx, soup, brush.pointer)
  if (brush.pointer && !showsSystemCursor(api)) {
    drawPointer(ctx, brush.pointer, brush.dragging)
  }

  drawStats.ms = drawStats.ms * 0.9 + (performance.now() - started) * 0.1
}

/** The other cells' smell of food rising, as glows under them (see `SCENT`). */
function drawScents(ctx, soup, player) {
  const { cells, params } = soup
  const { from, to, ease, radius, opacity } = SCENT
  const color = theme.drop.heat
  if (scents.size > 2 * cells.count + 16) scents.clear()
  additively(ctx, () => {
    for (let index = 0; index < cells.count; index++) {
      if (index === player) continue
      const id = cells.id[index]
      const target = Math.min(
        1,
        Math.max(0, (cells.better[index] - from) / (to - from)),
      )
      const value = (scents.get(id) ?? 0) * (1 - ease) + target * ease
      scents.set(id, value)
      if (value < 0.02) continue
      const [x, z] = shownAt(soup, index)
      drawGlow(ctx, x, z, params.cellRadius * radius, color, opacity * value)
    }
  })
}

/** Where the page shows a point of the tank, through the camera: `[x, y]` on the page. */
export function onPage({ camera, params }, x, z) {
  return [
    params.width / 2 + (x - camera.x) * camera.zoom,
    -(params.depth / 2 + (z - camera.z) * camera.zoom),
  ]
}

/** The chapter this soup is of, for its texts: 7, 8 with oxygen, 9 with partners too. */
function chapterOf({ oxygen, partners }) {
  return partners ? "chapter-9" : oxygen ? "chapter-8" : "chapter-7"
}

/** What to do, at the bottom, through the first life. */
function drawHint(ctx, soup) {
  if (soup.lives <= HINT_LIVES) {
    drawWords(ctx, [t(`${chapterOf(soup)}.hint`)], false)
  }
}

/** What happened, said plainly: dying is how things go, not a mistake; or that the player let the cell go. */
function drawDeathWords(ctx, soup) {
  const { death, oxygen } = soup
  const own = chapterOf(soup)
  const { cause, divisions, descendants } = death
  if (oxygen) {
    const chapter = cause === "oxygen" ? own : "chapter-7"
    drawWords(
      ctx,
      [
        t(`${chapter}.death.${cause}`),
        descendants > 0
          ? t(`${own}.death.family`, { descendants })
          : t(`${own}.death.alone`),
      ],
      true,
    )
    return
  }
  const lines = [t(`chapter-7.death.${cause}`)]
  if (divisions > 0) {
    lines.push(t("chapter-7.death.divided", { count: divisions, descendants }))
  } else if (cause !== "released") lines.push(t("chapter-7.death.undivided"))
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

/** Over the cell under the pointer, while choosing: its store and how fast it swims. */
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
    t(`${chapterOf(soup)}.candidate`, {
      lodgers: cells.lodgers[index],
      shield: cells.tolerance[index],
      store,
      swimmer: t(`chapter-7.swimmer.${swimmerOf(cells.flagellum[index])}`),
    }),
    x,
    y - lift,
  )
  ctx.restore()
}

/** How a flagellum `length` long swims, in words: none, slow, medium or fast. */
function swimmerOf(length) {
  return SWIMMERS.find(({ upTo }) => length <= upTo).name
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
