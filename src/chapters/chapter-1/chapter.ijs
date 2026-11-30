import { fsm } from "@inglorious/store/fsm"
import { scenes } from "@inglorious/store/scenes"

import { WORLD_PARAMETERS } from "../../sim/parameters.js"
import { cardButton, veilOver } from "../../view/card-view.js"
import { outcome } from "./sim/metrics.js"
import { countClan } from "./sim/replicators.js"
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

/**
 * A level is a tank with cards and a goal of its own: its texts sit under `key` in
 * the chapter's catalogue. Tanks without one play the chapter's own level.
 */
const GOAL_POPULATION = 100
export const LEVELS = {
  base: {
    key: "chapter-1",
    heights: [460, 235],
    // the player's line lives in a protocell born of a division
    isComplete: (soup) => outcome(soup) === "protocells",
  },
  // the hot-cold cycle by hand, as proposed for chapter 1 in the game design document
  "by-hand": {
    key: "chapter-1.by-hand",
    heights: [460, 255],
    isComplete: (soup) => countClan(soup.agents) >= GOAL_POPULATION,
  },
}

/** The level a tank plays. */
export function levelOf(tank) {
  return LEVELS[tank] ?? LEVELS.base
}

/** A level's title card and its button, or its closing card and its button. */
export function cardsOf(tank, which) {
  const { key, heights } = levelOf(tank)
  const intro = which === "intro"
  const card = {
    ...CARD,
    id: which,
    title: `${key}.${which}.title`,
    text: `${key}.${which}.text`,
    height: heights[intro ? 0 : 1],
  }
  const button = cardButton(card, {
    id: intro ? "begin" : "keep-playing",
    label: `${key}.${which}.button`,
    action: intro ? "begin" : "keepPlaying",
  })
  return [card, button]
}

/**
 * Chapter 1, "There's a replicator in my soup": replicators in the world, until the
 * goal of the level being played (see `LEVELS`).
 *
 * `soup` is what the `Soup` type plays: chapter 1's soup, its tanks and its drawing.
 * `game` are behaviours of the `Game` entity: a state machine with "intro" (title card and its button, soup waiting), "playing", "complete"
 * (the level's goal reached, soup paused) and "sandbox" (playing on after the
 * level). Each state's card and its button come from `scenes`, for the entity's
 * `level`, the tank it was started in; reaching a goal takes the tank playing at
 * that moment. The game starts in "intro".
 */
export const chapter1 = {
  soup: { createSoup, stepSoup, tanks: TANKS, render: renderSoup },
  game: [
    scenes({
      intro: (game) => cardsOf(game.level, "intro"),
      complete: (game) => cardsOf(game.level, "complete"),
    }),
    fsm({
      intro: {
        togglePause: play("playing"),
        begin: play("playing"),
      },
      playing: {
        tick(entity, _, api) {
          const { soup, tank } = api.getEntity("soup")
          if (levelOf(tank).isComplete(soup)) api.notify("levelComplete")
        },

        levelComplete(entity, _, api) {
          entity.level = api.getEntity("soup").tank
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
