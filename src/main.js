import "./pwa.js"

import { Engine } from "@inglorious/engine/core/engine.js"
import { createRenderer } from "@inglorious/renderer-2d/index.js"
import { onDroppedJSON } from "@inglorious/utils/files.js"

import game from "./game.ijs"
import { ready } from "./i18n.js"

await ready

const canvas = document.getElementById("canvas")
fitCanvas(canvas, game.entities.game.size)
const engine = new Engine(createRenderer(canvas), game)
await engine.init()
engine.start()

// A recording (R saves one) dropped on the page plays back.
onDroppedJSON((session) => engine.notify("replayLoad", session), {
  onError: (file) => console.warn(`${file.name} is not a recording`),
})

// For screenshots.config.js, whose scenarios need to know where things are.
if (import.meta.env.DEV) window.engine = engine

/**
 * Gives the canvas as many pixels as the box it fills on screen, the largest one of
 * the game's shape that fits the window (see style.css), so the game is drawn at
 * that size rather than at its own and stretched. The renderer multiplies them by
 * the screen's pixel ratio. Measured once, when the game starts: resizing the window
 * after that stretches the picture, still in shape.
 */
function fitCanvas(element, [width, height]) {
  const fit = Math.min(innerWidth / width, innerHeight / height)
  element.width = Math.round(width * fit)
  element.height = Math.round(height * fit)
}
