import {
  controlTypes,
  createControlEntities,
} from "@inglorious/engine/behaviors/input/controls.js"
import { ticks } from "@inglorious/engine/systems/ticks.js"
import { renderText } from "@inglorious/renderer-2d/text.js"

import { strokesAlong } from "./sim/brush.js"
import { DEFAULT_PARAMETERS } from "./sim/parameters.js"
import { createSoup, stepSoup } from "./sim/soup.js"
import { drawStats, renderSoup } from "./view/soup-view.js"

const {
  width: WIDTH,
  depth: DEPTH,
  ticksPerSecond,
  brushRadius,
} = DEFAULT_PARAMETERS
const SPEEDS = [1, 4, 16]
const MARGIN = 20
const SMOOTHING = 0.1
const FIRST_FINGER = 0

export default {
  updateStrategy: "copy-on-dispatch",
  systems: [ticks({ fps: ticksPerSecond })],

  types: {
    ...controlTypes(),

    // The world's clock is the `ticks` system: it turns the soup 30 times a second,
    // carrying leftover time from frame to frame, as many times a frame as the time
    // scale asks for.
    Game: {
      togglePause(entity, _, api) {
        api.notify(entity.paused ? "resume" : "pause")
      },

      speedUp(entity) {
        entity.timeScale =
          SPEEDS[
            Math.min(SPEEDS.indexOf(entity.timeScale) + 1, SPEEDS.length - 1)
          ]
      },

      slowDown(entity) {
        entity.timeScale =
          SPEEDS[Math.max(SPEEDS.indexOf(entity.timeScale) - 1, 0)]
      },
    },

    Soup: {
      create(entity) {
        entity.soup = createSoup({ seed: entity.seed })
      },

      // The strokes drawn since the last tick go to this one.
      tick(entity) {
        const started = performance.now()
        stepSoup(entity.soup, { strokes: entity.strokes })
        entity.strokes = []
        const ms = performance.now() - started
        entity.msPerTick += (ms - entity.msPerTick) * SMOOTHING
        entity.ticksSinceUpdate += 1
      },

      update(entity) {
        entity.ticksPerFrame +=
          (entity.ticksSinceUpdate - entity.ticksPerFrame) * SMOOTHING
        entity.ticksSinceUpdate = 0
      },

      mouseDown(entity, position) {
        startDrag(entity, position)
      },

      mouseMove(entity, position, api) {
        drag(entity, position, api)
      },

      mouseUp(entity) {
        entity.dragging = false
      },

      touchStart(entity, { index, position }) {
        if (index === FIRST_FINGER) startDrag(entity, position)
      },

      touchMove(entity, { index, position }, api) {
        if (index === FIRST_FINGER) drag(entity, position, api)
      },

      touchEnd(entity, { index }) {
        if (index !== FIRST_FINGER) return
        entity.dragging = false
        entity.pointer = null
      },

      render: renderSoup,
    },

    Hud: {
      render: renderText,

      update(entity, dt, api) {
        const { paused, timeScale } = api.getEntity("game")
        const { soup, msPerTick, ticksPerFrame } = api.getEntity("soup")
        if (!soup) return

        if (dt) entity.fps += (1 / dt - entity.fps) * SMOOTHING

        const pace = paused ? "Paused" : `${timeScale}x`
        const { count, tally } = soup.agents
        entity.value =
          `Tick ${soup.tick}   ${pace}   ` +
          `replicators ${count}   births ${tally.births}   deaths ${tally.deaths}\n` +
          `sim ${msPerTick.toFixed(2)} ms/tick x${ticksPerFrame.toFixed(1)}   ` +
          `draw ${drawStats.ms.toFixed(1)} ms   ${Math.round(entity.fps)} fps\n` +
          `drag to stir   ← → speed (1x 4x 16x)   space pause`
      },
    },
  },

  entities: {
    ...createControlEntities({
      Space: "togglePause",
      ArrowRight: "speedUp",
      ArrowLeft: "slowDown",
    }),

    game: {
      type: "Game",
      devMode: false,
      size: v(WIDTH, DEPTH),
      backgroundColor: "#08162a",
      timeScale: 1,
    },

    soup: {
      type: "Soup",
      position: v(0, 0, 0),
      seed: 1,
      strokes: [],
      pointer: null,
      dragging: false,
      msPerTick: 0,
      ticksPerFrame: 0,
      ticksSinceUpdate: 0,
    },

    hud: {
      type: "Hud",
      position: v(MARGIN, 0, DEPTH - MARGIN),
      layer: 1,
      font: "monospace",
      size: 14,
      lineHeight: 20,
      color: "rgba(255, 255, 255, 0.8)",
      fps: 60,
    },
  },
}

function startDrag(entity, position) {
  entity.pointer = position
  entity.dragging = true
}

/**
 * Moving the pointer moves the brush; dragging also draws strokes, unless the soup is
 * paused, so nothing piles up to be released all at once on resume.
 */
function drag(entity, position, api) {
  const from = entity.pointer
  entity.pointer = position
  if (!entity.dragging || !from || api.getEntity("game").paused) return

  entity.strokes.push(...strokesAlong(from, position, brushRadius / 2))
}
