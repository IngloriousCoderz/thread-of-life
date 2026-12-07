import { createRng } from "@inglorious/utils/math/rng.js"

import { fontOf, theme, withAlpha } from "./theme.js"

/**
 * What the player reads, drawn as pages of the book (art brief, The book): a page
 * with its shadow, darker towards its edges and framed by a double rule (or, in a
 * theme without the book, a pane of dark glass); a sample seen through a little
 * round eyepiece on it; a button; the book's emblem. Canvas coordinates, y down.
 */

/** How far in from a page's edge its text starts, clear of the rules. */
export const PAGE_PADDING = 22
const RULES = [
  { inset: 8, width: 1.5 },
  { inset: 12, width: 0.6 },
]
const PANE_RADIUS = 10 // a pane of glass's corners; a page's are nearly square
const PAGE_RADIUS = 2
const SHADOW = { blur: 24, offset: 6 }
const SHADE = { from: 0.3, to: 0.75 } // where the paper starts and ends darkening
const INSET_RING = 2
const BUTTON_TINT = { hovered: 0.18, pressed: 0.32 }
const BUSH_SEED = 1837
const BUSH_REACH = 0.34 // the trunk's share of the width: its branches span the rest

/**
 * A page of the book, or a pane of dark glass, laid on the plate with its shadow,
 * shading and rules; `laid` false for the book's own page, plain paper.
 */
export function drawPage(ctx, x, y, width, height, { laid = true } = {}) {
  const { page } = theme
  const radius = page.doubleRule ? PAGE_RADIUS : PANE_RADIUS
  ctx.save()
  if (laid) {
    ctx.shadowColor = page.shadow
    ctx.shadowBlur = SHADOW.blur
    ctx.shadowOffsetY = SHADOW.offset
  }
  ctx.fillStyle = page.fill
  ctx.beginPath()
  ctx.roundRect(x, y, width, height, radius)
  ctx.fill()
  ctx.restore()
  // the book's own page is plain paper, like the rest of the book's
  if (!laid) return

  ctx.save()
  // the paper darker towards its edges
  const shade = ctx.createRadialGradient(
    x + width / 2,
    y + height / 2,
    Math.min(width, height) * SHADE.from,
    x + width / 2,
    y + height / 2,
    Math.max(width, height) * SHADE.to,
  )
  shade.addColorStop(0, withAlpha(page.shade, 0))
  shade.addColorStop(1, page.shade)
  ctx.fillStyle = shade
  ctx.fill()

  ctx.strokeStyle = page.rule
  if (page.doubleRule) {
    for (const { inset, width: lineWidth } of RULES) {
      ctx.lineWidth = lineWidth
      ctx.strokeRect(
        x + inset,
        y + inset,
        width - 2 * inset,
        height - 2 * inset,
      )
    }
  } else {
    ctx.lineWidth = 1
    ctx.stroke()
  }
  ctx.restore()
}

/**
 * A sample of the drop seen through a little round eyepiece on the page: dark water
 * inside a ring, `draw(ctx)` clipped to it.
 */
export function drawInset(ctx, x, y, radius, draw) {
  const { drop, page } = theme
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fillStyle = drop.water
  ctx.fill()
  ctx.save()
  ctx.clip()
  draw(ctx)
  ctx.restore()
  // the sample drew paths of its own: the ring's again
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.strokeStyle = page.ring
  ctx.lineWidth = INSET_RING
  ctx.stroke()
  ctx.restore()
}

/**
 * A strip of the drop on the page, as `drawInset` but square: dark water framed by
 * the ring, `draw(ctx)` clipped to it.
 */
export function drawInsetRect(ctx, x, y, width, height, draw) {
  const { drop, page } = theme
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, width, height)
  ctx.fillStyle = drop.water
  ctx.fill()
  ctx.save()
  ctx.clip()
  draw(ctx)
  ctx.restore()
  ctx.strokeStyle = page.ring
  ctx.lineWidth = 1
  ctx.strokeRect(x, y, width, height)
  ctx.restore()
}

/**
 * A button of the book, centred on the origin: a pill in the button's colours,
 * lighter while the pointer is over it and more while pressed.
 */
export function drawButton(
  ctx,
  { width, height, label, size, state, hovered },
) {
  const { button } = theme
  const left = -width / 2
  const top = -height / 2
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(left, top, width, height, height / 2)
  ctx.fillStyle = button.fill
  ctx.fill()
  const tint =
    state === "pressed"
      ? BUTTON_TINT.pressed
      : hovered
        ? BUTTON_TINT.hovered
        : 0
  if (tint) {
    ctx.fillStyle = withAlpha(button.stroke, tint)
    ctx.fill()
  }
  ctx.strokeStyle = button.stroke
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.fillStyle = button.text
  ctx.font = fontOf("text", size, { weight: 600 })
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.fillText(label, 0, 1)
  ctx.restore()
}

/**
 * The book's emblem, after Darwin's "I think" sketch (Notebook B, 1837): a bush
 * branching from one root, about `width` wide and centred on `x`, its root at
 * `x - width / 2`; tips with a bar live on, tips without one are gone. Never a ladder (art brief). The same bush
 * every time: its branching comes from a fixed seed.
 */
export function drawBush(ctx, color, x, y, width) {
  const { random } = createRng(BUSH_SEED)
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineCap = "round"
  const branch = (fromX, fromY, angle, length, depth) => {
    const toX = fromX + Math.cos(angle) * length
    const toY = fromY + Math.sin(angle) * length
    ctx.lineWidth = 0.6 + depth * 0.35
    ctx.beginPath()
    ctx.moveTo(fromX, fromY)
    ctx.quadraticCurveTo(
      (fromX + toX) / 2,
      (fromY + toY) / 2 + (random() - 0.5) * 6,
      toX,
      toY,
    )
    ctx.stroke()
    if (depth === 0 || (depth < 3 && random() < 0.25)) {
      if (random() < 0.6) {
        // living on: a short bar across the tip
        const across = angle + Math.PI / 2
        ctx.beginPath()
        ctx.moveTo(toX - Math.cos(across) * 3, toY - Math.sin(across) * 3)
        ctx.lineTo(toX + Math.cos(across) * 3, toY + Math.sin(across) * 3)
        ctx.stroke()
      }
      return
    }
    const forks = random() < 0.3 ? 3 : 2
    for (let fork = 0; fork < forks; fork++) {
      // narrower forks further out, so the bush stays a flat band
      const spread = (fork / (forks - 1) - 0.5) * (0.35 + depth * 0.15)
      const turned = angle * 0.5 + spread + (random() - 0.5) * 0.2
      branch(toX, toY, turned, length * 0.75, depth - 1)
    }
  }
  branch(x - width / 2, y, 0, width * BUSH_REACH, 4)
  ctx.restore()
}
