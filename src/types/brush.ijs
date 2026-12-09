import { sceneDrag } from "@inglorious/engine/behaviors/input/scene-drag.js"

import { strokesAlong } from "../sim/brush.js"
import { WORLD_PARAMETERS } from "../sim/parameters.js"

const { brushRadius } = WORLD_PARAMETERS
const FIRST_FINGER = 0

/**
 * The player's brush: where the pointer is (`pointer`, null once a finger lifts),
 * whether it is `dragging`, and the `strokes` drawn and the `presses` made since the
 * last turn of the world's clock, which the soup takes at its `tick` (see
 * `soupType`) while this clears them. A soup the hand stirs reads the strokes; one
 * where the hand is on a cell (chapter 7) reads the presses, whether it is held,
 * and whether the player asked to let the cell go (`release`).
 *
 * A finger that comes down on a card, or on a page over the soup, puts the pointer
 * there too, so a word of the glossary opens while it rests on it (`glossary.js`).
 *
 * It is an entity of its own, apart from the soup, because the store copies an
 * entity whenever an event reaches it: the soup carries a megabyte of typed arrays,
 * and copying it at every move of the mouse made the input lag on slower machines.
 */
export function brushType() {
  return [
    {
      // a drag across the scene (one on a card, or on its veil, is not) draws
      // strokes, unless the soup is paused, so nothing piles up to be released all
      // at once on resume
      sceneDrag(entity, { from, to }, api) {
        if (api.getEntity("game").paused) return
        for (const stroke of strokesAlong(from, to, brushRadius / 2)) {
          entity.strokes.push(rounded(stroke))
        }
      },

      // a press on the scene, where it was on the page
      sceneDragStart(entity, position, api) {
        if (api.getEntity("game").paused) return
        const [x, , z] = position
        entity.presses.push({ x: round(x), z: round(z) })
      },

      // C or the button: let the cell go (chapter 7), taken at the next tick
      cellRelease(entity, _, api) {
        if (api.getEntity("game").paused) return
        entity.release = true
      },

      touchStart(entity, { index, position }) {
        if (index === FIRST_FINGER) entity.pointer = position
      },

      // the soup has taken them in this same turn: each event's handlers see the
      // state as the previous event left it
      tick(entity) {
        entity.strokes = []
        entity.presses = []
        entity.release = false
      },
    },
    sceneDrag(),
  ]
}

/** A stroke to a hundredth of a unit, which is plenty, and keeps a recording small. */
function rounded({ x, z, dx, dz }) {
  return { x: round(x), z: round(z), dx: round(dx), dz: round(dz) }
}

function round(value) {
  return Math.round(value * 100) / 100
}
