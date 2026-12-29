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
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineCap = "round"
  for (const branch of bushBranches(width)) drawBranch(ctx, branch, x, y)
  ctx.restore()
}

/**
 * The bush's branches, the root's first and each after the one it grows from, round
 * the bush's middle: where each goes `from` and `to`, how it bends (`through`), its
 * `depth` (4 for the trunk, 0 for the last twigs), its `parent`'s index (-1 for the
 * trunk), whether it is a `tip`, and one that lives on (`alive`), and its `angle`.
 */
export function bushBranches(width) {
  const { random } = createRng(BUSH_SEED)
  const branches = []
  const grow = (from, angle, length, depth, parent) => {
    const to = [
      from[0] + Math.cos(angle) * length,
      from[1] + Math.sin(angle) * length,
    ]
    const through = [
      (from[0] + to[0]) / 2,
      (from[1] + to[1]) / 2 + (random() - 0.5) * 6,
    ]
    const tip = depth === 0 || (depth < 3 && random() < 0.25)
    const alive = tip && random() < 0.6
    const index = branches.length
    branches.push({ from, through, to, depth, parent, tip, alive, angle })
    if (tip) return
    const forks = random() < 0.3 ? 3 : 2
    for (let fork = 0; fork < forks; fork++) {
      // narrower forks further out, so the bush stays a flat band
      const spread = (fork / (forks - 1) - 0.5) * (0.35 + depth * 0.15)
      const turned = angle * 0.5 + spread + (random() - 0.5) * 0.2
      grow(to, turned, length * 0.75, depth - 1, index)
    }
  }
  grow([-width / 2, 0], 0, width * BUSH_REACH, 4, -1)
  return branches
}

/** One branch, in the context's stroke, the bush's middle at `x, y`; `grown` from 0 to 1 of the way along it. */
export function drawBranch(ctx, branch, x, y, grown = 1) {
  const { from, through, to, depth, alive, angle } = branch
  // the first part of the curve is a curve too, bending where they cross
  const part = (a, b) => a + (b - a) * grown
  const bend = [part(from[0], through[0]), part(from[1], through[1])]
  const end = [0, 1].map((axis) =>
    part(bend[axis], part(through[axis], to[axis])),
  )
  ctx.lineWidth = 0.6 + depth * 0.35
  ctx.beginPath()
  ctx.moveTo(x + from[0], y + from[1])
  ctx.quadraticCurveTo(x + bend[0], y + bend[1], x + end[0], y + end[1])
  ctx.stroke()
  if (!alive || grown < 1) return
  // living on: a short bar across the tip
  const across = angle + Math.PI / 2
  const [dx, dy] = [Math.cos(across) * 3, Math.sin(across) * 3]
  ctx.beginPath()
  ctx.moveTo(x + to[0] - dx, y + to[1] - dy)
  ctx.lineTo(x + to[0] + dx, y + to[1] + dy)
  ctx.stroke()
}
