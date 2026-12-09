import { sample } from "@inglorious/utils/data-structures/field.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"

import { BRICK_TYPES } from "../sim/environment.js"
import { WORLD_PARAMETERS } from "../sim/parameters.js"
import { rgbOf, theme, withAlpha } from "./theme.js"

/**
 * How the world looks: liquid, bricks, places and the brush. A chapter's soup view
 * draws its life on top (see `src/chapters/chapter-2/view/soup-view.js`). It reads
 * the soup and never changes it.
 *
 * Plain JavaScript like the simulation, because it loops over every cell and every
 * mote on every frame. What it keeps between frames (the motes, the image the fields
 * are painted on, how bright the brightest cell was) is about looking, not about the
 * soup, so it lives here rather than in the state.
 *
 * Lipids are drawn on a fixed scale, `lipids` from the chapter's view: no haze up
 * to `from`, full haze at `to`. Scaled to the brightest cell instead, one burst
 * membrane (all its lipids returned to one cell) dimmed the whole cloud for seconds,
 * and a thin cloud looked as thick as a rich one. Bricks are still scaled to the
 * brightest cell, as they vary far more from tank to tank.
 */

// how strongly each field tints the water: heat adds its light, lipids haze it,
// bricks light it a little in the instrument's ink
const HEAT_LIGHT = 0.6
const LIPID_HAZE = 0.6
const BRICK_GLOW = 0.12
const VIGNETTE = { from: 0.4, to: 0.9, alpha: 0.85 } // shares of the tank's half-diagonal
const MINERAL_TINT = 0.14
const MINERAL_RIM = 0.75
const MOTE_COUNT = 1500
const MOTE_SIZE = 1.5 // smaller and fainter than replicators, so the two never mix up
const MOTE_ALPHA = 0.55
const MOTE_LIFE = [60, 180] // ticks
const RESPAWN_TRIES = 8
const FADE = 0.995 // how slowly the brightest cell of bricks is forgotten
const NO_LIPIDS = { from: 0, to: 1 }
const TRAIL_LENGTH = 14 // frames of the drag the brush's tail remembers
const TRAIL_WIDTH = 6
const TRAIL_ALPHA = 0.35

/** Time the last frame took to draw, for the HUD. */
export const drawStats = { ms: 0 }

/**
 * The page the soup fills, in the units the HUD, the panels and the pointer use: the
 * game's own tank. A smaller tank, in the same proportions, is drawn zoomed in to
 * fill it, so what is in it reads bigger (chapter 2).
 */
export const PAGE = {
  width: WORLD_PARAMETERS.width,
  depth: WORLD_PARAMETERS.depth,
}

/** Page units per unit of the tank: 1 for a tank as big as the page, more for a smaller one. */
export function tankScale({ width }) {
  return PAGE.width / width
}

/** A point of the page, as the pointer gives it (`v(x, 0, z)`), in the tank's units. */
export function toTank(params, [x, y, z]) {
  const scale = tankScale(params)
  return [x / scale, y, z / scale]
}

/**
 * The view of the soup: what is kept between frames. A fresh one when the soup is
 * new (another seed, or rewound); `createExtra` adds what the chapter keeps.
 */
export function prepareView(current, soup, createExtra = () => ({})) {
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
    scale: { bricks: 0 },
    motes: createMotes(),
    trail: [], // the brush's last places, x and y in turn (`drawBrush`)
    ...createExtra(),
  }
}

/**
 * The water, its heat and lipids, the places, and the bricks as motes moved on by
 * `ticks`. `lipids` is the range of amounts the lipid haze spans, `{ from, to }`;
 * `onWater(ctx)` draws what shades the water but not what is in it, such as the
 * book's fold, which would otherwise dim the life in the middle of the tank.
 */
export function drawWorld(
  ctx,
  soup,
  view,
  ticks,
  lipids = NO_LIPIDS,
  onWater = () => {},
) {
  drawFields(ctx, soup, view, lipids)
  drawVignette(ctx, soup)
  onWater(ctx)
  drawPlaces(ctx, soup)
  if (ticks > 0) updateMotes(view.motes, soup, ticks, Math.random)
  drawMotes(ctx, view.motes)
}

/**
 * Paints each cell: dark water, warmed amber by heat, hazed yellow by lipids,
 * lit up a little by bricks. The image is one pixel per cell, flipped so that z grows
 * upwards; drawn stretched with smoothing on, it reads as a liquid rather than a grid.
 *
 * @param {{ bricks: number }} scale - The brightest bricks, from the last frames.
 * @param {{ from: number, to: number }} haze - Lipids from no haze to full haze.
 * @returns {{ bricks: number }} The highest amount of bricks found, for scaling the next frame.
 */
export function paintFields({ fields, grid }, pixels, scale, haze = NO_LIPIDS) {
  const { columns, rows } = grid
  const { temperature, lipids, bricks } = fields
  const hazeSpan = haze.to - haze.from
  const mix = liquidMix()
  let brickPeak = 0

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column
      let brickTotal = 0
      for (let type = 0; type < BRICK_TYPES; type++)
        brickTotal += bricks[type][index]

      brickPeak = Math.max(brickPeak, brickTotal)

      const heat = clamp01(temperature[index])
      const thick = clamp01((lipids[index] - haze.from) / hazeSpan)
      const glow = scale.bricks ? clamp01(brickTotal / scale.bricks) : 0

      paintLiquid(
        pixels,
        ((rows - 1 - row) * columns + column) * 4,
        { heat, thick, glow },
        mix,
      )
    }
  }

  return { bricks: brickPeak }
}

/**
 * One pixel of liquid, at `pixel` in `pixels` (RGBA): the theme's water, lit by
 * `heat`, hazed by lipids (`thick`), lit up a little by bricks (`glow`), each from 0
 * to 1. `mix` is `liquidMix()`, worked out once for a whole image.
 */
export function paintLiquid(
  pixels,
  pixel,
  { heat = 0, thick = 0, glow = 0 },
  mix = liquidMix(),
) {
  const { water, warm, hazy, lit } = mix
  for (let channel = 0; channel < 3; channel++) {
    pixels[pixel + channel] =
      water[channel] +
      heat * warm[channel] +
      thick * hazy[channel] +
      glow * lit[channel]
  }
  pixels[pixel + 3] = 255
}

/**
 * What each field adds to the water, from the theme: heat its light, lipids a haze
 * towards their colour, bricks a little of the instrument's ink.
 */
export function liquidMix({ drop } = theme) {
  const water = rgbOf(drop.water)
  const lipids = rgbOf(drop.lipids)
  return {
    water,
    warm: rgbOf(drop.heat).map((value) => value * HEAT_LIGHT),
    hazy: lipids.map((value, channel) => (value - water[channel]) * LIPID_HAZE),
    lit: rgbOf(drop.ink).map((value) => value * BRICK_GLOW),
  }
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

/**
 * Motes of one field, such as chapter 6's hydrogen: as the bricks' (`updateMotes`),
 * born in proportion to `field` and carried by the current.
 */
export function updateFieldMotes(motes, soup, field, ticks, random) {
  const { fields, grid, params } = soup
  const peak = peakOf(field)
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
    if (!peak) continue
    for (let attempt = 0; attempt < RESPAWN_TRIES; attempt++) {
      const x = random() * params.width
      const z = random() * params.depth
      if (random() < sample(field, grid, x, z) / peak) {
        motes.x[mote] = x
        motes.z[mote] = z
        motes.age[mote] = 0
        motes.life[mote] =
          MOTE_LIFE[0] + random() * (MOTE_LIFE[1] - MOTE_LIFE[0])
        break
      }
    }
  }
}

/** Motes of one field in one colour, fading in and out as the bricks'. */
export function drawFieldMotes(ctx, motes, color) {
  ctx.save()
  ctx.fillStyle = color
  for (let mote = 0; mote < motes.count; mote++) {
    if (!motes.life[mote]) continue
    const progress = motes.age[mote] / motes.life[mote]
    ctx.globalAlpha = MOTE_ALPHA * Math.sin(Math.PI * Math.min(progress, 1))
    ctx.fillRect(
      motes.x[mote] - MOTE_SIZE / 2,
      -motes.z[mote] - MOTE_SIZE / 2,
      MOTE_SIZE,
      MOTE_SIZE,
    )
  }
  ctx.restore()
}

function drawFields(ctx, soup, current, lipids) {
  const { width, depth } = soup.params
  const peaks = paintFields(soup, current.image.data, current.scale, lipids)
  current.scale.bricks = Math.max(peaks.bricks, current.scale.bricks * FADE)

  current.context.putImageData(current.image, 0, 0)
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(current.canvas, 0, -depth, width, depth)
  ctx.restore()
}

/** Darker towards the rim, like an eyepiece. */
function drawVignette(ctx, { params }) {
  const { width, depth } = params
  const reach = Math.hypot(width, depth) / 2
  const vignette = ctx.createRadialGradient(
    width / 2,
    -depth / 2,
    reach * VIGNETTE.from,
    width / 2,
    -depth / 2,
    reach * VIGNETTE.to,
  )
  vignette.addColorStop(0, withAlpha(theme.drop.waterEdge, 0))
  vignette.addColorStop(1, withAlpha(theme.drop.waterEdge, VIGNETTE.alpha))
  ctx.save()
  ctx.fillStyle = vignette
  ctx.fillRect(0, -depth, width, depth)
  ctx.restore()
}

function drawPlaces(ctx, { environment }) {
  for (const { x, z, radius } of environment.minerals) {
    drawMineral(ctx, x, z, radius)
  }
  for (const { x, z, strength } of environment.sources) {
    if (strength > 0) drawSource(ctx, x, z, strength)
  }
}

/** A mineral surface: a faint patch of clay inside a dashed circle. */
export function drawMineral(ctx, x, z, radius) {
  const { mineral } = theme.drop
  ctx.save()
  const tint = ctx.createRadialGradient(x, -z, 0, x, -z, radius)
  tint.addColorStop(0, withAlpha(mineral, MINERAL_TINT))
  tint.addColorStop(1, withAlpha(mineral, 0))
  ctx.fillStyle = tint
  ctx.beginPath()
  ctx.arc(x, -z, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = withAlpha(mineral, MINERAL_RIM)
  ctx.stroke()
  ctx.restore()
}

/**
 * A hot source: a bright spot that shrinks and dims as it dies down (`strength`
 * from 1 to 0); the warm water around it shows it too.
 */
export function drawSource(ctx, x, z, strength) {
  ctx.save()
  ctx.fillStyle = withAlpha(theme.drop.heatCore, 0.35 + 0.65 * strength)
  ctx.beginPath()
  ctx.arc(x, -z, 2 + 4 * strength, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawMotes(ctx, motes) {
  const { bricks } = theme.drop
  ctx.save()
  for (let type = 0; type < BRICK_TYPES; type++) {
    ctx.fillStyle = bricks[type]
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

/**
 * A camera close on a point of the tank, for pulling back: with `closeness` 1 the
 * point is at the middle of the view, `zoom` times larger; with 0 the view is the
 * whole tank, as usual; in between it eases from one to the other. Call between
 * `ctx.save()` and `ctx.restore()`.
 */
export function zoomOn(ctx, { params }, [x, , z], zoom, closeness) {
  const eased = smoothstep(closeness)
  const scale = 1 + (zoom - 1) * eased
  const anchorX = x + (params.width / 2 - x) * eased
  const anchorY = -z + (-params.depth / 2 + z) * eased
  ctx.translate(anchorX, anchorY)
  ctx.scale(scale, scale)
  ctx.translate(-x, z)
}

/**
 * The player's hand, at the pointer on the page: a gilt ring as big as the brush is
 * in the tank, brighter and with a soft glow round it while
 * dragging, the tail of the drag fading behind it. The tail is the ring's last
 * places, kept in `trail` (the view's) from frame to frame: it grows while dragging
 * and draws back into the ring once the drag ends.
 */
export function drawBrush(ctx, { params }, [x, , z], dragging, trail = []) {
  const { hand } = theme.drop
  if (dragging) {
    trail.unshift(x, -z)
    if (trail.length > TRAIL_LENGTH * 2) trail.length = TRAIL_LENGTH * 2
  } else trail.length = Math.max(0, trail.length - 2)

  ctx.save()
  ctx.lineCap = "round"
  for (let step = 1; step < trail.length / 2; step++) {
    const fade = 1 - step / TRAIL_LENGTH
    ctx.strokeStyle = withAlpha(hand, TRAIL_ALPHA * fade)
    ctx.lineWidth = TRAIL_WIDTH * fade
    ctx.beginPath()
    ctx.moveTo(trail[step * 2 - 2], trail[step * 2 - 1])
    ctx.lineTo(trail[step * 2], trail[step * 2 + 1])
    ctx.stroke()
  }

  ctx.beginPath()
  ctx.arc(x, -z, params.brushRadius * tankScale(params), 0, Math.PI * 2)
  if (dragging) {
    ctx.globalCompositeOperation = "lighter"
    ctx.strokeStyle = withAlpha(hand, 0.25)
    ctx.lineWidth = 6
    ctx.stroke()
    ctx.globalCompositeOperation = "source-over"
  }
  ctx.strokeStyle = withAlpha(hand, dragging ? 0.9 : 0.5)
  ctx.lineWidth = dragging ? 1.6 : 1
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
