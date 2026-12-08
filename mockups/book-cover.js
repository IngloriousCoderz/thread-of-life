import { drawDesk } from "../src/view/desk.js"
import { FONT_FAMILIES, theme, withAlpha } from "../src/view/theme.js"
import {
  HALF,
  MIDDLE,
  OUTER,
  paintPictures,
  TEXTURE,
  WORLD,
} from "./book-pictures.js"

/*
 * A throwaway mockup: the book theme's start screen as a closed book on the desk,
 * its cover in emerald leather with the title and the buttons stamped in gilt, and
 * the cover swinging open on its spine, with a little perspective, onto either the
 * first chapter (Play) or the contents (Chapters).
 *
 * The 3D is only this: the opening leaf is drawn in thin vertical strips, each
 * scaled by how near it comes to the eye (a pinhole camera), so the edge lifting
 * towards the viewer grows and the far side shrinks; lit by the lamp as it turns.
 * No WebGL, no library. Its back is the left half of the spread it opens onto, so
 * it lands exactly as the open book is drawn.
 *
 * ?shot hides the buttons; ?t=0..1 freezes a moment; ?open=play|contents chooses
 * what it opens onto. P, C open, R closes.
 */

const MARGIN = 64
const EYE = 2400 // how far the eye is from the desk, in units: nearer, more perspective
const STRIPS = 140
const OPENING = 1.8 // seconds
const THICKNESS = 7 // the closed book's pages, showing at its fore-edge and foot

// the cover belongs to the book theme: a visitor who last chose another look (kept
// in local storage) gets the book through the address, which leaves that choice be
if (!theme.desk.book) {
  const address = new URL(location.href)
  address.searchParams.set("theme", "book")
  location.replace(address)
}
const search = new URLSearchParams(location.search)
if (search.has("shot")) document.querySelector("nav").hidden = true
const canvas = document.querySelector("canvas")
const ctx = canvas.getContext("2d")
const state = {
  open: search.get("open") === "contents" ? "contents" : "play",
  t: Number(search.get("t") ?? 0),
  from: null, // when the opening started, while it plays
  hovered: "play",
}

await Promise.all(
  FONT_FAMILIES.flatMap((family) => [
    document.fonts.load(`16px "${family}"`),
    document.fonts.load(`italic 16px "${family}"`),
    document.fonts.load(`700 16px "${family}"`),
  ]),
)

let pictures = paintPictures(state.open)

addEventListener("resize", draw)
addEventListener("keydown", ({ code }) => {
  if (code === "KeyP") open("play")
  if (code === "KeyC") open("contents")
  if (code === "KeyR") close()
})
for (const button of document.querySelectorAll("nav button")) {
  button.addEventListener("click", () =>
    button.dataset.open ? open(button.dataset.open) : close(),
  )
}
// for the screenshots: a moment of the opening, onto one spread or the other
window.showMoment = (t, target = state.open) => {
  if (target !== state.open) {
    state.open = target
    pictures = paintPictures(state.open)
  }
  state.from = null
  state.t = t
  draw()
}
draw()

function open(target) {
  if (target !== state.open) {
    state.open = target
    pictures = paintPictures(state.open)
  }
  state.from = performance.now()
  requestAnimationFrame(play)
}

function close() {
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
  drawDesk(ctx, innerWidth, innerHeight)

  const scale = Math.min(
    (innerWidth - 2 * MARGIN) / WORLD.width,
    (innerHeight - 2 * MARGIN) / WORLD.depth,
  )
  ctx.translate(
    (innerWidth - WORLD.width * scale) / 2,
    (innerHeight - WORLD.depth * scale) / 2,
  )
  ctx.scale(scale, scale)
  drawBookAt(ctx, state.t)
}

/**
 * The book at `t` of its opening: 0 closed in the middle of the desk, 1 open. It
 * slides right as it opens, so the open spread ends up in the middle.
 */
function drawBookAt(c, t) {
  const turn = smoothstep(t)
  const angle = Math.PI * turn // the cover's, from lying shut to lying open
  const slide = -(HALF.width / 2) * (1 - smoothstep(Math.min(1, t * 1.15)))
  c.save()
  c.translate(slide, 0)

  // the closed book's shadow and the edges of its pages at the fore-edge and the
  // foot, fading as it opens flat; only outside the cover, so nothing of them shows
  // through the open spread
  const shut = 1 - turn
  if (shut > 0.01) {
    c.save()
    c.beginPath()
    c.rect(-2000, -2000, 4000, 4000)
    c.rect(MIDDLE, -OUTER, HALF.width, HALF.height)
    c.clip("evenodd")
    c.globalAlpha = shut
    c.save()
    c.shadowColor = "rgba(0, 0, 0, 0.55)"
    c.shadowBlur = 30
    c.shadowOffsetY = 10
    c.fillStyle = theme.desk.book.cover
    c.beginPath()
    c.roundRect(MIDDLE, -OUTER, HALF.width, HALF.height, [0, 10, 10, 0])
    c.fill()
    c.restore()
    for (let layer = THICKNESS; layer > 0; layer -= 1.5) {
      c.fillStyle = layer > 1.5 ? theme.desk.book.edge : theme.desk.book.paper
      c.strokeStyle = withAlpha(theme.desk.book.ink, 0.2)
      c.lineWidth = 0.4
      c.beginPath()
      c.roundRect(
        MIDDLE + layer * 0.4,
        -OUTER + layer,
        HALF.width - 3,
        HALF.height - 3,
        [0, 8, 8, 0],
      )
      c.fill()
      c.stroke()
    }
    c.restore()
  }

  // the right half of the spread, under the cover
  const { spread } = pictures
  c.drawImage(
    spread,
    (OUTER + MIDDLE) * TEXTURE,
    0,
    HALF.width * TEXTURE,
    HALF.height * TEXTURE,
    MIDDLE,
    -OUTER,
    HALF.width,
    HALF.height,
  )

  // where the lifted leaf shades what is under it
  const lift = Math.sin(angle)
  if (lift > 0.01) {
    const reach = HALF.width * Math.abs(Math.cos(angle)) + 40
    const side = angle < Math.PI / 2 ? 1 : -1
    const shade = c.createLinearGradient(MIDDLE, 0, MIDDLE + side * reach, 0)
    shade.addColorStop(0, `rgba(0, 0, 0, ${0.45 * lift})`)
    shade.addColorStop(1, "rgba(0, 0, 0, 0)")
    c.fillStyle = shade
    c.fillRect(side > 0 ? MIDDLE : MIDDLE - reach, -OUTER, reach, HALF.height)
  }

  drawLeaf(c, angle, MIDDLE - slide)
  c.restore()
}

/**
 * The leaf turning on the spine, `angle` 0 lying shut over the right half, π
 * lying open over the left: the cover while it faces up, then its back, the left
 * half of the spread. In strips, each as big as its distance from the eye makes it.
 */
function drawLeaf(c, angle, eyeX) {
  const { cover, spread } = pictures
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  // the eye above the middle of the desk
  const eyeY = WORLD.depth / 2
  const step = HALF.width / STRIPS
  const project = (u) => {
    const height = u * sin // how high this part of the leaf has lifted
    const near = EYE / (EYE - height)
    return { x: eyeX + (MIDDLE + u * cos - eyeX) * near, near }
  }
  // edge on, the leaf catches no light; lying flat, all of it
  // which side the eye sees: the cover's while its face turns towards the eye, which
  // stays above the middle of the desk as the book slides under it
  const facingUp = -sin * (eyeX - MIDDLE) + cos * EYE > 0
  const dark = facingUp ? 0.55 * (1 - cos) : 0.55 * (1 + cos)

  for (let strip = 0; strip < STRIPS; strip++) {
    const u = strip * step
    const a = project(u)
    const b = project(u + step)
    const near = (a.near + b.near) / 2
    const top = eyeY + (-OUTER - eyeY) * near
    const height = HALF.height * near
    const left = Math.min(a.x, b.x)
    const width = Math.abs(b.x - a.x) + 0.6 // overlapped, so no seams show
    if (width < 0.05) continue
    if (facingUp) {
      c.drawImage(
        cover,
        u * TEXTURE,
        0,
        step * TEXTURE,
        cover.height,
        left,
        top,
        width,
        height,
      )
    } else {
      // the spread's left half, read outwards from the spine
      c.drawImage(
        spread,
        (OUTER + MIDDLE - u - step) * TEXTURE,
        0,
        step * TEXTURE,
        spread.height,
        left,
        top,
        width,
        height,
      )
    }
  }

  // the shade in one piece over the whole leaf: strip by strip, its seams would show
  if (dark > 0.005) {
    const hinge = project(0)
    const edge = project(HALF.width)
    const at = (point, y) => eyeY + (y - eyeY) * point.near
    c.fillStyle = `rgba(0, 0, 0, ${dark})`
    c.beginPath()
    c.moveTo(hinge.x, at(hinge, -OUTER))
    c.lineTo(edge.x, at(edge, -OUTER))
    c.lineTo(edge.x, at(edge, WORLD.depth + OUTER))
    c.lineTo(hinge.x, at(hinge, WORLD.depth + OUTER))
    c.closePath()
    c.fill()
  }
}

function smoothstep(t) {
  return t * t * (3 - 2 * t)
}
