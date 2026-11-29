import { sample } from "@inglorious/utils/data-structures/field.js"

import { BRICK_TYPES } from "../sim/environment.js"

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
const MOTE_SIZE = 2
const MOTE_LIFE = [60, 180] // ticks
const RESPAWN_TRIES = 8
const AGENT_SIZE = 4
const FADE = 0.995 // how slowly the brightest cell is forgotten

let view

/** Time the last frame took to draw, for the HUD. */
export const drawStats = { ms: 0 }

export function renderSoup(entity, ctx) {
  const { soup, pointer, dragging } = entity
  if (!soup) return
  const started = performance.now()

  view = prepare(view, soup)
  const ticks = Math.min(soup.tick - view.tick, 64)
  view.tick = soup.tick

  drawFields(ctx, soup, view)
  drawPlaces(ctx, soup)
  if (ticks > 0) updateMotes(view.motes, soup, ticks, Math.random)
  drawMotes(ctx, view.motes)
  drawAgents(ctx, soup)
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
  for (const { x, z } of environment.sources) {
    ctx.fillStyle = "rgba(255, 200, 120, 0.9)"
    ctx.beginPath()
    ctx.arc(x, -z, 5, 0, Math.PI * 2)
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
      ctx.globalAlpha = 0.8 * Math.sin(Math.PI * Math.min(progress, 1))
      ctx.fillRect(motes.x[mote] - 1, -motes.z[mote] - 1, MOTE_SIZE, MOTE_SIZE)
    }
  }
  ctx.restore()
}

/**
 * Replicators coloured by what their genome makes them: red for copying speed, green
 * for fidelity, blue for stability, so a population that is changing changes colour.
 * One copying itself has a ring around it.
 */
function drawAgents(ctx, { agents }) {
  ctx.save()
  for (let index = 0; index < agents.count; index++) {
    const x = agents.x[index]
    const z = -agents.z[index]
    ctx.fillStyle = traitColor(agents, index)
    ctx.fillRect(x - AGENT_SIZE / 2, z - AGENT_SIZE / 2, AGENT_SIZE, AGENT_SIZE)
    if (agents.copying[index]) {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)"
      ctx.beginPath()
      ctx.arc(x, z, AGENT_SIZE, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  ctx.restore()
}

export function traitColor({ speed, fidelity, stability }, index) {
  const channel = (value) => Math.round(90 + 165 * value)
  return `rgb(${channel(speed[index])}, ${channel(fidelity[index])}, ${channel(stability[index])})`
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
