import "./pwa.js"

import { Engine } from "@inglorious/engine/core/engine.js"
import { createRenderer } from "@inglorious/renderer-2d/index.js"

import game from "./game.ijs"
import { ready } from "./i18n.js"

await ready

const canvas = document.getElementById("canvas")
const engine = new Engine(createRenderer(canvas), game)
await engine.init()
engine.start()

// For scripts/screenshots.js, which needs to know where things are.
if (import.meta.env.DEV) window.engine = engine
