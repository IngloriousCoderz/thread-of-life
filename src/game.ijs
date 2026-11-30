import {
  controlTypes,
  createControlEntities,
} from "@inglorious/engine/behaviors/input/controls.js"
import { ticks } from "@inglorious/engine/systems/ticks.js"
import { renderText } from "@inglorious/renderer-2d/text.js"
import { fsm } from "@inglorious/store/fsm"
import { scenes } from "@inglorious/store/scenes"

import { strokesAlong } from "./sim/brush.js"
import { outcome } from "./sim/metrics.js"
import { DEFAULT_PARAMETERS } from "./sim/parameters.js"
import { createSoup, stepSoup } from "./sim/soup.js"
import { TANKS } from "./sim/tanks.js"
import { drawStats, renderSoup } from "./view/soup-view.js"
import { onButton, renderCard } from "./view/story-view.js"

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
const TANK_NAMES = Object.keys(TANKS)

// The tank and seed come from the address, `?tank=rival-fortress&seed=3`, so a
// scenario can be shared as a link; T and N switch them while playing.
const query = new URLSearchParams(globalThis.location?.search ?? "")
const START_TANK = TANKS[query.get("tank")] ? query.get("tank") : "base"
const START_SEED = Number.parseInt(query.get("seed") ?? "1", 10) || 1

// The chapter's cards, shown by the game's state machine over the paused soup.
const CARD = { type: "Card", position: v(0, 0, 0), layer: 2 }
const INTRO_CARD = {
  ...CARD,
  id: "intro",
  title: "CHAPTER 1: There's a replicator in my soup",
  text:
    "Four billion years ago, in the warm water around volcanic vents, some molecules began to copy themselves. You are not one of them: you are the water.\n\n" +
    "Drag to stir currents. A replicator copies itself after it has been warmed by a hot source and then cooled away from it, but hot sources do not last for ever: carry your replicators to new ones before theirs dies down. On the mineral surface, the dashed circle, copies are made twice as fast.\n\n" +
    "Bring them to the lipids, and one may end up inside a membrane. When a protocell grows and divides, life has taken its next step.",
  height: 440,
  button: "Begin",
}
const COMPLETE_CARD = {
  ...CARD,
  id: "complete",
  title: "The first stable protocell",
  text: "One of your protocells has grown and divided in two: its replicators now live, copy and die together, and groups of them are selected as a whole. Chapter 1 is complete.",
  height: 215,
  button: "Keep playing",
}

export default {
  updateStrategy: "copy-on-dispatch",
  systems: [ticks({ fps: ticksPerSecond })],

  types: {
    ...controlTypes(),

    // The world's clock is the `ticks` system: it turns the soup 30 times a second,
    // carrying leftover time from frame to frame, as many times a frame as the time
    // scale asks for.
    //
    // The chapter is a state machine: "intro" (title card, soup paused), "playing",
    // "complete" (the first stable protocell, soup paused) and "sandbox" (playing on
    // after the chapter). Each state's cards come from `scenes`.
    Game: [
      scenes({
        intro: () => [INTRO_CARD],
        complete: () => [COMPLETE_CARD],
      }),
      {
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
      fsm({
        intro: {
          togglePause: play("playing"),
          mouseDown: clickToPlay("playing", INTRO_CARD),
          touchStart: touchToPlay("playing", INTRO_CARD),
        },
        playing: {
          levelComplete(entity, _, api) {
            entity.state = "complete"
            api.notify("pause")
          },
        },
        complete: {
          togglePause: play("sandbox"),
          mouseDown: clickToPlay("sandbox", COMPLETE_CARD),
          touchStart: touchToPlay("sandbox", COMPLETE_CARD),
        },
      }),
    ],

    Card: { render: renderCard },

    Soup: {
      create(entity) {
        restart(entity)
      },

      nextTank(entity) {
        const next = (TANK_NAMES.indexOf(entity.tank) + 1) % TANK_NAMES.length
        entity.tank = TANK_NAMES[next]
        restart(entity)
      },

      nextSeed(entity) {
        entity.seed += 1
        restart(entity)
      },

      // The strokes drawn since the last tick go to this one. The first time the
      // player's line lives in a divided protocell, the chapter is complete.
      tick(entity, _, api) {
        // the title card holds the soup still: the engine's pause is not ready yet
        // when the game is created
        if (api.getEntity("game").state === "intro") {
          entity.strokes = []
          return
        }
        const started = performance.now()
        stepSoup(entity.soup, { strokes: entity.strokes })
        if (!entity.completed && outcome(entity.soup) === "protocells") {
          entity.completed = true
          api.notify("levelComplete")
        }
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

      mouseDown(entity, position, api) {
        if (!cardUp(api)) startDrag(entity, position)
      },

      mouseMove(entity, position, api) {
        drag(entity, position, api)
      },

      mouseUp(entity) {
        entity.dragging = false
      },

      touchStart(entity, { index, position }, api) {
        if (index === FIRST_FINGER && !cardUp(api)) startDrag(entity, position)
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
        const { tank, seed } = api.getEntity("soup")
        // the graph at the top right shows yours and the rivals
        entity.value =
          `${tank} #${seed}   Tick ${soup.tick}   ${pace}\n` +
          `sim ${msPerTick.toFixed(2)} ms/tick x${ticksPerFrame.toFixed(1)}   ` +
          `draw ${drawStats.ms.toFixed(1)} ms   ${Math.round(entity.fps)} fps\n` +
          `drag: stir  ← →: speed  space: pause  T: tank  N: seed`
      },
    },
  },

  entities: {
    ...createControlEntities({
      Space: "togglePause",
      ArrowRight: "speedUp",
      ArrowLeft: "slowDown",
      KeyT: "nextTank",
      KeyN: "nextSeed",
    }),

    game: {
      type: "Game",
      devMode: false,
      size: v(WIDTH, DEPTH),
      backgroundColor: "#08162a",
      timeScale: 1,
      state: "intro",
    },

    soup: {
      type: "Soup",
      position: v(0, 0, 0),
      tank: START_TANK,
      seed: START_SEED,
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

/** A new soup for the entity's tank and seed, noted in the address so a reload keeps it. */
function restart(entity) {
  entity.soup = createSoup({
    seed: entity.seed,
    parameters: TANKS[entity.tank],
  })
  entity.strokes = []
  entity.completed = false
  globalThis.history?.replaceState?.(
    null,
    "",
    `?tank=${entity.tank}&seed=${entity.seed}`,
  )
}

/** A handler that moves the game to a playing state and lets the soup run. */
function play(state) {
  return (entity, _, api) => {
    entity.state = state
    api.notify("resume")
  }
}

/** Whether a card is up: then the soup ignores the pointer. */
function cardUp(api) {
  const { state } = api.getEntity("game")
  return state === "intro" || state === "complete"
}

/** Like `play`, but only for a click on the card's button: other clicks do nothing. */
function clickToPlay(state, card) {
  const go = play(state)
  return (entity, position, api) => {
    if (onButton(card, entity.size, position)) go(entity, position, api)
  }
}

function touchToPlay(state, card) {
  const click = clickToPlay(state, card)
  return (entity, { position }, api) => click(entity, position, api)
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
