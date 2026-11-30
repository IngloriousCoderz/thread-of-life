import { fsm } from "@inglorious/store/fsm"
import { scenes } from "@inglorious/store/scenes"

import { WORLD_PARAMETERS } from "../sim/parameters.js"
import { cardButtons, menuHeight, veilOver } from "../view/card-view.js"
import { noteInAddress, query } from "./address.js"

// The cards of the story, shown by the game's state machine over the soup. Texts are
// catalogue keys, translated when drawn: a chapter's under its folder's name (see
// `chapters/<chapter>/locales/`), the menus' in the interface's catalogue.
const TANK = [WORLD_PARAMETERS.width, WORLD_PARAMETERS.depth]
const CARD = {
  type: "Card",
  position: v(TANK[0] / 2, 0, TANK[1] / 2),
  layer: 2,
  collisions: veilOver(TANK),
}

/** The chapter named in the address (`?chapter=2`), if there is one, else the first. */
export function startChapter(chapters) {
  const number = Number.parseInt(query.get("chapter") ?? "1", 10)
  return chapters[number - 1] ? number : 1
}

/**
 * The game's story, as behaviours of the `Game` entity: a state machine over the
 * `chapters`, each a tank with cards and a goal of its own (see
 * `chapters/<chapter>/chapter.ijs`). The entity's `chapter` is the number of the one
 * being played.
 *
 * - "intro": the chapter's title card, the soup waiting; Space or "Begin" plays.
 * - "playing": until the chapter's goal is reached.
 * - "complete": its closing card over the paused soup; Space or "Keep playing" plays
 *   on, "Next chapter" starts the next one.
 * - "sandbox": playing on after the goal.
 * - "menu": Esc from any of those pauses under a menu: resume, next chapter (once
 *   this one is complete), restart the chapter, choose another. Esc again resumes.
 * - "chapters": the chapter selector, every chapter open (for now, also a tool for
 *   testing); Esc goes back to the menu.
 *
 * Each state's card and its buttons come from `scenes`. Starting a chapter tells the
 * soup its tank and goal with `chapterStart`, and notes it in the address.
 */
export function story(chapters) {
  const chapterOf = (game) => chapters[game.chapter - 1]
  const hasNext = (game) => game.chapter < chapters.length
  const isDone = (game) => ["complete", "sandbox"].includes(game.returnTo)

  function start(entity, number, api) {
    entity.chapter = number
    entity.state = "intro"
    const { tank, goal } = chapterOf(entity)
    api.notify("chapterStart", { tank, goal: goal ?? null })
    api.notify("resume")
    noteInAddress({ chapter: number })
  }

  return [
    scenes({
      intro: (game) => storyCards(chapterOf(game), "intro", [BEGIN]),
      complete: (game) =>
        storyCards(
          chapterOf(game),
          "complete",
          hasNext(game) ? [KEEP_PLAYING, NEXT_CHAPTER] : [KEEP_PLAYING],
        ),
      menu: (game) =>
        menuCards("menu", "menu.title", [
          RESUME,
          ...(isDone(game) && hasNext(game) ? [NEXT_CHAPTER] : []),
          RESTART,
          CHOOSE,
        ]),
      chapters: () =>
        menuCards("chapters", "chapters.title", [
          ...chapters.map(({ key }, index) => ({
            id: `play-${key}`,
            label: `${key}.name`,
            action: "playChapter",
            payload: index + 1,
          })),
          BACK,
        ]),
    }),
    fsm({
      intro: {
        togglePause: play("playing"),
        begin: play("playing"),
        openMenu,
      },
      playing: {
        tick(entity, _, api) {
          const { soup } = api.getEntity("soup")
          if (soup && chapterOf(entity).isComplete(soup)) {
            api.notify("chapterComplete")
          }
        },

        chapterComplete(entity, _, api) {
          entity.state = "complete"
          api.notify("pause")
        },

        openMenu,
      },
      complete: {
        togglePause: play("sandbox"),
        keepPlaying: play("sandbox"),
        nextChapter(entity, _, api) {
          start(entity, entity.chapter + 1, api)
        },
        openMenu,
      },
      sandbox: { openMenu },
      menu: {
        togglePause: resumeGame,
        openMenu: resumeGame,
        resumeGame,
        nextChapter(entity, _, api) {
          start(entity, entity.chapter + 1, api)
        },
        restartChapter(entity, _, api) {
          start(entity, entity.chapter, api)
        },
        chooseChapter(entity) {
          entity.state = "chapters"
        },
      },
      chapters: {
        openMenu: backToMenu,
        backToMenu,
        playChapter(entity, number, api) {
          start(entity, number, api)
        },
      },
    }),
  ]
}

const BEGIN = { id: "begin", label: "story.begin", action: "begin" }
const KEEP_PLAYING = {
  id: "keep-playing",
  label: "story.keepPlaying",
  action: "keepPlaying",
}
const NEXT_CHAPTER = {
  id: "next-chapter",
  label: "story.nextChapter",
  action: "nextChapter",
}
const RESUME = { id: "resume", label: "menu.resume", action: "resumeGame" }
const RESTART = {
  id: "restart",
  label: "menu.restart",
  action: "restartChapter",
}
const CHOOSE = {
  id: "choose",
  label: "menu.chapters",
  action: "chooseChapter",
}
const BACK = { id: "back", label: "menu.back", action: "backToMenu" }

/** A chapter's title or closing card, with its buttons side by side. */
export function storyCards({ key, heights }, which, buttons) {
  const card = {
    ...CARD,
    id: which,
    title: `${key}.${which}.title`,
    text: `${key}.${which}.text`,
    height: heights[which],
  }
  return [card, ...cardButtons(card, buttons)]
}

/** A menu: a title and its buttons stacked. */
function menuCards(id, title, buttons) {
  const card = {
    ...CARD,
    id,
    title,
    stack: true,
    height: menuHeight(buttons.length),
  }
  return [card, ...cardButtons(card, buttons)]
}

/** A handler that moves the game to a playing state and lets the soup run. */
function play(state) {
  return (entity, _, api) => {
    entity.state = state
    api.notify("resume")
  }
}

/** Esc: the menu, over the paused soup, remembering where the game was. */
function openMenu(entity, _, api) {
  entity.returnTo = entity.state
  entity.wasPaused = entity.paused
  entity.state = "menu"
  api.notify("pause")
}

/** Back from the menu to where the game was, running again if it was running. */
function resumeGame(entity, _, api) {
  entity.state = entity.returnTo
  if (!entity.wasPaused) api.notify("resume")
}

function backToMenu(entity) {
  entity.state = "menu"
}
