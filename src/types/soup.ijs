import { strokesAlong } from "../sim/brush.js"
import { WORLD_PARAMETERS } from "../sim/parameters.js"
import { shownCard } from "../view/card-view.js"
import { choiceInAddress, countInAddress, noteInAddress } from "./address.js"

const { brushRadius } = WORLD_PARAMETERS
const SMOOTHING = 0.1
const FIRST_FINGER = 0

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
 *
 * What the soup is comes from the chapter: `soups` holds, by key, each simulation
 * the chapters play (how to create it, step it and draw it, and the tanks it can be
 * played in), and the entity's `kind` names the one playing. Starting a chapter
 * (`chapterStart`) gives it a fresh soup of the chapter's kind in the chapter's
 * tank, and the chapter's `goal`, which its drawing may show.
 *
 * A soup that reached its goal may leave a `founder` (chapter 0's finished strand):
 * the entity keeps it, and a chapter `founded` on it (chapter 1) starts its soup
 * from it, every time it starts, until a new one is built.
 *
 * Outside the chapters, on the start screen, there is no soup: `kind` is null, and
 * `leaveChapter` takes the soup away.
 */
export function soupType(soups) {
  /** A new soup for the entity's kind, tank and seed, noted in the address so a reload keeps it. */
  function restart(entity) {
    entity.strokes = []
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

  return {
    create(entity) {
      restart(entity)
    },

    chapterStart(entity, { soup, tank, goal, founded }) {
      if (entity.soup?.founder) entity.founder = Array.from(entity.soup.founder)
      entity.founded = founded
      entity.kind = soup
      entity.tank = tank
      entity.goal = goal
      restart(entity)
    },

    leaveChapter(entity) {
      entity.kind = null
      restart(entity)
    },

    nextTank(entity) {
      if (!entity.kind) return
      const tankNames = Object.keys(soups[entity.kind].tanks)
      const next = (tankNames.indexOf(entity.tank) + 1) % tankNames.length
      entity.tank = tankNames[next]
      restart(entity)
    },

    nextSeed(entity) {
      if (!entity.kind) return
      entity.seed += 1
      restart(entity)
    },

    tick(entity, _, api) {
      // the title card holds the soup still: the engine's pause is not ready yet
      // when the game is created
      if (!entity.soup || shownCard(api)) {
        entity.strokes = []
        return
      }
      const started = performance.now()
      soups[entity.kind].stepSoup(entity.soup, { strokes: entity.strokes })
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

    render(entity, ctx, api) {
      if (entity.kind) soups[entity.kind].render(entity, ctx, api)
    },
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
