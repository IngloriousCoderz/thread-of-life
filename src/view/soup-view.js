import { sample } from "@inglorious/utils/data-structures/field.js"

import { BRICK_TYPES } from "../sim/environment.js"
import {
  createEvents,
  drawAgents,
  drawEffects,
  noticeEvents,
} from "./agents-view.js"
import {
  cellUnder,
  createCellEvents,
  drawCellFlashes,
  drawCells,
  noticeCells,
} from "./cells-view.js"
import {
  agentUnder,
  createHistory,
  drawGraph,
  drawLabels,
  drawSourceTimers,
  recordHistory,
} from "./overlay.js"
import { onButton } from "./story-view.js"

/**
 * How the soup looks. It reads the soup and never changes it.
 *
 * Plain JavaScript like the simulation, because it loops over every cell and every
 * mote on every frame. What it keeps between frames (the motes, the image the fields
 * are painted on, how bright the brightest cell was) is about looking, not about the
 * soup, so it lives here rather than in the state.
 */

export const BRICK_COLORS = ["#4fc3f7", "#f06292", "#ffd54f", "#81c784"]
const WATER = [8, 22, 38]
const MOTE_COUNT = 1500
const MOTE_SIZE = 1.5 // smaller and fainter than replicators, so the two never mix up
const MOTE_ALPHA = 0.55
const MOTE_LIFE = [60, 180] // ticks
const RESPAWN_TRIES = 8
const FADE = 0.995 // how slowly the brightest cell is forgotten

let view

/** Time the last frame took to draw, for the HUD. */
export const drawStats = { ms: 0 }

export function renderSoup(entity, ctx, api) {
  const { soup, pointer, dragging } = entity
  if (!soup) return
  pointAtButtons(ctx, pointer, api)
  const started = performance.now()

  view = prepare(view, soup)
  const ticks = Math.min(soup.tick - view.tick, 64)
  view.tick = soup.tick

  if (ticks > 0) noticeEvents(view.events, soup)
  if (ticks > 0) noticeCells(view.cells, soup)
  recordHistory(view.history, soup, dragging)

  drawFields(ctx, soup, view)
  drawPlaces(ctx, soup)
  if (ticks > 0) updateMotes(view.motes, soup, ticks, Math.random)
  drawMotes(ctx, view.motes)
  drawEffects(ctx, view.events, BRICK_COLORS)
  const agent = pointer ? agentUnder(soup, pointer) : -1
  drawCells(ctx, soup, pointer && agent < 0 ? cellUnder(soup, pointer) : -1)
  drawCellFlashes(ctx, view.cells)
  drawAgents(ctx, soup, agent)
  drawSourceTimers(ctx, soup)
  drawLabels(ctx, soup, pointer)
  drawGraph(ctx, soup, view.history)
  if (pointer) drawBrush(ctx, soup, pointer, dragging)

  drawStats.ms = drawStats.ms * 0.9 + (performance.now() - started) * 0.1
}

/**
 * Paints each cell: dark water, warmed towards orange by heat, hazed yellow by lipids,
 * lit up a little by bricks. The image is one pixel per cell, flipped so that z grows
 * upwards; drawn stretched with smoothing on, it reads as a liquid rather than a grid.
 *
 * @returns {{ lipids: number, bricks: number }} The highest amounts found, for scaling the next frame.
 */
export function paintFields({ fields, grid }, pixels, scale) {
  const { columns, rows } = grid
  const { temperature, lipids, bricks } = fields
  let lipidPeak = 0
  let brickPeak = 0

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column
      let brickTotal = 0
      for (let type = 0; type < BRICK_TYPES; type++)
        brickTotal += bricks[type][index]

      lipidPeak = Math.max(lipidPeak, lipids[index])
      brickPeak = Math.max(brickPeak, brickTotal)

      const heat = clamp01(temperature[index])
      const haze = scale.lipids ? clamp01(lipids[index] / scale.lipids) : 0
      const glow = scale.bricks ? clamp01(brickTotal / scale.bricks) : 0

      const pixel = ((rows - 1 - row) * columns + column) * 4
      pixels[pixel] = WATER[0] + heat * 170 + haze * 70 + glow * 25
      pixels[pixel + 1] = WATER[1] + heat * 60 + haze * 60 + glow * 30
      pixels[pixel + 2] = WATER[2] - heat * 10 + glow * 40
      pixels[pixel + 3] = 255
    }
  }

  return { lipids: lipidPeak, bricks: brickPeak }
}

export function createMotes(count = MOTE_COUNT) {
  return {
    count,
    x: new Float32Array(count),
    z: new Float32Array(count),
    type: new Uint8Array(count),
    age: new Float32Array(count),
    life: new Float32Array(count), // 0 means waiting to be born
  }
}

/**
 * Motes are how bricks are shown: dots in the colour of their type, born more often
 * where that type is concentrated, carried by the current for a few seconds. They are
 * only a picture of the concentrations, which is what the simulation knows.
 */
export function updateMotes(motes, soup, ticks, random) {
  const { fields, grid, params } = soup
  const peaks = fields.bricks.map(peakOf)

  for (let mote = 0; mote < motes.count; mote++) {
    if (motes.life[mote] && motes.age[mote] < motes.life[mote]) {
      const x = motes.x[mote]
      const z = motes.z[mote]
      motes.x[mote] = x + sample(fields.u, grid, x, z) * ticks
      motes.z[mote] = z + sample(fields.v, grid, x, z) * ticks
      motes.age[mote] += ticks
      continue
    }

    motes.life[mote] = 0
    for (let attempt = 0; attempt < RESPAWN_TRIES; attempt++) {
      const type = Math.floor(random() * BRICK_TYPES)
      const x = random() * params.width
      const z = random() * params.depth
      const peak = peaks[type]
      if (peak && random() < sample(fields.bricks[type], grid, x, z) / peak) {
        motes.x[mote] = x
        motes.z[mote] = z
        motes.type[mote] = type
        motes.age[mote] = 0
        motes.life[mote] =
          MOTE_LIFE[0] + random() * (MOTE_LIFE[1] - MOTE_LIFE[0])
        break
      }
    }
  }
}

function prepare(current, soup) {
  const { columns, rows } = soup.grid
  const fresh =
    !current ||
    current.seed !== soup.seed ||
    soup.tick < current.tick ||
    current.columns !== columns ||
    current.rows !== rows

  if (!fresh) return current

  const canvas = document.createElement("canvas")
  canvas.width = columns
  canvas.height = rows
  const context = canvas.getContext("2d")

  return {
    seed: soup.seed,
    tick: soup.tick,
    columns,
    rows,
    canvas,
    context,
    image: context.createImageData(columns, rows),
    scale: { lipids: 0, bricks: 0 },
    motes: createMotes(),
    events: createEvents(),
    cells: createCellEvents(),
    history: createHistory(),
  }
}

function drawFields(ctx, soup, current) {
  const { width, depth } = soup.params
  const peaks = paintFields(soup, current.image.data, current.scale)
  current.scale.lipids = Math.max(peaks.lipids, current.scale.lipids * FADE)
  current.scale.bricks = Math.max(peaks.bricks, current.scale.bricks * FADE)

  current.context.putImageData(current.image, 0, 0)
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(current.canvas, 0, -depth, width, depth)
  ctx.restore()
}

function drawPlaces(ctx, { environment }) {
  ctx.save()

  ctx.setLineDash([4, 4])
  ctx.strokeStyle = "rgba(190, 160, 120, 0.6)"
  for (const { x, z, radius } of environment.minerals) {
    ctx.beginPath()
    ctx.arc(x, -z, radius, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.setLineDash([])
  // a source shrinks and dims as it dies down; the warm water around it shows it too
  for (const { x, z, strength } of environment.sources) {
    if (strength <= 0) continue
    ctx.fillStyle = `rgba(255, 200, 120, ${0.3 + 0.6 * strength})`
    ctx.beginPath()
    ctx.arc(x, -z, 2 + 4 * strength, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.restore()
}

function drawMotes(ctx, motes) {
  ctx.save()
  for (let type = 0; type < BRICK_TYPES; type++) {
    ctx.fillStyle = BRICK_COLORS[type]
    for (let mote = 0; mote < motes.count; mote++) {
      if (!motes.life[mote] || motes.type[mote] !== type) continue
      const progress = motes.age[mote] / motes.life[mote]
      ctx.globalAlpha = MOTE_ALPHA * Math.sin(Math.PI * Math.min(progress, 1))
      ctx.fillRect(
        motes.x[mote] - MOTE_SIZE / 2,
        -motes.z[mote] - MOTE_SIZE / 2,
        MOTE_SIZE,
        MOTE_SIZE,
      )
    }
  }
  ctx.restore()
}

function drawBrush(ctx, { params }, [x, , z], dragging) {
  ctx.save()
  ctx.strokeStyle = dragging
    ? "rgba(255, 255, 255, 0.7)"
    : "rgba(255, 255, 255, 0.3)"
  ctx.lineWidth = dragging ? 2 : 1
  ctx.beginPath()
  ctx.arc(x, -z, params.brushRadius, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
}

function peakOf(field) {
  let peak = 0
  for (let index = 0; index < field.length; index++) {
    if (field[index] > peak) peak = field[index]
  }
  return peak
}

function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value
}

/** A hand cursor over a card's button, the usual arrow everywhere else. */
function pointAtButtons(ctx, pointer, api) {
  const style = ctx.canvas?.style
  if (!style || !api) return
  const card = api.getEntity("intro") ?? api.getEntity("complete")
  const over =
    card && pointer && onButton(card, api.getEntity("game").size, pointer)
  const cursor = over ? "pointer" : ""
  if (style.cursor !== cursor) style.cursor = cursor
}
