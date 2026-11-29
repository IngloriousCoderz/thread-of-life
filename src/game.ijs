import {
  controlTypes,
  createControlEntities,
} from "@inglorious/engine/behaviors/input/controls.js"
import { renderText } from "@inglorious/renderer-2d/text.js"

import { DEFAULT_PARAMETERS } from "./sim/parameters.js"
import { createSoup, stepSoup } from "./sim/soup.js"

const { width: WIDTH, depth: DEPTH, ticksPerSecond } = DEFAULT_PARAMETERS
const SPEEDS = [1, 4, 16]
const AGENT_SIZE = 3
const MARGIN = 20
const TICK_SECONDS = 1 / ticksPerSecond
const MAX_TICKS_PER_FRAME = 64

export default {
  updateStrategy: "copy-on-dispatch",

  types: {
    ...controlTypes(),

    Game: {
      togglePause(entity, _, api) {
        api.notify(entity.paused ? "resume" : "pause")
      },
    },

    Soup: {
      create(entity) {
        entity.soup = createSoup({ seed: entity.seed })
      },

      // A clock of its own rather than the `ticks` system: the leftover time carries
      // over to the next frame, so the soup turns at exactly its rate whatever the
      // screen's, and the speed is just how fast that clock runs.
      update(entity, dt) {
        entity.clock += dt * entity.speed

        let ticks = 0
        while (entity.clock >= TICK_SECONDS && ticks < MAX_TICKS_PER_FRAME) {
          stepSoup(entity.soup)
          entity.clock -= TICK_SECONDS
          ticks += 1
        }
        if (ticks === MAX_TICKS_PER_FRAME) entity.clock = 0
      },

      speedUp(entity) {
        entity.speed =
          SPEEDS[Math.min(SPEEDS.indexOf(entity.speed) + 1, SPEEDS.length - 1)]
      },

      slowDown(entity) {
        entity.speed = SPEEDS[Math.max(SPEEDS.indexOf(entity.speed) - 1, 0)]
      },

      // Straight from the typed arrays: this runs for every agent on every frame.
      // Canvas y grows downwards, so a depth z is drawn at -z.
      render(entity, ctx) {
        const { agents } = entity.soup

        ctx.fillStyle = "#7ee7c0"
        for (let index = 0; index < agents.count; index++) {
          ctx.fillRect(
            agents.x[index] - AGENT_SIZE / 2,
            -agents.z[index] - AGENT_SIZE / 2,
            AGENT_SIZE,
            AGENT_SIZE,
          )
        }
      },
    },

    Hud: {
      render: renderText,

      update(entity, dt, api) {
        const { paused } = api.getEntity("game")
        const { speed, soup } = api.getEntity("soup")
        if (!soup) return

        entity.value = `Tick ${soup.tick}   ${paused ? "Paused" : `${speed}x`}`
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
      backgroundColor: "#1d1f33",
    },

    soup: {
      type: "Soup",
      position: v(0, 0, 0),
      seed: 1,
      speed: 1,
      clock: 0,
    },

    hud: {
      type: "Hud",
      position: v(MARGIN, 0, DEPTH - MARGIN),
      layer: 1,
      font: "monospace",
      size: 16,
      color: "white",
    },
  },
}
