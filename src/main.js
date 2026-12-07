import "./pwa.js"
// the themes' fonts, self-hosted (art brief, Fonts): the book's, then the vent's;
// a browser downloads only those a page draws with
import "@fontsource-variable/playfair-display/wght.css"
import "@fontsource-variable/source-serif-4/opsz.css"
import "@fontsource-variable/source-serif-4/opsz-italic.css"
import "@fontsource-variable/outfit/wght.css"
import "@fontsource/ibm-plex-sans/400.css"
import "@fontsource/ibm-plex-sans/400-italic.css"
import "@fontsource/ibm-plex-sans/600.css"
import "@fontsource/ibm-plex-sans/700.css"

import { Engine } from "@inglorious/engine/core/engine.js"
import { createRenderer } from "@inglorious/renderer-2d/index.js"
import { onDroppedJSON } from "@inglorious/utils/files.js"

import game from "./game.ijs"
import { ready } from "./i18n.js"
import { layOutDesk } from "./view/desk.js"
import { loadFonts, onThemeChange } from "./view/theme.js"

await Promise.all([ready, loadFonts()])

const canvas = document.getElementById("canvas")
// the desk and the book round the plate, laid out again when the window or the
// theme changes; the canvas keeps the pixels it was given at the start, stretched
// in shape
const [plateWidth, plateHeight] = layOutDesk(canvas, game.entities.game.size)
canvas.width = Math.round(plateWidth)
canvas.height = Math.round(plateHeight)
const layOut = () => layOutDesk(canvas, game.entities.game.size)
addEventListener("resize", layOut)
onThemeChange(layOut)

const engine = new Engine(createRenderer(canvas), game)
await engine.init()
engine.start()

// A recording (R saves one) dropped on the page plays back.
onDroppedJSON((session) => engine.notify("replayLoad", session), {
  onError: (file) => console.warn(`${file.name} is not a recording`),
})

// For screenshots.config.js, whose scenarios need to know where things are.
if (import.meta.env.DEV) window.engine = engine
