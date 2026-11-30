import { fsm } from "@inglorious/store/fsm"
import { scenes } from "@inglorious/store/scenes"

import { WORLD_PARAMETERS } from "../../sim/parameters.js"
import { cardButton, veilOver } from "../../view/card-view.js"
import { outcome } from "./sim/metrics.js"
import { createSoup, stepSoup } from "./sim/soup.js"
import { TANKS } from "./sim/tanks.js"
import { renderSoup } from "./view/soup-view.js"

// The chapter's cards, shown by its state machine over the paused soup. Texts are
// catalogue keys, translated when drawn (see `locales/`).
const TANK = [WORLD_PARAMETERS.width, WORLD_PARAMETERS.depth]
const CARD = {
  type: "Card",
  position: v(TANK[0] / 2, 0, TANK[1] / 2),
  layer: 2,
  collisions: veilOver(TANK),
}
export const INTRO_CARD = {
  ...CARD,
  id: "intro",
  title: "chapter-1.intro.title",
  text: "chapter-1.intro.text",
  height: 460,
}
export const COMPLETE_CARD = {
  ...CARD,
  id: "complete",
  title: "chapter-1.complete.title",
  text: "chapter-1.complete.text",
  height: 235,
}
const BEGIN = cardButton(INTRO_CARD, {
  id: "begin",
  label: "chapter-1.intro.button",
  action: "begin",
})
const KEEP_PLAYING = cardButton(COMPLETE_CARD, {
  id: "keep-playing",
  label: "chapter-1.complete.button",
  action: "keepPlaying",
})

/** The goal: the player's line lives in a protocell born of a division. */
function isComplete(soup) {
  return outcome(soup) === "protocells"
}

/**
 * Chapter 1, "There's a replicator in my soup": replicators in the world, until the
 * first stable protocell.
 *
 * `soup` is what the `Soup` type plays: chapter 1's soup, its tanks and its drawing.
 * `game` are behaviours of the `Game` entity: a state machine with "intro" (title card and its button, soup waiting), "playing", "complete"
 * (the first stable protocell, soup paused) and "sandbox" (playing on after the
 * chapter). Each state's card and its button come from `scenes`. The game starts in "intro".
 */
export const chapter1 = {
  soup: { createSoup, stepSoup, tanks: TANKS, render: renderSoup },
  game: [
    scenes({
      intro: () => [INTRO_CARD, BEGIN],
      complete: () => [COMPLETE_CARD, KEEP_PLAYING],
    }),
    fsm({
      intro: {
        togglePause: play("playing"),
        begin: play("playing"),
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
        keepPlaying: play("sandbox"),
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
