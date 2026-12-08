import { t } from "../i18n.js"
import { createBookScene } from "./book-gl.js"
import {
  COVER_BUTTONS,
  coverScale,
  coverToPlate,
  OPENING,
} from "./book-model.js"
import { paintCover } from "./cover.js"
import { drawDesk } from "./desk.js"
import { DIVE, DIVE_BUTTONS, drawDive } from "./dive.js"
import { onThemeChange, theme } from "./theme.js"

/*
 * The start screen of each look, and the way into the game from it, on a canvas of
 * its own behind the game's, as big as the window (the game's canvas covers only the
 * plate). The book theme's is a closed book on the desk, the title and the buttons
 * on its cover, opening onto the game (`book-gl.js`); the vent theme's the sea at
 * night, diving down to the vent (`dive.js`). The game's story says where things
 * are (`state`, and its `turning` while the book opens or closes, the dive goes down
 * or up): the stage only draws it.
 *
 * The cover's buttons are the story's own, pressable and invisible, where the stage
 * draws them (`coverButtonPlaces`); the stage draws them lit under the pointer.
 * While the book opens, the pages show what the game's canvas shows, which stays
 * hidden until the book lies open under it.
 */

const STAGE_LAYER = 9 // drawn after everything else, so the pages show the whole plate
// the cover's buttons, from the top, by the ids the story gives them
const COVER_IDS = ["play", "choose", "language"]
const COVER_LABELS = ["title.play", "menu.chapters", "menu.language"]

/** How long the opening (or the closing) takes in the theme on screen, in seconds. */
export function turningLength() {
  return theme.desk.book ? OPENING : DIVE
}

/**
 * Where the cover's buttons are on the plate, in the theme on screen, in the plate's
 * coordinates (y down): `{ x, y, width, height }` for each, its middle and size.
 */
export function coverButtonPlaces() {
  if (theme.desk.book) {
    const [scaleX, scaleY] = coverScale()
    const [width, height] = COVER_BUTTONS.size
    return COVER_IDS.map((_, index) => {
      const [x, y] = coverToPlate([
        COVER_BUTTONS.x,
        COVER_BUTTONS.y + index * COVER_BUTTONS.gap,
      ])
      return { x, y, width: width * scaleX, height: height * scaleY }
    })
  }
  const [width, height] = DIVE_BUTTONS.size
  return COVER_IDS.map((_, index) => ({
    x: DIVE_BUTTONS.x,
    y: DIVE_BUTTONS.y + index * DIVE_BUTTONS.gap,
    width,
    height,
  }))
}

/** How far into its opening the game is: 0 on the cover, 1 in the game. */
export function openness(game) {
  if (game.state === "title") return 0
  if (game.state !== "turning") return 1
  const { time, closing } = game.turning
  const done = Math.min(1, time / turningLength())
  return closing ? 1 - done : done
}

/** How much of the game's canvas shows over the stage, at `open` of the opening. */
function plateShown(open) {
  const from = theme.desk.book ? 0.9 : 0.86
  const shown = Math.max(0, (open - from) / (1 - from))
  return shown * shown * (3 - 2 * shown)
}

/** The stage's entity, drawn after everything else on the plate. */
export const STAGE_ENTITY = {
  type: "Stage",
  position: [0, 0, 0],
  layer: STAGE_LAYER,
}

/** The stage: it draws nothing on the plate, only behind it. */
export const Stage = {
  render(entity, ctx, api) {
    stage ??= createStage()
    stage.draw(ctx.canvas, api)
  },
}

let stage = null

function createStage() {
  // in a closed shadow root, so the page keeps one canvas for whoever looks for it
  // (the screenshots find the game's that way)
  const host = document.createElement("div")
  host.style.cssText =
    "position: fixed; inset: 0; z-index: -1; pointer-events: none"
  const root = host.attachShadow({ mode: "closed" })
  document.body.append(host)

  let scene = null
  let last = null
  const build = () => {
    root.replaceChildren()
    const canvas = document.createElement("canvas")
    canvas.style.cssText = "display: block; width: 100vw; height: 100vh"
    root.append(canvas)
    scene = theme.desk.book ? bookStage(canvas) : diveStage(canvas)
    last = null
  }
  build()
  onThemeChange(build)
  // the cover is painted once: again whenever fonts arrive, say a new look's
  let fonts = 0
  document.fonts?.addEventListener("loadingdone", () => fonts++)

  return {
    draw(plate, api) {
      const game = api.getEntity("game")
      const open = openness(game)
      const box = plate.getBoundingClientRect()
      const layout = {
        width: innerWidth,
        height: innerHeight,
        left: box.left,
        top: box.top,
        scale: box.width / game.size[0],
      }
      const cover = {
        fonts,
        title: t("title.name"),
        buttons: COVER_IDS.map((id, index) => ({
          label: t(COVER_LABELS[index]),
          hovered: Boolean(api.getEntity(id)?.hovered),
        })),
      }
      plate.style.opacity = game.state === "title" ? 1 : plateShown(open)
      const now = JSON.stringify([open, layout, cover, game.state])
      const turning = game.state === "turning"
      if (now === last && !turning) return
      last = now
      scene.draw({ open, layout, cover, plate: turning ? plate : null })
    },
  }
}

/**
 * The book on the desk, in WebGL; where that is missing, the cover laid flat on the
 * desk, and the game's own book once it is open.
 */
function bookStage(canvas) {
  const scene = createBookScene(canvas)
  if (!scene) return flatBookStage(canvas)
  let painted = null
  scene.print(null)
  return {
    draw({ open, layout, cover, plate }) {
      canvas.style.display = "block"
      const key = JSON.stringify(cover)
      if (key !== painted) {
        scene.cover((ctx) => paintCover(ctx, cover))
        painted = key
      }
      if (plate) scene.print(plate)
      scene.draw(open, layout)
    },
  }
}

/** The cover laid flat on the desk where WebGL is missing; no opening. */
function flatBookStage(canvas) {
  const ctx = canvas.getContext("2d")
  return {
    draw({ open, layout, cover }) {
      canvas.style.display = open > 0 ? "none" : "block"
      if (open > 0) return
      const { width, height } = layout
      fit(canvas, width, height)
      const ratio = canvas.width / width
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      drawDesk(ctx, width, height)
      ctx.translate(layout.left, layout.top)
      ctx.scale(layout.scale, layout.scale)
      const [left, top] = coverToPlate([0, 0])
      const [scaleX, scaleY] = coverScale()
      ctx.translate(left, top)
      ctx.scale(scaleX, scaleY)
      paintCover(ctx, cover)
    },
  }
}

/** The vent's dive, in 2D; nothing once the game is on. */
function diveStage(canvas) {
  const ctx = canvas.getContext("2d")
  return {
    draw({ open, layout, cover }) {
      canvas.style.display = open >= 1 ? "none" : "block"
      if (open >= 1) return
      const { width, height } = layout
      fit(canvas, width, height)
      const ratio = canvas.width / width
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      drawDive(ctx, width, height, layout, open, {
        ...cover,
        metres: (depth) => t("dive.depth", { depth: depth.toLocaleString() }),
      })
    },
  }
}

function fit(canvas, width, height) {
  const ratio = Math.min(devicePixelRatio || 1, 2)
  const pixels = [Math.round(width * ratio), Math.round(height * ratio)]
  if (canvas.width !== pixels[0] || canvas.height !== pixels[1]) {
    ;[canvas.width, canvas.height] = pixels
  }
}
