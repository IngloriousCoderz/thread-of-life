import { phaseAt } from "@inglorious/engine/animation/timeline.js"
import { additively, drawGlow } from "@inglorious/renderer-2d/crowds/glow.js"
import { smoothstep } from "@inglorious/utils/math/easing.js"
import { lerp } from "@inglorious/utils/math/linear-interpolation.js"
import { clamp } from "@inglorious/utils/math/number.js"
import { createRng } from "@inglorious/utils/math/rng.js"

import { t } from "../../../i18n.js"
import { drawTag } from "../../../view/labels.js"
import { rgbOf, theme, withAlpha } from "../../../view/theme.js"
import {
  createMotes,
  PAGE,
  updateFieldMotes,
} from "../../../view/world-view.js"
import { indexOf, PLAYING } from "../sim/cells.js"
import { GENOME_LENGTH } from "../sim/genome.js"
import { drawCell } from "./cells-view.js"

/**
 * Chapter 8's oxygen: the pool of light the mats live on; a pale haze over the water, thicker where there is more of it;
 * the mats of cyanobacteria it comes from, tangles of green filaments; the bubbles
 * they give off, and others all through the water, as many as there is oxygen, so it
 * shows close up too, where the haze is one even tint; and names on the mats and the
 * hot source, whose corner the oxygen reaches last. Drawn in the tank's units, y down
 * as the world is. Also the chapter's opening, on where the mats come from. It reads the soup and never changes it.
 */

const TAU = Math.PI * 2
const HAZE = 0.42 // the haze's alpha in water full of oxygen
const FILAMENT = { every: 45, length: 13, width: 1.3, alpha: 0.75, growth: 0.3 } // one each `every` square units
const BUBBLE = { every: 420, life: 3.2, rise: 46, radius: 1.8, alpha: 0.7 }
const DISSOLVED = { count: 420, radius: 1.5, alpha: 0.6 } // the bubbles through the water
const SAMPLE_SEED = 8

/**
 * Chapter 8's opening, before its title card:
 *
 * - tank: the whole tank as chapter 7 left it, no mats;
 * - light: the camera closes in on a corner, where light falls on a cell like any other;
 * - divide: it divides, twice, and each generation is greener: nobody turns green
 *   in its own life, the change comes with the copies; the daughters stay joined in
 *   a thread;
 * - grow: the camera backs off a little as such threads grow into mats;
 * - mats: close up on them, bubbling;
 * - spread: the camera pulls back to the whole tank, the oxygen glowing out of
 *   their corner;
 * - closeIn: on to the player's cell, across the tank from them.
 */
export const MATS_PHASES = {
  tank: 0.7,
  light: 1.8,
  divide: 3,
  grow: 2.2,
  mats: 1.4,
  spread: 2.2,
  closeIn: 1.6,
}
const NAME_WIDTH = 300 // room for a name, so it stays on the page
const NAME_DROP = 18 // a name goes this far under its place
const NAME_LOW = 46 // clear of the buttons
const NAME_HIGH = 66 // and of the counter at the top
const SOURCE_CROWD = 92 // how far the cells crowd round the hot source
const SOURCE_NAME = 20 // the hot source's radius, for its name
const CLOSE = 2.4 // the camera on the mats, times the whole tank's
const CLOSER = 4.6 // and on the cell they come from
const GLOW = { radius: 330, opacity: 0.4 }
const LIGHT = { radius: 190, opacity: 0.3 } // the pool of light round the first mat
const DIVISIONS = 2 // of the cell the mats come from, as the opening shows them
const THREAD = { spacing: 2.15, green: 0.6, flagellum: 3, bend: 0.004 } // its cells joined, `spacing` radii apart

/** What chapter 8 opens on: its mats; null without them. */
export function matsOf({ soup }) {
  if (!soup?.oxygen || soup.state !== PLAYING) return null
  if (indexOf(soup, soup.player) < 0) return null
  return { kind: "mats", phases: MATS_PHASES }
}

/**
 * How the opening looks `time` seconds in: the camera (its `zoom` too), and how far
 * the oxygen's glow has come out of the mats (`glow`, 0 to 1, gone by the end: the
 * game starts with none), the light on their corner (`light`), how far they have grown
 * (`grown`) and how much they bubble (`bubbling`), all 0 to 1; and how many times the
 * cell they come from has divided (`divided`, null when it is not to be seen).
 */
export function matsShot(soup, opening) {
  const { name, progress } = phaseAt(opening.phases, opening.time)
  const eased = smoothstep(progress)
  const { camera, oxygen, params } = soup
  const whole = Math.min(PAGE.width / params.width, PAGE.depth / params.depth)
  const middle = { x: params.width / 2, z: params.depth / 2, zoom: whole }
  // as near the mats as the tank's walls let it
  const [mat] = oxygen.mats
  const near = (zoom) => {
    const halfWidth = PAGE.width / zoom / 2
    const halfDepth = PAGE.depth / zoom / 2
    return {
      x: clamp(mat.x, halfWidth, params.width - halfWidth),
      z: clamp(mat.z, halfDepth, params.depth - halfDepth),
      zoom,
    }
  }
  const mats = near(whole * CLOSE)
  const cell = near(whole * CLOSER)
  const [from, to, share] = {
    tank: [middle, middle, 0],
    light: [middle, cell, eased],
    divide: [cell, cell, 0],
    grow: [cell, mats, eased],
    mats: [mats, mats, 0],
    spread: [mats, middle, eased],
    closeIn: [middle, camera, eased],
  }[name]
  const shown = {
    x: lerp(from.x, to.x, share),
    z: lerp(from.z, to.z, share),
    zoom: lerp(from.zoom, to.zoom, share),
  }
  return {
    camera: shown,
    zoom: shown.zoom,
    shown: soup,
    ring: name === "closeIn" ? { store: eased } : null,
    glow: { spread: eased, closeIn: 1 - eased }[name] ?? 0,
    light: { tank: 0, light: eased }[name] ?? 1,
    divided:
      { light: 0, divide: progress * DIVISIONS, grow: DIVISIONS }[name] ?? null,
    grown: { tank: 0, light: 0, divide: 0, grow: progress }[name] ?? 1,
    bubbling: { tank: 0, light: 0, divide: 0, grow: 0, mats: eased }[name] ?? 1,
  }
}

/** What is kept from frame to frame: the haze's little picture, a pixel per grid cell, and the bubbles through the water. */
export function createHaze({ columns, rows }) {
  const canvas = document.createElement("canvas")
  canvas.width = columns
  canvas.height = rows
  const context = canvas.getContext("2d")
  return {
    canvas,
    context,
    image: context.createImageData(columns, rows),
    bubbles: createMotes(DISSOLVED.count),
  }
}

/** The oxygen and its mats, `time` in seconds moving the mats' bubbles, `ticks` gone by since the last frame. */
export function drawOxygen(
  ctx,
  soup,
  haze,
  { time, ticks, glow = 0, light = 1, divided, grown = 1, bubbling = 1 },
) {
  const { mats } = soup.oxygen
  if (mats.length) drawLight(ctx, mats[0], light)
  drawHaze(ctx, soup, haze)
  if (ticks > 0) {
    updateFieldMotes(haze.bubbles, soup, soup.oxygen.field, ticks, Math.random)
  }
  drawDissolved(ctx, haze.bubbles)
  if (glow > 0) {
    additively(ctx, () =>
      drawGlow(
        ctx,
        mats[0].x,
        -mats[0].z,
        GLOW.radius * glow,
        theme.drop.oxygen,
        GLOW.opacity * glow,
      ),
    )
  }
  mats.forEach((mat, index) => {
    drawMat(ctx, mat, index, grown)
    if (bubbling > 0) drawBubbles(ctx, mat, index, time, bubbling)
  })
  if (divided != null) {
    drawThread(ctx, soup, mats[0], {
      divided,
      time,
      alpha: light * (1 - grown),
    })
  }
}

/** The light the mats live on, falling on their corner. */
function drawLight(ctx, { x, z }, light) {
  if (light <= 0) return
  const { radius, opacity } = LIGHT
  additively(ctx, () =>
    drawGlow(ctx, x, -z, radius, theme.drop.light, opacity * light),
  )
}

/**
 * The cell the mats come from, one like the player's, and its daughters, joined end
 * to end: `divided` times, the last division under way, each generation greener and
 * with less of a flagellum.
 */
function drawThread(ctx, soup, { x, z }, { divided, time, alpha }) {
  const { params } = soup
  const generation = Math.ceil(divided)
  const count = 2 ** generation
  const parted = generation ? smoothstep(1 - (generation - divided)) : 1
  const spacing = params.cellRadius * THREAD.spacing
  const place = (order, among) => (order - (among - 1) / 2) * spacing
  const green = generation / DIVISIONS
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(x, -z)
  ctx.scale(1, -1) // cells are drawn with z upwards
  for (let order = 0; order < count; order++) {
    const mother = generation ? place(Math.floor(order / 2), count / 2) : 0
    const along = lerp(mother, place(order, count), parted)
    const across = THREAD.bend * along * along
    const sample = threadCell(along, across, { green, time })
    drawCell(ctx, { ...soup, tick: 0, cells: sample }, 0, false)
    ctx.fillStyle = withAlpha(theme.drop.mat, THREAD.green * green)
    ctx.beginPath()
    const { cellRadius } = params
    ctx.ellipse(along, across, cellRadius * 1.15, cellRadius * 0.85, 0, 0, TAU)
    ctx.fill()
  }
  ctx.restore()
}

/** A cell of the thread, as `drawCell` reads one: no stranger to the player's own. */
function threadCell(x, z, { green, time }) {
  const rng = createRng(SAMPLE_SEED)
  return {
    x: [x],
    z: [z],
    heading: [0],
    flagellum: [THREAD.flagellum * (1 - green)],
    tolerance: [0],
    genome: Array.from({ length: GENOME_LENGTH }, () => rng.random(3)),
    store: [0.7],
    phase: [time * 3],
    beat: [0],
    sting: [0],
    lodgers: [0],
    infected: [0],
    bornAt: [-1e9],
    splitAngle: [0],
  }
}

function drawHaze(ctx, { grid, oxygen, params }, { canvas, context, image }) {
  const { columns, rows } = grid
  const [red, green, blue] = rgbOf(theme.drop.oxygen)
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const pixel = ((rows - 1 - row) * columns + column) * 4
      image.data[pixel] = red
      image.data[pixel + 1] = green
      image.data[pixel + 2] = blue
      image.data[pixel + 3] =
        255 * HAZE * Math.min(1, oxygen.field[row * columns + column])
    }
  }
  context.putImageData(image, 0, 0)
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = "high"
  ctx.drawImage(canvas, 0, -params.depth, params.width, params.depth)
  ctx.restore()
}

/** The bubbles through the water, coming and going where there is oxygen. */
function drawDissolved(ctx, motes) {
  ctx.save()
  ctx.strokeStyle = theme.drop.oxygen
  ctx.lineWidth = 0.6
  for (let mote = 0; mote < motes.count; mote++) {
    if (!motes.life[mote]) continue
    const share = Math.min(1, motes.age[mote] / motes.life[mote])
    ctx.globalAlpha = DISSOLVED.alpha * Math.sin(Math.PI * share)
    ctx.beginPath()
    ctx.arc(motes.x[mote], -motes.z[mote], DISSOLVED.radius, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}

/**
 * The names of the mats and of the hot source, where the page shows them:
 * `onPage(x, z)` gives a point of the tank as `[x, y]` on the page.
 */
export function drawPlaceNames(ctx, { oxygen, environment }, zoom, onPage) {
  const places = [
    ...oxygen.mats.slice(0, 1).map((mat) => ({
      ...mat,
      name: "mats",
      drop: -mat.radius - NAME_DROP / zoom,
    })),
    ...environment.sources.map(({ x, z }) => ({
      x,
      z,
      radius: SOURCE_NAME,
      name: "source",
      drop: SOURCE_CROWD, // above the cells crowding round it
    })),
  ]
  for (const { x, z, radius, name, drop } of places) {
    const [pageX, pageY] = onPage(x, z)
    const reach = radius * zoom
    if (pageX < -reach || pageX > PAGE.width + reach) continue
    if (pageY > reach || pageY < -PAGE.depth - reach) continue
    const text = t(`chapter-8.places.${name}`)
    const half = NAME_WIDTH / 2
    // in the tank's middle rather than past its edge
    drawTag(
      ctx,
      { params: PAGE },
      text,
      clamp(pageX, half, PAGE.width - half),
      clamp(-pageY + drop * zoom, NAME_LOW, PAGE.depth - NAME_HIGH),
      { italic: true },
    )
  }
}

/**
 * A mat: green filaments lying every way, thicker in the middle; `grown`, from 0 to
 * 1, spreading from its middle out, each filament lengthening as it comes.
 */
export function drawMat(ctx, { x, z, radius }, index = 0, grown = 1) {
  const rng = createRng(SAMPLE_SEED + index)
  const count = Math.round((Math.PI * radius * radius) / FILAMENT.every)
  ctx.save()
  ctx.strokeStyle = withAlpha(theme.drop.mat, FILAMENT.alpha)
  ctx.lineWidth = FILAMENT.width
  ctx.lineCap = "round"
  ctx.beginPath()
  for (let filament = 0; filament < count; filament++) {
    const angle = rng.random() * TAU
    const away = rng.random() ** 0.7 * radius
    const cx = x + Math.cos(angle) * away
    const cy = -z + Math.sin(angle) * away
    const heading = rng.random() * TAU
    const bend = heading + rng.random() - 0.5
    // the middle first, the rim last
    const comes = (away / radius) * (1 - FILAMENT.growth)
    const long = clamp((grown - comes) / FILAMENT.growth, 0, 1)
    if (long <= 0) continue
    const half = (FILAMENT.length / 2) * long
    ctx.moveTo(cx - Math.cos(heading) * half, cy - Math.sin(heading) * half)
    ctx.quadraticCurveTo(
      cx,
      cy,
      cx + Math.cos(bend) * half,
      cy + Math.sin(bend) * half,
    )
  }
  ctx.stroke()
  ctx.restore()
}

/** The bubbles a mat gives off: little rings drifting out of it, fading. */
function drawBubbles(ctx, { x, z, radius }, index, time, bubbling) {
  const rng = createRng(SAMPLE_SEED * 100 + index)
  const count = Math.round((Math.PI * radius * radius) / BUBBLE.every)
  ctx.save()
  ctx.lineWidth = 0.8
  for (let bubble = 0; bubble < count; bubble++) {
    const angle = rng.random() * TAU
    const away = Math.sqrt(rng.random()) * radius
    const size = BUBBLE.radius * (0.6 + rng.random() * 0.8)
    const share = (time / BUBBLE.life + rng.random()) % 1
    const out = away + share * BUBBLE.rise
    ctx.strokeStyle = withAlpha(
      theme.drop.oxygen,
      BUBBLE.alpha * bubbling * Math.sin(Math.PI * share),
    )
    ctx.beginPath()
    ctx.arc(x + Math.cos(angle) * out, -z + Math.sin(angle) * out, size, 0, TAU)
    ctx.stroke()
  }
  ctx.restore()
}
