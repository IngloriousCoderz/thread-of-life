import { strokesAlong } from "../sim/brush.js"
import { WORLD_PARAMETERS } from "../sim/parameters.js"
import { shownCard } from "../view/card-view.js"

const { brushRadius } = WORLD_PARAMETERS
const SMOOTHING = 0.1
const FIRST_FINGER = 0

// The tank and seed come from the address, `?tank=rival-fortress&seed=3`, so a
// scenario can be shared as a link; T and N switch them while playing.
const query = new URLSearchParams(globalThis.location?.search ?? "")
export const START_SEED = Number.parseInt(query.get("seed") ?? "1", 10) || 1

/** The tank named in the address, if the chapter has it, else "base". */
export function startTank(tanks) {
  return tanks[query.get("tank")] ? query.get("tank") : "base"
}

/**
 * The whole simulation in one entity: it turns the soup on each `tick` of the
 * world's clock, with the brush strokes drawn since the last one, and draws it.
 * While a card is up the soup holds still; the card's veil keeps the pointer off it.
 *
 * What the soup is comes from the chapter: how to create it, step it and draw it,
 * and the tanks it can be played in.
 */
export function soupType({ createSoup, stepSoup, tanks, render }) {
  const tankNames = Object.keys(tanks)

  /** A new soup for the entity's tank and seed, noted in the address so a reload keeps it. */
  function restart(entity) {
    entity.soup = createSoup({
      seed: entity.seed,
      parameters: tanks[entity.tank],
    })
    entity.strokes = []
    if (!globalThis.history?.replaceState) return
    const address = new URLSearchParams(globalThis.location.search)
    address.set("tank", entity.tank)
    address.set("seed", entity.seed)
    globalThis.history.replaceState(null, "", `?${address}`)
  }

  return {
    create(entity) {
      restart(entity)
    },

    nextTank(entity) {
      const next = (tankNames.indexOf(entity.tank) + 1) % tankNames.length
      entity.tank = tankNames[next]
      restart(entity)
    },

    nextSeed(entity) {
      entity.seed += 1
      restart(entity)
    },

    tick(entity, _, api) {
      // the title card holds the soup still: the engine's pause is not ready yet
      // when the game is created
      if (shownCard(api)) {
        entity.strokes = []
        return
      }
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

    // a press on the scene: one on a card, or on its veil, is not
    scenePress(entity, position) {
      startDrag(entity, position)
    },

    mouseMove(entity, position, api) {
      drag(entity, position, api)
    },

    mouseUp(entity) {
      entity.dragging = false
    },

    sceneTouchStart(entity, position) {
      startDrag(entity, position)
    },

    touchMove(entity, { index, position }, api) {
      if (index === FIRST_FINGER) drag(entity, position, api)
    },

    touchEnd(entity, { index }) {
      if (index !== FIRST_FINGER) return
      entity.dragging = false
      entity.pointer = null
    },

    render,
  }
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
