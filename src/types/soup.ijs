import { recorded } from "@inglorious/engine/behaviors/recorded.js"
import {
  choiceInAddress,
  countInAddress,
  noteInAddress,
} from "@inglorious/engine/core/address.js"

import { version } from "../../package.json"
import { shownCard } from "../view/card-view.js"
import { tankScale } from "../view/world-view.js"

const SMOOTHING = 0.1

// The seed comes from the address, `?seed=3`, and so may the tank, in place of the
// chapter's (`?tank=rival-fortress`); T and N switch them while playing.
export const START_SEED = countInAddress("seed", 1)

/** The tank named in the address, if there is one, else the chapter's. */
export function startTank(tanks, chapterTank) {
  return choiceInAddress("tank", Object.keys(tanks), chapterTank)
}

/**
 * The whole simulation in one entity: it turns the soup on each `tick` of the
 * world's clock, with the brush strokes drawn since the last one, and draws it.
 * While a card is up the soup holds still; the card's veil keeps the pointer off it.
 * The strokes come from the brush (see `brushType`), taken at each tick.
 *
 * What the soup is comes from the chapter: `soups` holds, by key, each simulation
 * the chapters play (how to create it, step it and draw it, and the tanks it can be
 * played in), and the entity's `kind` names the one playing. Starting a chapter
 * (`chapterStart`) gives it a fresh soup of the chapter's kind in the chapter's
 * tank.
 *
 * A soup that reached its goal may leave a `founder` (chapter 1's finished strand):
 * the entity keeps it, and a chapter `founded` on it (chapter 2) starts its soup
 * from it, every time it starts, until a new one is built.
 *
 * Outside the chapters, on the start screen, there is no soup: `kind` is null, and
 * `chapterLeave` takes the soup away.
 *
 * Every soup played is recorded, run by run, with the strokes at each tick (see
 * `recorded`): R saves the session as a file, and a file dropped on the game
 * (`replayLoad`) plays it back with the player's strokes in place of the pointer's.
 * The session is also kept in local storage, so a tab closed and opened again
 * carries it on.
 * `replay` says where the replay is, null when there is none.
 *
 * Opening the legend or the observatory pauses the soup, so it can be read without
 * missing anything, and closing the last one open resumes it, unless the player
 * resumed it meanwhile; only while playing, since the cards hold the soup anyway.
 */
export function soupType(soups) {
  /** A new soup for the entity's kind, tank and seed, noted in the address so a reload keeps it. */
  function restart(entity) {
    entity.strokes = []
    entity.hand = null
    if (!entity.kind) {
      entity.soup = null
      return
    }
    const { createSoup, tanks } = soups[entity.kind]
    entity.soup = createSoup({
      seed: entity.seed,
      parameters: tanks[entity.tank],
      founder: entity.founded ? entity.founder : null,
    })
    noteInAddress({ tank: entity.tank, seed: entity.seed })
  }

  const recording = recorded({
    turn: (entity) => entity.soup?.tick ?? null,
    state: (entity) => entity.soup,
    about: ({ kind, tank, seed, founded, founder }) => ({
      kind,
      tank,
      seed,
      founder: founded ? founder : null,
    }),
    input: ({ strokes, hand }) =>
      strokes.length || hand ? { strokes, ...(hand && { hand }) } : null,
    useInput(entity, input) {
      entity.strokes = input?.strokes ?? []
      entity.hand = input?.hand ?? null
    },
    replayRun(entity, { kind, tank, seed, founder }) {
      Object.assign(entity, { kind, tank, seed, founder })
      entity.founded = Boolean(founder)
      restart(entity)
    },
    startsRun: ["chapterStart", "chapterLeave", "tankNext", "seedNext"],
    // soups and tanks the game still has
    isPlayable: ({ runs }) =>
      runs.every(({ about }) => Boolean(soups[about?.kind]?.tanks[about.tank])),
    format: "thread-of-life/recording",
    build: version,
    name: "thread-of-life",
    storageKey: "thread-of-life/session",
  })

  const soup = {
    create(entity) {
      restart(entity)
    },

    chapterStart(entity, { soup, tank, founded }) {
      if (entity.soup?.founder) entity.founder = Array.from(entity.soup.founder)
      entity.founded = founded
      entity.kind = soup
      entity.tank = tank
      restart(entity)
    },

    // O or the observatory's button: the panel of the line's traits, for the
    // soups that have one
    observatoryToggle(entity, _, api) {
      entity.observatory = !entity.observatory
      pauseForPanels(entity, api)
    },

    // L or the legend's button: what each thing on screen is, for the soups that
    // have one
    legendToggle(entity, _, api) {
      entity.legend = !entity.legend
      pauseForPanels(entity, api)
    },

    chapterLeave(entity) {
      entity.kind = null
      restart(entity)
    },

    tankNext(entity) {
      if (!entity.kind) return
      const tankNames = Object.keys(soups[entity.kind].tanks)
      const next = (tankNames.indexOf(entity.tank) + 1) % tankNames.length
      entity.tank = tankNames[next]
      restart(entity)
    },

    seedNext(entity) {
      if (!entity.kind) return
      entity.seed += 1
      restart(entity)
    },

    tick(entity, _, api) {
      // the title card holds the soup still: the engine's pause is not ready yet
      // when the game is created
      if (!entity.soup || shownCard(api)) {
        entity.strokes = []
        entity.hand = null
        return
      }
      const started = performance.now()
      const { strokes, hand } = entity
      const definition = soups[entity.kind]
      definition.stepSoup(entity.soup, { strokes, hand })
      // whether the player may let their cell go now (chapter 7's `release`)
      entity.releasable = Boolean(definition.release?.(entity.soup))
      entity.strokes = []
      entity.hand = null
      const ms = performance.now() - started
      entity.msPerTick += (ms - entity.msPerTick) * SMOOTHING
    },

    render(entity, ctx, api) {
      if (entity.kind) soups[entity.kind].render(entity, ctx, api)
    },
  }

  return [soup, recording, brushStrokes(soups)]
}

/**
 * Takes the brush's strokes at each tick, before the recording notes them; in a
 * replay the recording puts the player's in their place. The brush draws them on
 * the page: in a tank drawn zoomed in they are shorter in the tank's units.
 *
 * A soup steered by hand (its `handOf(soup, brush)`, chapter 7's) takes the
 * brush's hold and presses as its `hand` instead, in the tank's units, or null when
 * there is nothing to say, so a recording stays small.
 */
function brushStrokes(soups) {
  return (type) => ({
    tick(entity, dt, api) {
      const brush = api.getEntity("brush")
      const strokes = brush?.strokes ?? []
      const { soup, kind } = entity
      const handOf = soup && soups[kind]?.handOf
      // the hand stirs the water, or steers a cell, not both
      entity.strokes = handOf
        ? []
        : soup
          ? inTank(strokes, tankScale(soup.params))
          : strokes
      entity.hand = (handOf && brush && handOf(soup, brush)) ?? null
      type.tick?.(entity, dt, api)
    },
  })
}

function inTank(strokes, scale) {
  if (scale === 1) return strokes
  return strokes.map(({ x, z, dx, dz }) => ({
    x: x / scale,
    z: z / scale,
    dx: dx / scale,
    dz: dz / scale,
  }))
}

/** A panel was opened or closed: pause while playing if one is open, resume once none is. */
function pauseForPanels(entity, api) {
  const open = entity.legend || entity.observatory
  const { paused, state } = api.getEntity("game")
  if (open && !paused && PLAYING.includes(state)) {
    entity.pausedForPanel = true
    api.notify("pause")
  } else if (!open && entity.pausedForPanel) {
    entity.pausedForPanel = false
    if (paused) api.notify("resume")
  }
}

const PLAYING = ["playing", "sandbox"]
