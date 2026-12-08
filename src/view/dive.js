import { createRng } from "@inglorious/utils/math/rng.js"

import { drawBush, drawButton } from "./page.js"
import { fontOf, theme, withAlpha } from "./theme.js"

/*
 * The vent theme's start screen, as the book theme's is a closed book (`stage.js`):
 * no desk and no book here. The cover is the sea at night seen from above, moonlight
 * rippling on it, the title glowing over it with Play, Chapters and Language; the
 * opening is a dive, the surface falling away, marine snow streaming up past the
 * eye, a gauge counting the metres, the water darkening down to the vent's glow,
 * where the game fades in. Drawn on a 2D canvas of its own, behind the game's, in
 * the window's pixels; the cover in the plate's units, on the plate.
 */

/** The dive, in seconds. */
export const DIVE = 2.6
/** The cover's buttons, middle and size, in the plate's units. */
export const DIVE_BUTTONS = { x: 400, y: 378, gap: 52, size: [220, 38] }
const SNOW = 380 // motes of marine snow
const PASSES = 1.4 // how many times the snow streams past on the way down
const FOCAL = 0.105 // how far the motes spread, in screen heights
const NEAR = 0.04 // the nearest a mote comes before it passes
const STREAK = 0.01 // how long a mote's streak is, for the speed
const DEPTH = 2500 // metres, at the vent
const SURFACE = "#0c3a52" // the sea under the moon, at the surface
const MOON = "#cfe9f2"
const RIPPLES = 70
const TITLE = { y: 190, size: 64, glow: "#3dc8ff" }
const BUSH = { y: 262, width: 180 }
const GAUGE = { x: 760, top: 120, bottom: 480, ticks: 10 }
const SNOW_SEED = 2500
const RIPPLE_SEED = 11

// the snow: where each mote is across the view and how far below the eye
const snow = (() => {
  const { random } = createRng(SNOW_SEED)
  return Array.from({ length: SNOW }, () => ({
    x: (random() * 2 - 1) * 1.6,
    y: (random() * 2 - 1) * 1.2,
    z: random(),
    tint: random(),
  }))
})()

/**
 * The dive at `t`, 0 at the surface with the cover, 1 at the vent, on a screen
 * `width` by `height` with the plate at `plate` (`{ left, top, scale }`). The cover
 * has the game's `title` and its `buttons` (`{ label, hovered }`); `metres(depth)`
 * labels the gauge.
 */
export function drawDive(
  ctx,
  width,
  height,
  plate,
  t,
  { title, buttons, metres },
) {
  // how deep, 0 at the surface to 1 at the vent; the dive eases in and out
  const depth = smoothstep(t)
  const speed = 6 * t * (1 - t) // depth's rate, for the snow's streaks
  drawWater(ctx, width, height, depth)
  drawSurface(ctx, width, height, depth)
  drawSnow(ctx, width, height, depth, speed)
  drawGlow(ctx, width, height, smoothstep(clamp((t - 0.45) / 0.45)))

  ctx.save()
  ctx.translate(plate.left, plate.top)
  ctx.scale(plate.scale, plate.scale)
  drawCover(ctx, depth, title, buttons)
  drawGauge(ctx, depth, bump(t, 0.08, 0.9), metres)
  ctx.restore()
}

/** The water, from the moonlit surface down to the dark at the vent. */
function drawWater(ctx, width, height, depth) {
  const shade = mix(SURFACE, theme.desk.fill, Math.min(1, depth * 1.4))
  const water = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    0,
    width * 0.5,
    height * 0.5,
    Math.hypot(width, height) * 0.6,
  )
  water.addColorStop(0, shade)
  water.addColorStop(1, mix(shade, "#000000", 0.6))
  ctx.fillStyle = water
  ctx.fillRect(0, 0, width, height)
}

/**
 * The surface from above at night: the moon's reflection, broken up by the ripples,
 * fading as the eye sinks under it.
 */
function drawSurface(ctx, width, height, depth) {
  const shown = 1 - smoothstep(clamp(depth / 0.2))
  if (shown <= 0) return
  ctx.save()
  ctx.globalAlpha = shown
  // the moon's reflection, high on the right
  const moon = ctx.createRadialGradient(
    width * 0.72,
    height * 0.22,
    0,
    width * 0.72,
    height * 0.22,
    height * 0.5,
  )
  moon.addColorStop(0, withAlpha(MOON, 0.16))
  moon.addColorStop(1, withAlpha(MOON, 0))
  ctx.fillStyle = moon
  ctx.fillRect(0, 0, width, height)
  // the ripples: thin broken lines of light, brightest under the moon
  const { random } = createRng(RIPPLE_SEED)
  ctx.lineCap = "round"
  const step = 14
  for (let line = 0; line < RIPPLES; line++) {
    const y = (line / RIPPLES) * height * 1.1 - height * 0.05
    const phase = random() * Math.PI * 2
    for (let x = -20; x < width + 20; x += step * 2) {
      const near = Math.hypot(
        (x - width * 0.72) / width,
        (y - height * 0.22) / height,
      )
      const glint = Math.max(
        0,
        Math.sin(x * 0.013 + phase) + random() * 0.6 - 0.4,
      )
      const alpha = glint * (0.05 + 0.3 * Math.max(0, 1 - near * 1.8))
      if (alpha < 0.01) continue
      ctx.strokeStyle = withAlpha(MOON, alpha)
      ctx.lineWidth = 1 + glint
      ctx.beginPath()
      ctx.moveTo(x, y + Math.sin(x * 0.02 + phase) * 3)
      ctx.quadraticCurveTo(
        x + step / 2,
        y + Math.sin(x * 0.02 + phase + 1) * 3 - 2,
        x + step,
        y + Math.sin(x * 0.02 + phase + 2) * 3,
      )
      ctx.stroke()
    }
  }
  ctx.restore()
}

/**
 * Marine snow: motes hanging in the water below the eye, as big and bright as they
 * are near; while diving they stream outwards past it, streaked by the speed.
 */
function drawSnow(ctx, width, height, depth, speed) {
  const travel = depth * PASSES
  const focal = height * FOCAL
  ctx.save()
  ctx.lineCap = "round"
  for (const mote of snow) {
    const at = (back) => {
      const z = NEAR + (1 - NEAR) * fract(mote.z - travel + back)
      return {
        x: width / 2 + (mote.x / z) * focal,
        y: height / 2 + (mote.y / z) * focal,
        z,
      }
    }
    const now = at(0)
    const before = at(Math.min(0.02, speed * STREAK))
    if (before.z < now.z) continue // just passed and come round again
    const near = 1 - now.z
    // pale, with a few glints of the bricks' colours
    const color =
      mote.tint < 0.9 ? MOON : theme.drop.bricks[Math.floor(mote.tint * 16) % 4]
    const alpha = (0.1 + near * 0.4) * (0.5 + 0.5 * Math.min(1, depth * 3))
    ctx.strokeStyle = withAlpha(color, alpha)
    ctx.lineWidth = 0.6 + near * 1.8
    ctx.beginPath()
    ctx.moveTo(before.x, before.y)
    ctx.lineTo(now.x + 0.01, now.y)
    ctx.stroke()
  }
  ctx.restore()
}

/** The vent's glow, rising out of the dark as the dive nears it. */
function drawGlow(ctx, width, height, shown) {
  if (shown <= 0) return
  const { heat, heatCore } = theme.drop
  const radius = Math.min(width, height) * (0.15 + 0.45 * shown)
  const glow = ctx.createRadialGradient(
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
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)
}

/** The title, the bush and the buttons, on the surface: left behind by the dive. */
function drawCover(ctx, depth, title, buttons) {
  const shown = 1 - smoothstep(clamp(depth / 0.2))
  if (shown <= 0) return
  const away = 1 / (1 + depth * 4)
  const { page } = theme
  ctx.save()
  ctx.globalAlpha = shown
  ctx.translate(DIVE_BUTTONS.x, 300)
  ctx.scale(away, away)
  ctx.translate(-DIVE_BUTTONS.x, -300)
  ctx.textAlign = "center"
  ctx.textBaseline = "alphabetic"
  ctx.font = fontOf("display", TITLE.size, { weight: 700 })
  ctx.fillStyle = page.ink
  ctx.shadowColor = withAlpha(TITLE.glow, 0.55)
  ctx.shadowBlur = 24
  ctx.fillText(title, DIVE_BUTTONS.x, TITLE.y, 760)
  ctx.shadowBlur = 0
  drawBush(ctx, page.sepia, DIVE_BUTTONS.x, BUSH.y, BUSH.width)
  const [width, height] = DIVE_BUTTONS.size
  buttons.forEach(({ label, hovered }, index) => {
    ctx.save()
    ctx.translate(DIVE_BUTTONS.x, DIVE_BUTTONS.y + index * DIVE_BUTTONS.gap)
    drawButton(ctx, { width, height, label, size: 16, hovered })
    ctx.restore()
  })
  ctx.restore()
}

/** How deep the dive has gone, on the right: a scale, and the metres. */
function drawGauge(ctx, depth, shown, metres) {
  if (shown <= 0) return
  const { page, button } = theme
  const { x, top, bottom, ticks } = GAUGE
  ctx.save()
  ctx.globalAlpha = shown * 0.85
  ctx.strokeStyle = withAlpha(page.ink, 0.35)
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x, top)
  ctx.lineTo(x, bottom)
  for (let tick = 0; tick <= ticks; tick++) {
    const y = top + ((bottom - top) * tick) / ticks
    ctx.moveTo(x - (tick % 5 ? 4 : 8), y)
    ctx.lineTo(x, y)
  }
  ctx.stroke()
  const y = top + (bottom - top) * depth
  ctx.fillStyle = button.stroke
  ctx.beginPath()
  ctx.moveTo(x + 2, y)
  ctx.lineTo(x + 10, y - 5)
  ctx.lineTo(x + 10, y + 5)
  ctx.closePath()
  ctx.fill()
  ctx.font = fontOf("text", 13, { weight: 600 })
  ctx.textAlign = "right"
  ctx.textBaseline = "middle"
  ctx.fillStyle = page.ink
  ctx.fillText(metres(Math.round((depth * DEPTH) / 10) * 10), x - 14, y)
  ctx.restore()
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
