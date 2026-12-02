import {
  notePageInAddress,
  pageInAddress,
} from "@inglorious/engine/core/address.js"
import { fsm } from "@inglorious/store/fsm"
import { scenes } from "@inglorious/store/scenes"

import { LOCALES } from "../i18n.js"
import { WORLD_PARAMETERS } from "../sim/parameters.js"
import { cardButtons, menuHeight, veilOver } from "../view/card-view.js"
import { SPOTLIGHT_LENGTH } from "../view/spotlight.js"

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

/**
 * The number of the chapter named in the address (`/chapter-2`), so a link lands on
 * it; -1 if there is none, for the start screen.
 */
export function startChapter(chapters) {
  return chapters.findIndex(({ key }) => key === pageInAddress())
}

/**
 * Whether the game can close itself: only as an installed app, in a window of its
 * own. A browser tab refuses, so there the start screen has no Quit.
 */
export function canQuit() {
  return Boolean(globalThis.matchMedia?.("(display-mode: standalone)").matches)
}

/**
 * The game's story, as behaviours of the `Game` entity: a state machine over the
 * `chapters`, each a tank with cards and a goal of its own (see
 * `chapters/<chapter>/chapter.ijs`). The entity's `chapter` is the number of the one
 * being played, its place in `chapters`: they start from chapter 0.
 *
 * - "title": the start screen, at the address's root, a card over the whole view with
 *   no soup behind it (the soup entity's `leaveChapter`): play from the first
 *   chapter, choose one, choose the language, or quit where the game can close
 *   itself (`canQuit`).
 * - "intro": the chapter's title card, the soup waiting; Space or "Begin" plays.
 * - "playing": until the chapter's goal is reached.
 * - "spotlight": the goal is reached and the soup stops there: the camera closes in on
 *   what reached it, shows what happened and pulls back (see `view/spotlight.js`),
 *   for chapters with a `spotlight(soup)` that finds something to show. Its seconds
 *   run while the soup is paused (the game `updatesWhilePaused`); Space, Esc's menu
 *   aside, or a click skips to the closing card.
 * - "complete": its closing card over the paused soup, after the spotlight if any; Space or "Keep playing" plays
 *   on, "Next chapter" starts the next one.
 * - "sandbox": playing on after the goal.
 * - "gameOver": the line is lost (the chapter's `isLost`), while playing or playing
 *   on: a card over the paused soup, to try the chapter again from the start, or
 *   go back to the start screen.
 * - "menu": Esc from any of those pauses under a menu: resume, next chapter (once
 *   this one is complete), restart the chapter, choose another, the language, the
 *   controls, save the recording, back to the start screen. Esc again resumes.
 * - "controls": the keys and what they do, from the menu; Esc or Back return to it.
 * - "chapters": the chapter selector, every chapter open (for now, also a tool for
 *   testing); Esc goes back to where it was opened from, the menu or the start
 *   screen.
 * - "languages": the language selector, each language named in itself; choosing
 *   one, Esc or Back go back to where it was opened from, the menu or the start
 *   screen.
 * - "replay": a recorded session playing back, entered from any state once the soup
 *   has loaded it (`replayStart`): no cards and no goals, only the soup; Esc leaves it
 *   for the start screen.
 *
 * While playing, a chapter whose soup has an observatory (its `observatory`) has a
 * button at the bottom right that opens and closes it, as O does.
 *
 * Each state's card and its buttons come from `scenes`. Starting a chapter tells the
 * soup which simulation to play and its tank with `chapterStart`, and notes it in the address's path.
 */
export function story(chapters) {
  const chapterOf = (game) => chapters[game.chapter]
  const hasNext = (game) => game.chapter < chapters.length - 1
  const isDone = (game) => ["complete", "sandbox"].includes(game.returnTo)

  function start(entity, number, api) {
    entity.chapter = number
    entity.state = "intro"
    entity.spotlight = null
    const { tank, soup, founded = false } = chapterOf(entity)
    api.notify("chapterStart", {
      soup: soup.key,
      tank,
      founded,
    })
    api.notify("resume")
    notePageInAddress(
      chapterOf(entity).key,
      chapters.map(({ key }) => key),
    )
  }

  /** Back to the start screen, with no soup behind it, and the address back to the root. */
  function toTitle(entity, _, api) {
    entity.state = "title"
    entity.spotlight = null
    api.notify("leaveChapter")
    notePageInAddress(
      "",
      chapters.map(({ key }) => key),
    )
  }

  /** Space or Play on the start screen: the first chapter, on its title card. */
  function playGame(entity, _, api) {
    start(entity, 0, api)
  }

  /** Retry after a game over: the chapter from the start, playing at once. */
  function retry(entity, _, api) {
    start(entity, entity.chapter, api)
    entity.state = "playing"
  }

  function chooseChapter(entity) {
    entity.openedFrom = entity.state
    entity.state = "chapters"
  }

  function chooseLanguage(entity) {
    entity.openedFrom = entity.state
    entity.state = "languages"
  }

  /** Back from a selector to where it was opened from, the menu or the start screen. */
  function back(entity) {
    entity.state = entity.openedFrom ?? "menu"
  }

  return [
    scenes({
      title: () =>
        menuCards(
          "title",
          "title.name",
          [PLAY, CHOOSE, LANGUAGE, ...(canQuit() ? [QUIT] : [])],
          { fullscreen: true },
        ),
      intro: (game) => storyCards(chapterOf(game), "intro", [BEGIN]),
      complete: (game) =>
        storyCards(
          chapterOf(game),
          "complete",
          hasNext(game) ? [KEEP_PLAYING, NEXT_CHAPTER] : [KEEP_PLAYING],
        ),
      menu: (game) =>
        menuCards(
          "menu",
          "menu.title",
          [
            RESUME,
            ...(isDone(game) && hasNext(game) ? [NEXT_CHAPTER] : []),
            RESTART,
            CHOOSE,
            LANGUAGE,
            CONTROLS,
            SAVE,
            TO_TITLE,
          ],
          { text: `${chapterOf(game).key}.goal` },
        ),
      gameOver: () => gameOverCards([RETRY, TO_TITLE]),
      controls: () => controlsCards([BACK]),
      playing: (game) => observatoryButton(chapterOf(game)),
      spotlight: () => [SKIP_SPOTLIGHT],
      sandbox: (game) => observatoryButton(chapterOf(game)),
      chapters: () =>
        menuCards("chapters", "chapters.title", [
          ...chapters.map(({ key }, index) => ({
            id: `play-${key}`,
            label: `${key}.name`,
            action: "playChapter",
            payload: index,
          })),
          BACK,
        ]),
      languages: () =>
        menuCards("languages", "languages.title", [
          ...LOCALES.map((locale) => ({
            id: `language-${locale}`,
            label: `languages.${locale}`,
            action: "setLanguage",
            payload: locale,
          })),
          BACK,
        ]),
    }),
    // for every state without a handler of its own
    { replayStart },
    fsm({
      title: {
        togglePause: playGame,
        playGame,
        chooseChapter,
        chooseLanguage,
        quitGame() {
          globalThis.close?.()
        },
      },
      intro: {
        togglePause: play("playing"),
        begin: play("playing"),
        openMenu,
      },
      playing: {
        tick(entity, _, api) {
          const { soup } = api.getEntity("soup")
          if (!soup) return
          if (chapterOf(entity).isLost?.(soup)) api.notify("lineLost")
          else if (chapterOf(entity).isComplete(soup)) {
            api.notify("chapterComplete")
          }
        },

        chapterComplete(entity, _, api) {
          api.notify("pause")
          const { soup } = api.getEntity("soup")
          const subject = soup && chapterOf(entity).spotlight?.(soup)
          if (!subject) {
            entity.state = "complete"
            return
          }
          entity.spotlight = { ...subject, time: 0 }
          entity.state = "spotlight"
        },

        lineLost: gameOver,
        openMenu,
      },
      spotlight: {
        update(entity, dt) {
          entity.spotlight.time += dt
          if (entity.spotlight.time >= SPOTLIGHT_LENGTH) closeSpotlight(entity)
        },
        togglePause: closeSpotlight,
        skipSpotlight: closeSpotlight,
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
      sandbox: {
        tick(entity, _, api) {
          const { soup } = api.getEntity("soup")
          if (soup && chapterOf(entity).isLost?.(soup)) api.notify("lineLost")
        },
        lineLost: gameOver,
        openMenu,
      },
      gameOver: {
        togglePause: retry,
        retry,
        toTitle,
      },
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
        chooseChapter,
        chooseLanguage,
        showControls(entity) {
          entity.state = "controls"
        },
        toTitle,
      },
      controls: {
        openMenu: toMenu,
        back: toMenu,
      },
      chapters: {
        openMenu: back,
        back,
        playChapter(entity, number, api) {
          start(entity, number, api)
        },
      },
      languages: {
        openMenu: back,
        back,
        setLanguage(entity, locale, api) {
          api.notify("#i18n:localeChange", locale)
          back(entity)
        },
      },
      replay: {
        replayStart,
        openMenu(entity, _, api) {
          api.notify("replayStop")
          toTitle(entity, _, api)
        },
      },
    }),
  ]
}

/** The spotlight is over, or skipped: the closing card, over the paused soup. */
function closeSpotlight(entity) {
  entity.state = "complete"
  entity.spotlight = null
}

/** A recorded session plays back: the soup alone, running. */
function replayStart(entity, _, api) {
  entity.state = "replay"
  api.notify("resume")
}

// a click anywhere skips the spotlight: the veil is pressable, and invisible
const SKIP_SPOTLIGHT = {
  type: "Veil",
  id: "skip-spotlight",
  action: "skipSpotlight",
  position: CARD.position,
  layer: CARD.layer,
  collisions: CARD.collisions,
}
const PLAY = { id: "play", label: "title.play", action: "playGame" }
const QUIT = { id: "quit", label: "title.quit", action: "quitGame" }
const TO_TITLE = { id: "to-title", label: "menu.toTitle", action: "toTitle" }
const RETRY = { id: "retry", label: "gameOver.retry", action: "retry" }
const GAME_OVER_HEIGHT = 230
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
const SAVE = {
  id: "save-recording",
  label: "menu.saveRecording",
  action: "saveRecording",
}
const LANGUAGE = {
  id: "language",
  label: "menu.language",
  action: "chooseLanguage",
}
const BACK = { id: "back", label: "menu.back", action: "back" }
const CONTROLS = {
  id: "controls",
  label: "menu.controls",
  action: "showControls",
}
const CONTROLS_HEIGHT = 290

const OBSERVATORY_BUTTON = { width: 110, height: 32, margin: 16 }

/** The button that opens and closes the observatory, at the bottom right, for a soup that has one. */
function observatoryButton({ soup }) {
  if (!soup.observatory) return []
  const { width, height, margin } = OBSERVATORY_BUTTON
  return [
    {
      type: "CardButton",
      id: "observatory-button",
      label: "chapter-1.observatory.button",
      action: "toggleObservatory",
      layer: 2,
      position: [TANK[0] - margin - width / 2, 0, margin + height / 2],
      size: [width, 0, height],
      collisions: {
        hitbox: { shape: "rectangle" },
        touch: { shape: "rectangle" },
      },
    },
  ]
}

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

/** The game over card: what happened, and its buttons side by side. */
function gameOverCards(buttons) {
  const card = {
    ...CARD,
    id: "gameOver",
    title: "gameOver.title",
    text: "gameOver.text",
    height: GAME_OVER_HEIGHT,
  }
  return [card, ...cardButtons(card, buttons)]
}

/**
 * A menu: a title, a line of `text` if given (the pause menu's is the chapter's
 * goal, for whoever forgot it), and its buttons stacked; `fullscreen` covers the
 * whole view.
 */
function menuCards(id, title, buttons, { text, fullscreen = false } = {}) {
  const card = {
    ...CARD,
    id,
    title,
    stack: true,
    fullscreen,
    text,
    height: menuHeight(buttons.length, text ? 1 : 0),
  }
  return [card, ...cardButtons(card, buttons)]
}

/** The keys and what they do, from the menu, with a button back to it. */
function controlsCards(buttons) {
  const card = {
    ...CARD,
    id: "controls",
    title: "controls.title",
    text: "controls.text",
    height: CONTROLS_HEIGHT,
  }
  return [card, ...cardButtons(card, buttons)]
}

/** Back to the menu, from the controls. */
function toMenu(entity) {
  entity.state = "menu"
}

/** The line is lost: the game over card, over the paused soup. */
function gameOver(entity, _, api) {
  entity.state = "gameOver"
  api.notify("pause")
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
