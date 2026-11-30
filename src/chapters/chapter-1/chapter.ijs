import { fsm } from "@inglorious/store/fsm"
import { scenes } from "@inglorious/store/scenes"

import { onButton } from "../../view/card-view.js"
import { outcome } from "./sim/metrics.js"
import { createSoup, stepSoup } from "./sim/soup.js"
import { TANKS } from "./sim/tanks.js"
import { renderSoup } from "./view/soup-view.js"

// The chapter's cards, shown by its state machine over the paused soup. Texts are
// catalogue keys, translated when drawn (see `locales/`).
const CARD = { type: "Card", position: v(0, 0, 0), layer: 2 }
export const INTRO_CARD = {
  ...CARD,
  id: "intro",
  title: "chapter-1.intro.title",
  text: "chapter-1.intro.text",
  button: "chapter-1.intro.button",
  height: 460,
}
export const COMPLETE_CARD = {
  ...CARD,
  id: "complete",
  title: "chapter-1.complete.title",
  text: "chapter-1.complete.text",
  button: "chapter-1.complete.button",
  height: 235,
}

/** The goal: the player's line lives in a protocell born of a division. */
function isComplete(soup) {
  return outcome(soup) === "protocells"
}

/**
 * Chapter 1, "There's a replicator in my soup": replicators in the world, until the
 * first stable protocell.
 *
 * `soup` is what the `Soup` type plays: chapter 1's soup, its tanks and its drawing.
 * `game` are behaviours of the `Game` entity: a state machine with "intro" (title card, soup waiting), "playing", "complete"
 * (the first stable protocell, soup paused) and "sandbox" (playing on after the
 * chapter). Each state's card comes from `scenes`. The game starts in "intro".
 */
export const chapter1 = {
  soup: { createSoup, stepSoup, tanks: TANKS, render: renderSoup },
  game: [
    scenes({
      intro: () => [INTRO_CARD],
      complete: () => [COMPLETE_CARD],
    }),
    fsm({
      intro: {
        togglePause: play("playing"),
        mouseDown: clickToPlay("playing", INTRO_CARD),
        touchStart: touchToPlay("playing", INTRO_CARD),
      },
      playing: {
        tick(entity, _, api) {
          const { soup } = api.getEntity("soup")
          if (isComplete(soup)) api.notify("levelComplete")
        },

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
}

/** A handler that moves the game to a playing state and lets the soup run. */
function play(state) {
  return (entity, _, api) => {
    entity.state = state
    api.notify("resume")
  }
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
