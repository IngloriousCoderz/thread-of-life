import { drawBush, drawButton } from "../src/view/page.js"
import { FONT_FAMILIES, fontOf, theme, withAlpha } from "../src/view/theme.js"
import {
  CHAPTERS,
  DONE,
  drawFirstChapter,
  rng,
  WORLD,
} from "./book-pictures.js"

/*
 * A throwaway mockup: the vent look's start screen, as the book's is a closed
 * book. No desk and no book here: the cover is the sea at night seen from above,
 * moonlight rippling on it, the title glowing over it with Play, Chapters and
 * Language; Play dives, the surface falling away, marine snow streaming up past
 * the eye, the water darkening down to the vent's glow, where the tank fades in;
 * Chapters is a depth chart, the parts as zones and the chapters as stations down
 * a line to the vent, lit once completed.
 *
 * Plain 2D canvas, in the game's units (800 by 600) fitted to the screen, the
 * water round them filling it. ?shot hides the buttons; ?t=0..1 freezes a moment;
 * ?open=play|contents chooses where the dive ends. P, C dive, R goes back up.
 */

const OPENING = 2.6 // seconds
const SNOW = 380 // motes of marine snow
const PASSES = 1.4 // how many times the snow streams past on the way down
const FOCAL = 0.42 // how much the nearest motes spread, in screen heights
const NEAR = 0.04 // the nearest a mote comes before it passes
const DEPTH = 2500 // metres, at the vent
const SURFACE = "#0c3a52" // the sea under the moon, at the surface
const DEEP = "#01040a" // as the vent look's desk
const MOON = "#cfe9f2"

// the vent look's: a visitor who last chose the book gets the vent through the address
if (theme.desk.book) {
  const address = new URL(location.href)
  address.searchParams.set("theme", "vent")
  location.replace(address)
}

const search = new URLSearchParams(location.search)
if (search.has("shot")) document.querySelector("nav").hidden = true
const canvas = document.querySelector("canvas")
const ctx = canvas.getContext("2d")
const state = {
  open: search.get("open") === "contents" ? "contents" : "play",
  t: Number(search.get("t") ?? 0),
  from: null,
}

await Promise.all(
  FONT_FAMILIES.flatMap((family) => [
    document.fonts.load(`16px "${family}"`),
    document.fonts.load(`italic 16px "${family}"`),
    document.fonts.load(`600 16px "${family}"`),
    document.fonts.load(`700 16px "${family}"`),
  ]),
)

// the snow: where each mote is across the view (-1 to 1) and how far below the eye
const random = rng(2500)
const snow = Array.from({ length: SNOW }, () => ({
  x: (random() * 2 - 1) * 1.6,
  y: (random() * 2 - 1) * 1.2,
  z: random(),
  tint: random(),
}))
// the tank the dive ends in, and the chart, painted once
const tank = picture((c) => drawFirstChapter(c, { gutter: false }))

addEventListener("resize", draw)
addEventListener("keydown", ({ code }) => {
  if (code === "KeyP") dive("play")
  if (code === "KeyC") dive("contents")
  if (code === "KeyR") surface()
})
for (const button of document.querySelectorAll("nav button")) {
  button.addEventListener("click", () =>
    button.dataset.open ? dive(button.dataset.open) : surface(),
  )
}
window.showMoment = (t, target = state.open) => {
  state.open = target
  state.from = null
  state.t = t
  draw()
}
draw()

function dive(target) {
  state.open = target
  state.from = performance.now()
  requestAnimationFrame(play)
}

function surface() {
  state.from = null
  state.t = 0
  draw()
}

function play(now) {
  if (state.from == null) return
  state.t = Math.min(1, (now - state.from) / 1000 / OPENING)
  draw()
  if (state.t < 1) requestAnimationFrame(play)
}

function draw() {
  const ratio = devicePixelRatio || 1
  canvas.width = innerWidth * ratio
  canvas.height = innerHeight * ratio
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  const { t } = state
  const width = innerWidth
  const height = innerHeight
  // how deep, 0 at the surface to 1 at the vent; the dive eases in and out
  const depth = smoothstep(t)
  const speed = 6 * t * (1 - t) // depth's rate, for the snow's streaks

  drawWater(ctx, width, height, depth)
  drawSurface(ctx, width, height, depth)
  drawSnow(ctx, width, height, depth, speed)
  drawGlow(ctx, width, height, smoothstep(clamp((t - 0.45) / 0.45)))

  // the game's units, fitted to the screen
  const scale = Math.min(width / WORLD.width, height / WORLD.depth)
  ctx.save()
  ctx.translate(
    (width - WORLD.width * scale) / 2,
    (height - WORLD.depth * scale) / 2,
  )
  ctx.scale(scale, scale)
  drawCover(ctx, depth)
  drawGauge(ctx, depth, bump(t, 0.08, 0.9))
  ctx.restore()

  // where it lands: the tank, filling the screen, or the chart
  const arrived = smoothstep(clamp((t - 0.86) / 0.14))
  if (arrived > 0) {
    ctx.save()
    ctx.globalAlpha = arrived
    if (state.open === "contents") {
      ctx.translate(
        (width - WORLD.width * scale) / 2,
        (height - WORLD.depth * scale) / 2,
      )
      ctx.scale(scale, scale)
      drawChart(ctx)
    } else {
      const cover = Math.max(width / WORLD.width, height / WORLD.depth)
      ctx.drawImage(
        tank,
        (width - WORLD.width * cover) / 2,
        (height - WORLD.depth * cover) / 2,
        WORLD.width * cover,
        WORLD.depth * cover,
      )
    }
    ctx.restore()
  }
}

/** The water, from the moonlit surface down to the dark at the vent. */
function drawWater(c, width, height, depth) {
  const shade = mix(SURFACE, DEEP, Math.min(1, depth * 1.4))
  const water = c.createRadialGradient(
    width * 0.5,
    height * 0.45,
    0,
    width * 0.5,
    height * 0.5,
    Math.hypot(width, height) * 0.6,
  )
  water.addColorStop(0, shade)
  water.addColorStop(1, mix(shade, "#000000", 0.6))
  c.fillStyle = water
  c.fillRect(0, 0, width, height)
}

/**
 * The surface from above at night: the moon's reflection, broken up by the ripples,
 * shrinking towards the middle and fading as the eye sinks under it.
 */
function drawSurface(c, width, height, depth) {
  const shown = 1 - smoothstep(clamp(depth / 0.2))
  if (shown <= 0) return
  c.save()
  c.globalAlpha = shown
  // the moon's reflection, high on the right
  const moon = c.createRadialGradient(
    width * 0.72,
    height * 0.22,
    0,
    width * 0.72,
    height * 0.22,
    height * 0.5,
  )
  moon.addColorStop(0, withAlpha(MOON, 0.16))
  moon.addColorStop(1, withAlpha(MOON, 0))
  c.fillStyle = moon
  c.fillRect(0, 0, width, height)
  // the ripples: thin broken lines of light, brightest under the moon
  const ripples = rng(11)
  c.lineCap = "round"
  for (let line = 0; line < 70; line++) {
    const y = (line / 70) * height * 1.1 - height * 0.05
    const phase = ripples() * Math.PI * 2
    const step = 14
    for (let x = -20; x < width + 20; x += step * 2) {
      const near = Math.hypot(
        (x - width * 0.72) / width,
        (y - height * 0.22) / height,
      )
      const glint = Math.max(
        0,
        Math.sin(x * 0.013 + phase) + ripples() * 0.6 - 0.4,
      )
      const alpha = glint * (0.05 + 0.3 * Math.max(0, 1 - near * 1.8))
      if (alpha < 0.01) continue
      c.strokeStyle = withAlpha(MOON, alpha)
      c.lineWidth = 1 + glint
      c.beginPath()
      c.moveTo(x, y + Math.sin(x * 0.02 + phase) * 3)
      c.quadraticCurveTo(
        x + step / 2,
        y + Math.sin(x * 0.02 + phase + 1) * 3 - 2,
        x + step,
        y + Math.sin(x * 0.02 + phase + 2) * 3,
      )
      c.stroke()
    }
  }
  c.restore()
}

/**
 * Marine snow: motes hanging in the water below the eye, as big and bright as they
 * are near; while diving they stream outwards past it, streaked by the speed.
 */
function drawSnow(c, width, height, depth, speed) {
  const travel = depth * PASSES
  const middle = [width / 2, height / 2]
  const focal = height * FOCAL
  c.save()
  c.lineCap = "round"
  for (const mote of snow) {
    const at = (back) => {
      const z = NEAR + (1 - NEAR) * fract(mote.z - travel + back)
      return {
        x: middle[0] + (mote.x / z) * focal * 0.25,
        y: middle[1] + (mote.y / z) * focal * 0.25,
        z,
      }
    }
    const now = at(0)
    const before = at(Math.min(0.02, speed * 0.01))
    if (before.z < now.z) continue // just passed and come round again
    const near = 1 - now.z
    const size = 0.6 + near * 1.8
    // the glints of the bricks' colours deep down, pale at the top
    const color =
      mote.tint < 0.9 ? MOON : theme.drop.bricks[Math.floor(mote.tint * 16) % 4]
    const alpha = (0.1 + near * 0.4) * (0.5 + 0.5 * Math.min(1, depth * 3))
    c.strokeStyle = withAlpha(color, alpha)
    c.lineWidth = size
    c.beginPath()
    c.moveTo(before.x, before.y)
    c.lineTo(now.x + 0.01, now.y)
    c.stroke()
  }
  c.restore()
}

/** The vent's glow, rising out of the dark as the dive nears it. */
function drawGlow(c, width, height, shown) {
  if (shown <= 0) return
  const { heat, heatCore } = theme.drop
  const radius = Math.min(width, height) * (0.15 + 0.45 * shown)
  const glow = c.createRadialGradient(
    width / 2,
    height / 2,
    0,
    width / 2,
    height / 2,
    radius,
  )
  glow.addColorStop(0, withAlpha(heatCore, 0.5 * shown))
  glow.addColorStop(0.25, withAlpha(heat, 0.3 * shown))
  glow.addColorStop(1, withAlpha(heat, 0))
  c.fillStyle = glow
  c.fillRect(0, 0, width, height)
}

/** The title, the bush and the buttons, on the surface: left behind by the dive. */
function drawCover(c, depth) {
  const shown = 1 - smoothstep(clamp(depth / 0.2))
  if (shown <= 0) return
  const away = 1 / (1 + depth * 4)
  const { page } = theme
  c.save()
  c.globalAlpha = shown
  c.translate(400, 300)
  c.scale(away, away)
  c.translate(-400, -300)
  c.textAlign = "center"
  c.textBaseline = "alphabetic"
  c.font = fontOf("display", 64, { weight: 700 })
  c.fillStyle = page.ink
  c.shadowColor = withAlpha("#3dc8ff", 0.55)
  c.shadowBlur = 24
  c.fillText("Thread of Life", 400, 190)
  c.shadowBlur = 0
  drawBush(c, page.sepia, 400, 262, 180)
  ;["Play", "Chapters", "Language"].forEach((label, index) => {
    c.save()
    c.translate(400, 378 + index * 52)
    drawButton(c, {
      width: 220,
      height: 38,
      label,
      size: 16,
      hovered: index === 0,
    })
    c.restore()
  })
  c.restore()
}

/** How deep the dive has gone, on the right: a scale, and the metres. */
function drawGauge(c, depth, shown) {
  if (shown <= 0) return
  const { page } = theme
  const x = 760
  const top = 120
  const bottom = 480
  c.save()
  c.globalAlpha = shown * 0.85
  c.strokeStyle = withAlpha(page.ink, 0.35)
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(x, top)
  c.lineTo(x, bottom)
  for (let tick = 0; tick <= 10; tick++) {
    const y = top + ((bottom - top) * tick) / 10
    c.moveTo(x - (tick % 5 ? 4 : 8), y)
    c.lineTo(x, y)
  }
  c.stroke()
  const y = top + (bottom - top) * depth
  c.fillStyle = theme.button.stroke
  c.beginPath()
  c.moveTo(x + 2, y)
  c.lineTo(x + 10, y - 5)
  c.lineTo(x + 10, y + 5)
  c.closePath()
  c.fill()
  c.font = fontOf("text", 13, { weight: 600 })
  c.textAlign = "right"
  c.textBaseline = "middle"
  c.fillStyle = page.ink
  c.fillText(`${Math.round((depth * DEPTH) / 10) * 10} m`, x - 14, y)
  c.restore()
}

/**
 * Chapters, as a depth chart: a line down from the surface to the vent, each part
 * a zone along it, each chapter a station on it, lit and ticked once completed;
 * the chapter under the pointer pings. The next part, deeper, still in the dark.
 */
function drawChart(c) {
  const { page, drop, button } = theme
  // the water, the snow hanging still and the vent's glow at the bottom
  c.fillStyle = DEEP
  c.fillRect(-2000, -2000, 4800, 4600)
  const glow = c.createRadialGradient(400, 700, 0, 400, 700, 420)
  glow.addColorStop(0, withAlpha(drop.heat, 0.35))
  glow.addColorStop(1, withAlpha(drop.heat, 0))
  c.fillStyle = glow
  c.fillRect(-2000, 0, 4800, 2600)
  const motes = rng(5)
  for (let mote = 0; mote < 260; mote++) {
    c.fillStyle = withAlpha(MOON, 0.08 + motes() * 0.2)
    c.fillRect(motes() * 800, motes() * 600, 1.4, 1.4)
  }

  const line = 250 // the descent, across
  c.textBaseline = "alphabetic"
  c.textAlign = "left"
  c.font = fontOf("display", 34, { weight: 700 })
  c.fillStyle = page.ink
  c.fillText("Chapters", line - 40, 76)

  const stations = CHAPTERS.map((_, index) => 196 + index * 58)
  const lit = stations[DONE] // down to the station being played
  // the line: lit down to where the player has reached, faint beyond
  c.lineWidth = 2
  c.strokeStyle = withAlpha(button.stroke, 0.8)
  c.beginPath()
  c.moveTo(line, 104)
  c.lineTo(line, lit)
  c.stroke()
  c.setLineDash([3, 6])
  c.strokeStyle = withAlpha(page.ink, 0.3)
  c.beginPath()
  c.moveTo(line, lit)
  c.lineTo(line, 590)
  c.stroke()
  c.setLineDash([])

  // the depths, on the left of the line
  c.font = fontOf("text", 11, { italic: true })
  c.textAlign = "right"
  c.fillStyle = withAlpha(page.sepia, 0.7)
  ;[
    [104, "surface"],
    [580, "vent, 2,500 m"],
  ].forEach(([y, label]) => c.fillText(label, line - 16, y + 4))

  // the part, as a zone
  c.textAlign = "left"
  c.font = fontOf("text", 11, { weight: 600 })
  c.letterSpacing = "3px"
  c.fillStyle = page.sepia
  c.fillText("PART I", line + 24, 130)
  c.letterSpacing = "0px"
  c.font = fontOf("display", 22, { weight: 700 })
  c.fillStyle = page.ink
  c.fillText("Out of the Goo", line + 24, 158)

  CHAPTERS.forEach((name, index) => {
    const y = stations[index]
    const done = index < DONE
    const hovered = index === DONE
    // the station: a lit dot once done, a ring otherwise; pinging under the pointer
    c.save()
    if (done) {
      c.shadowColor = button.stroke
      c.shadowBlur = 12
      c.fillStyle = button.stroke
      c.beginPath()
      c.arc(line, y, 6, 0, Math.PI * 2)
      c.fill()
    } else {
      c.fillStyle = DEEP
      c.strokeStyle = hovered ? button.stroke : withAlpha(page.ink, 0.45)
      c.lineWidth = 1.6
      c.beginPath()
      c.arc(line, y, 6, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
    if (hovered) {
      c.strokeStyle = button.stroke
      for (const [radius, alpha] of [
        [12, 0.5],
        [19, 0.25],
      ]) {
        c.globalAlpha = alpha
        c.lineWidth = 1
        c.beginPath()
        c.arc(line, y, radius, 0, Math.PI * 2)
        c.stroke()
      }
    }
    c.restore()
    c.font = fontOf("text", 16, { weight: hovered ? 600 : undefined })
    c.fillStyle = hovered
      ? button.text
      : done
        ? page.ink
        : withAlpha(page.ink, 0.7)
    c.fillText(`${index + 1}`, line + 24, y + 5)
    c.fillText(name, line + 46, y + 5)
    if (done) {
      const end = line + 46 + c.measureText(name).width + 12
      c.strokeStyle = button.stroke
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(end, y)
      c.lineTo(end + 5, y + 5)
      c.lineTo(end + 14, y - 6)
      c.stroke()
    }
  })

  // the next part, deeper, in the dark
  c.globalAlpha = 0.45
  c.font = fontOf("text", 11, { weight: 600 })
  c.letterSpacing = "3px"
  c.fillStyle = page.sepia
  c.fillText("PART II", line + 24, 520)
  c.letterSpacing = "0px"
  c.font = fontOf("text", 16, { italic: true })
  c.fillText("in preparation", line + 24, 544)
  c.globalAlpha = 1
}

/** A picture in the game's units, painted once. */
function picture(draw) {
  const ratio = 2
  const painted = document.createElement("canvas")
  painted.width = WORLD.width * ratio
  painted.height = WORLD.depth * ratio
  const c = painted.getContext("2d")
  c.scale(ratio, ratio)
  draw(c)
  return painted
}

/** Up from 0 after `from`, 1 in the middle, back to 0 by `to`. */
function bump(t, from, to) {
  const s = clamp((t - from) / (to - from))
  return Math.min(1, Math.sin(s * Math.PI) * 2.5)
}

/** Between two colours (#rrggbb), as #rrggbb. */
function mix(from, to, amount) {
  const [a, b] = [from, to].map((hex) =>
    [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)),
  )
  return `#${a
    .map((value, k) =>
      Math.round(value + (b[k] - value) * amount)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`
}

function fract(value) {
  return value - Math.floor(value)
}

function clamp(value) {
  return Math.min(1, Math.max(0, value))
}

function smoothstep(t) {
  return t * t * (3 - 2 * t)
}
