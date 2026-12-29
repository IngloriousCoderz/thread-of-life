import {
  notePageInAddress,
  pageInAddress,
} from "@inglorious/engine/core/address.js"
import { cardButtons, veilOver } from "@inglorious/renderer-2d/form/card.js"
import { fsm } from "@inglorious/store/fsm"
import { scenes } from "@inglorious/store/scenes"
import { readJSON, writeJSON } from "@inglorious/utils/storage.js"

import { LOCALES, t } from "../i18n.js"
import { WORLD_PARAMETERS } from "../sim/parameters.js"
import {
  CARD_WIDTH,
  MENU_BUTTON,
  menuHeight,
  PANEL_BUTTON,
  storyCardHeight,
} from "../view/card-view.js"
import { contentsPlaces } from "../view/contents.js"
import { lengthOf } from "../view/spotlight.js"
import { coverButtonPlaces, turningLength } from "../view/stage.js"
import { theme, THEME_NAMES, themeSet } from "../view/theme.js"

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
 * The number of the chapter named in the address (`/chapter-3`), so a link lands on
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
 * being played, its place in `chapters`, from 0 for chapter 1.
 *
 * - "title": the start screen, at the address's root, with no soup (the soup entity's
 *   `chapterLeave`): the look's cover, drawn behind the plate (`view/stage.js`: the
 *   closed book, or the sea at night), its buttons to play from the first chapter,
 *   choose one or the language; in the corners, the look, and quit where the game
 *   can close itself (`canQuit`).
 * - "turning": the book opening from its cover (the dive going down) onto chapter
 *   1's title card or the chapters, or closing back onto it (going back up) from
 *   them or from the game; what it opens onto is already there, drawn on its pages.
 *   Space or a click skips it.
 * - "opening": before the title card, for chapters with an `opening(soupEntity)`
 *   that finds something to show (chapter 2: chapter 1's strand becoming its first
 *   replicator), a short scene over the paused soup, as a spotlight is: see the thing,
 *   then read about it. It waits for the chapter's soup, then asks the chapter; with
 *   nothing to show, or once its `phases` are over, the title card. Space, Esc's menu
 *   aside, or a click skips it.
 * - "intro": the chapter's title card, the soup waiting; Space or "Begin" plays.
 * - "playing": until the chapter's goal is reached.
 * - "spotlight": the goal is reached and the soup stops there: the camera closes in on
 *   what reached it, shows what happened and pulls back (see `view/spotlight.js`),
 *   for chapters with a `spotlight(soup)` that finds something to show. Its seconds
 *   run while the soup is paused (the game `updatesWhilePaused`); Space, Esc's menu
 *   aside, or a click skips to the closing card. One that `holds` ends on something to
 *   read: it waits there for a press, and a press before that skips to it.
 * - "complete": its closing card over the paused soup, after the spotlight if any; Space or "Keep hanging around" plays
 *   on, "Next chapter" starts the next one.
 * - "sandbox": playing on after the goal.
 * - "gameOver": the line is lost (the chapter's `isLost`), while playing or playing
 *   on, or the chapter's time is up before its goal (its `isTimeUp`, while playing:
 *   its own card, `lostCard`): a card over the paused soup, to try the chapter
 *   again from the start, or go back to the start screen.
 * - "menu": Esc from any of those pauses under a menu (and so does leaving the tab
 *   while playing or playing on: whoever comes back finds the soup waiting): resume, how to play, next chapter (once
 *   this one is complete), restart the chapter, choose another, the language, the
 *   look, the controls, save the recording, back to the start screen. Esc again
 *   goes back as things were, paused or not; "Resume" and Space play on.
 * - "controls": the keys and what they do, from the menu; Esc or Back return to it.
 * - "howTo": the chapter's title card again, from the menu's "How to play", for
 *   whoever forgot what to do; Esc, Space or Back return to the menu.
 * - "chapters": the chapters, as the look has them (`view/contents.js`: the book's
 *   contents, the vent's depth chart), completed ones ticked; every chapter open
 *   (for now, also a tool for testing). Esc and Back go back to where it was opened
 *   from, the menu or the start screen (closing the book).
 * - "languages": the language selector, each language named in itself; choosing
 *   one, Esc or Back go back to where it was opened from, the menu or the start
 *   screen.
 * - "themes": the look selector (`view/theme.js`), the same way.
 * - "replay": a recorded session playing back, entered from any state once the soup
 *   has loaded it (`replayStart`): no cards and no goals, only the soup; Esc leaves it
 *   for the start screen.
 *
 * While playing, a chapter whose soup has an observatory (its `observatory`) has a
 * button at the bottom right that opens and closes it, as O does; one whose soup has
 * a legend (its `legend`), a button at the bottom left, as L does.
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
    entity.spotlight = null
    const { tank, soup, founded = false, opening } = chapterOf(entity)
    // what the opening shows is found once the chapter's soup is there
    entity.opening = opening ? { time: 0, kind: null } : null
    entity.state = opening ? "opening" : "intro"
    api.notify("chapterStart", {
      soup: soup.key,
      tank,
      founded,
    })
    api.notify(opening ? "pause" : "resume")
    notePageInAddress(
      chapterOf(entity).key,
      chapters.map(({ key }) => key),
    )
  }

  /** Back to the start screen, with no soup behind it, and the address back to the root. */
  function titleOpen(entity, _, api) {
    entity.state = "title"
    entity.spotlight = null
    entity.opening = null
    api.notify("chapterLeave")
    notePageInAddress(
      "",
      chapters.map(({ key }) => key),
    )
  }

  /** Space or Play on the start screen: the book opens on chapter 1's title card. */
  function gameStart(entity, _, api) {
    start(entity, 0, api)
    turn(entity, { to: "intro", show: "intro" })
  }

  /** The chapters, from the start screen: the book opens on them. */
  function chaptersFromCover(entity) {
    entity.openedFrom = "title"
    turn(entity, { to: "chapters", show: "chapters" })
  }

  /**
   * Back to the start screen from the game: the book closes over the paused soup,
   * which goes once it is shut.
   */
  function closeBook(entity, _, api) {
    api.notify("pause")
    turn(entity, { closing: true, show: null })
  }

  /** The book has opened, or closed: where it was going. */
  function turned(entity, _, api) {
    const { closing, to } = entity.turning
    entity.turning = null
    if (closing) titleOpen(entity, _, api)
    else entity.state = to
  }

  /** Back from the chapters to where they were opened from: the cover closes over them. */
  function chaptersBack(entity) {
    if (entity.openedFrom === "title") {
      turn(entity, { closing: true, show: "chapters" })
    } else back(entity)
  }

  /** Retry after a game over: the chapter from the start, playing at once. */
  function retry(entity, _, api) {
    start(entity, entity.chapter, api)
    entity.opening = null
    entity.state = "playing"
    api.notify("resume")
  }

  /**
   * The opening's seconds, over the paused soup. Its subject is found once the
   * soup entity plays the chapter's soup, in its tank; with none, straight to the title card.
   */
  function openingUpdate(entity, dt, api) {
    if (!entity.opening.kind) {
      const soupEntity = api.getEntity("soup")
      const chapter = chapterOf(entity)
      // chapters 2–5 share a soup: the new one is there once its tank is too
      const ready =
        soupEntity.kind === chapter.soup.key &&
        soupEntity.tank === chapter.tank &&
        soupEntity.soup
      if (!ready) return
      const subject = chapter.opening(soupEntity)
      if (!subject) {
        closeOpening(entity, null, api)
        return
      }
      entity.opening = { ...subject, time: 0 }
    }
    entity.opening.time += dt
    if (entity.opening.time >= lengthOf(entity.opening)) {
      closeOpening(entity, null, api)
    }
  }

  function chaptersOpen(entity) {
    entity.openedFrom = entity.state
    entity.state = "chapters"
  }

  function languagesOpen(entity) {
    entity.openedFrom = entity.state
    entity.state = "languages"
  }

  function themesOpen(entity) {
    entity.openedFrom = entity.state
    entity.state = "themes"
  }

  /** Back from a selector to where it was opened from, the menu or the start screen. */
  function back(entity) {
    entity.state = entity.openedFrom ?? "menu"
  }

  return [
    scenes({
      title: () => coverCards(),
      intro: (game) =>
        storyCards(
          chapterOf(game),
          "intro",
          [BEGIN],
          numberOf(chapterOf(game), game.chapter),
        ),
      complete: (game) =>
        storyCards(
          chapterOf(game),
          "complete",
          hasNext(game) ? [STAY, NEXT_CHAPTER] : [STAY],
        ),
      menu: (game) =>
        menuCards(
          "menu",
          "menu.title",
          [
            RESUME,
            HOW_TO,
            ...(isDone(game) && hasNext(game) ? [NEXT_CHAPTER] : []),
            RESTART,
            CHOOSE,
            LANGUAGE,
            LOOK,
            CONTROLS,
            SAVE,
            TO_TITLE,
          ],
          { text: `${chapterOf(game).key}.goal` },
        ),
      gameOver: (game) =>
        gameOverCards(
          [RETRY, TO_TITLE],
          game.timeUp ? chapterOf(game).lostCard : undefined,
        ),
      controls: () => controlsCards([BACK]),
      howTo: (game) =>
        storyCards(
          chapterOf(game),
          "intro",
          [BACK],
          numberOf(chapterOf(game), game.chapter),
          "howTo",
        ),
      playing: (game) => panelButtons(chapterOf(game)),
      spotlight: () => [SKIP_SPOTLIGHT],
      opening: () => [SKIP_OPENING],
      sandbox: (game) => panelButtons(chapterOf(game)),
      turning: (game) => [
        ...(game.turning.show === "intro"
          ? storyCards(
              chapterOf(game),
              "intro",
              [BEGIN],
              numberOf(chapterOf(game), game.chapter),
            )
          : []),
        ...(game.turning.show === "chapters"
          ? contentsCards(chapters, game.completed)
          : []),
        SKIP_TURNING,
      ],
      chapters: (game) => contentsCards(chapters, game.completed),
      languages: () =>
        menuCards("languages", "languages.title", [
          ...LOCALES.map((locale) => ({
            id: `language-${locale}`,
            label: `languages.${locale}`,
            event: "languageSet",
            payload: locale,
          })),
          BACK,
        ]),
      themes: () =>
        menuCards("themes", "themes.title", [
          ...THEME_NAMES.map((name) => ({
            id: `theme-${name}`,
            label: `themes.${name}`,
            event: "themeChoose",
            payload: name,
          })),
          BACK,
        ]),
    }),
    // for every state without a handler of its own; the chapters completed are
    // read when the game is created, as they were left on the last visit
    (type) => ({
      ...type,
      replayStart,
      create(entity, payload, api) {
        entity.completed = completedChapters()
        type.create?.(entity, payload, api)
      },
    }),
    fsm({
      title: {
        pauseToggle: gameStart,
        gameStart,
        chaptersOpen: chaptersFromCover,
        languagesOpen,
        themesOpen,
        gameQuit() {
          globalThis.close?.()
        },
      },
      opening: {
        update: openingUpdate,
        pauseToggle: closeOpening,
        openingSkip: closeOpening,
        menuOpen,
      },
      intro: {
        pauseToggle: play("playing"),
        begin: play("playing"),
        menuOpen,
      },
      playing: {
        tick(entity, _, api) {
          const { soup } = api.getEntity("soup")
          if (!soup) return
          const chapter = chapterOf(entity)
          if (chapter.isLost?.(soup)) api.notify("lineLost")
          else if (chapter.isComplete(soup)) api.notify("chapterComplete")
          else if (chapter.isTimeUp?.(soup)) api.notify("timeUp")
        },

        chapterComplete(entity, _, api) {
          api.notify("pause")
          completed(entity)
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
        timeUp,
        menuOpen,
        visibilityChange: menuOnLeave,
      },
      spotlight: {
        update(entity, dt) {
          entity.spotlight.time += dt
          if (!entity.spotlight.holds && isOver(entity.spotlight))
            closeSpotlight(entity)
        },
        pauseToggle: skipSpotlight,
        spotlightSkip: skipSpotlight,
        menuOpen,
      },
      complete: {
        pauseToggle: play("sandbox"),
        playingContinue: play("sandbox"),
        chapterNext(entity, _, api) {
          start(entity, entity.chapter + 1, api)
        },
        menuOpen,
      },
      sandbox: {
        tick(entity, _, api) {
          const { soup } = api.getEntity("soup")
          if (soup && chapterOf(entity).isLost?.(soup)) api.notify("lineLost")
        },
        lineLost: gameOver,
        menuOpen,
        visibilityChange: menuOnLeave,
      },
      gameOver: {
        pauseToggle: retry,
        retry,
        titleOpen: closeBook,
      },
      menu: {
        pauseToggle: gameResume,
        menuOpen: menuClose,
        gameResume,
        chapterNext(entity, _, api) {
          start(entity, entity.chapter + 1, api)
        },
        chapterRestart(entity, _, api) {
          start(entity, entity.chapter, api)
        },
        chaptersOpen,
        languagesOpen,
        themesOpen,
        controlsOpen(entity) {
          entity.state = "controls"
        },
        howToOpen(entity) {
          entity.state = "howTo"
        },
        titleOpen: closeBook,
      },
      turning: {
        update(entity, dt, api) {
          entity.turning.time += dt
          if (entity.turning.time >= turningLength()) turned(entity, null, api)
        },
        pauseToggle: turned,
        turningSkip: turned,
      },
      controls: {
        menuOpen: menuReturn,
        back: menuReturn,
      },
      howTo: {
        menuOpen: menuReturn,
        back: menuReturn,
        pauseToggle: menuReturn,
      },
      chapters: {
        menuOpen: chaptersBack,
        back: chaptersBack,
        chapterPlay(entity, number, api) {
          start(entity, number, api)
        },
      },
      languages: {
        menuOpen: back,
        back,
        languageSet(entity, locale, api) {
          api.notify("#i18n:localeChange", locale)
          back(entity)
        },
      },
      themes: {
        menuOpen: back,
        back,
        themeChoose(entity, name) {
          themeSet(name)
          entity.backgroundColor = theme.drop.waterEdge
          back(entity)
        },
      },
      replay: {
        replayStart,
        menuOpen(entity, _, api) {
          api.notify("replayStop")
          titleOpen(entity, _, api)
        },
      },
    }),
  ]
}

/**
 * The book starts turning: opening onto `to` (a state), or `closing` back onto the
 * cover; `show` is what its pages show meanwhile, the intro card or the chapters.
 */
function turn(entity, { to = null, show, closing = false }) {
  entity.turning = { time: 0, closing, to, show }
  entity.state = "turning"
}

/** The chapters completed, from the last visit, by number from 0. */
function completedChapters() {
  const kept = readJSON(COMPLETED_KEY, [])
  return Array.isArray(kept) ? kept : []
}

/** The chapter being played is complete: kept, for the chapters' ticks. */
function completed(entity) {
  if (entity.completed.includes(entity.chapter)) return
  entity.completed = [...entity.completed, entity.chapter].toSorted()
  writeJSON(COMPLETED_KEY, entity.completed)
}

/**
 * The start screen: a card that leaves the plate clear for the look's cover, drawn
 * behind it (`view/stage.js`); the cover's buttons, pressable where it draws them;
 * the look's button at the bottom right, and Quit at the bottom left where the game
 * can close itself.
 */
function coverCards() {
  const card = { ...CARD, id: "title", cover: true }
  const places = coverButtonPlaces()
  const buttons = [PLAY, CHOOSE, LANGUAGE].map((button, index) => {
    const { x, y, width, height } = places[index]
    return {
      type: "CoverButton",
      ...button,
      layer: CARD.layer + 1,
      position: [x, 0, TANK[1] - y],
      size: [width, 0, height],
      collisions: PRESSABLE,
    }
  })
  const { width, height, margin } = PANEL_BUTTON
  const corner = (button, x) => ({
    type: "CardButton",
    ...button,
    layer: CARD.layer + 1,
    position: [x, 0, margin + height / 2],
    size: [width, 0, height],
    collisions: PRESSABLE,
  })
  return [
    card,
    ...buttons,
    corner(LOOK, TANK[0] - margin - width / 2),
    ...(canQuit() ? [corner(QUIT, margin + width / 2)] : []),
  ]
}

/**
 * The chapters, as the look has them (`view/contents.js`): the page or the chart,
 * each chapter an entry to play it, ticked once `completed`, and Back.
 */
function contentsCards(chapters, completed) {
  const { entries, back } = contentsPlaces(chapters.length)
  const reached = chapters.findIndex((_, index) => !completed.includes(index))
  const card = {
    ...CARD,
    id: "chapters",
    contents: true,
    count: chapters.length,
    reached: reached < 0 ? chapters.length : reached,
  }
  const place = ({ x, y, width, height }) => ({
    layer: CARD.layer + 1,
    position: [x, 0, TANK[1] - y],
    size: [width, 0, height],
    collisions: PRESSABLE,
  })
  return [
    card,
    ...chapters.map(({ key, number }, index) => ({
      type: "ContentsEntry",
      id: `play-${key}`,
      label: `${key}.intro.title`, // its number is beside it
      event: "chapterPlay",
      payload: index,
      number: number ?? index + 1,
      done: completed.includes(index),
      reached: index === reached,
      ...place(entries[index]),
    })),
    { type: "CardButton", ...BACK, ...place(back) },
  ]
}

/**
 * A chapter's number as the player reads it: its place, counted from 1, unless it
 * says otherwise, as one does when chapters before it are still to be built.
 */
export function numberOf({ number }, index) {
  return number ?? index + 1
}

/** A press during a spotlight: on to the closing card, or first to the end of one that `holds`. */
function skipSpotlight(entity) {
  const { spotlight } = entity
  if (spotlight.holds && !isOver(spotlight))
    spotlight.time = lengthOf(spotlight)
  else closeSpotlight(entity)
}

function isOver(spotlight) {
  return spotlight.time >= lengthOf(spotlight)
}

/** The spotlight is over, or skipped: the closing card, over the paused soup. */
function closeSpotlight(entity) {
  entity.state = "complete"
  entity.spotlight = null
}

/**
 * The opening is over, or skipped, or has nothing to show: the title card, which
 * holds the soup itself, so the soup is no longer paused.
 */
function closeOpening(entity, _, api) {
  entity.state = "intro"
  entity.opening = null
  api.notify("resume")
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
  event: "spotlightSkip",
  position: CARD.position,
  layer: CARD.layer,
  collisions: CARD.collisions,
}
const SKIP_OPENING = {
  ...SKIP_SPOTLIGHT,
  id: "skip-opening",
  event: "openingSkip",
}
const PLAY = { id: "play", label: "title.play", event: "gameStart" }
const QUIT = { id: "quit", label: "title.quit", event: "gameQuit" }
const TO_TITLE = { id: "to-title", label: "menu.toTitle", event: "titleOpen" }
const RETRY = { id: "retry", label: "gameOver.retry", event: "retry" }
const GAME_OVER_HEIGHT = 230
const BEGIN = { id: "begin", label: "story.begin", event: "begin" }
const STAY = {
  id: "stay",
  label: "story.stay",
  event: "playingContinue",
}
const NEXT_CHAPTER = {
  id: "next-chapter",
  label: "story.nextChapter",
  event: "chapterNext",
}
// the states where the soup runs
const PLAYING = ["playing", "sandbox"]
const RESUME = { id: "resume", label: "menu.resume", event: "gameResume" }
const HOW_TO = { id: "how-to", label: "menu.howTo", event: "howToOpen" }
const RESTART = {
  id: "restart",
  label: "menu.restart",
  event: "chapterRestart",
}
const CHOOSE = {
  id: "choose",
  label: "menu.chapters",
  event: "chaptersOpen",
}
const SAVE = {
  id: "save-recording",
  label: "menu.saveRecording",
  event: "recordingSave",
}
const LANGUAGE = {
  id: "language",
  label: "menu.language",
  event: "languagesOpen",
}
const LOOK = { id: "look", label: "menu.look", event: "themesOpen" }
const BACK = { id: "back", label: "menu.back", event: "back" }
const CONTROLS = {
  id: "controls",
  label: "menu.controls",
  event: "controlsOpen",
}
const CONTROLS_HEIGHT = 312
// a click anywhere skips the opening or the closing of the book
const SKIP_TURNING = {
  ...SKIP_SPOTLIGHT,
  id: "skip-turning",
  event: "turningSkip",
  layer: CARD.layer + 3,
}
const COMPLETED_KEY = "thread-of-life-completed"
const RELEASE_WIDTH = 140 // "Cambia cellula" needs more than the panels' buttons
const PRESSABLE = {
  hitbox: { shape: "rectangle" },
  touch: { shape: "rectangle" },
}

/**
 * The buttons that open and close the soup's panels: the observatory at the bottom
 * right, the legend at the bottom left, for a soup that has them; between them, for
 * a soup with a cell to steer (`release`), the button that lets the cell go, shown
 * only while the soup says it can (`SoupButton`).
 */
function panelButtons({ soup }) {
  const { width, height, margin } = PANEL_BUTTON
  const button = (id, label, event, x, wide = width, type = "CardButton") => ({
    type,
    id,
    label,
    event,
    layer: 2,
    position: [x, 0, margin + height / 2],
    size: [wide, 0, height],
    collisions: {
      hitbox: { shape: "rectangle" },
      touch: { shape: "rectangle" },
    },
  })
  return [
    ...(soup.observatory
      ? [
          button(
            "observatory-button",
            "observatory.button",
            "observatoryToggle",
            TANK[0] - margin - width / 2,
          ),
        ]
      : []),
    ...(soup.release
      ? [
          button(
            "release-button",
            "release.button",
            "cellRelease",
            TANK[0] / 2,
            RELEASE_WIDTH,
            "SoupButton",
          ),
        ]
      : []),
    ...(soup.legend
      ? [
          button(
            "legend-button",
            "legend.button",
            "legendToggle",
            margin + width / 2,
          ),
        ]
      : []),
  ]
}

/**
 * A chapter's title or closing card, with its buttons side by side; a title card
 * also has the chapter's `number`, counted from 1, and its goal. It is `heights`
 * tall, or taller if its text, in this language and the player's fonts, needs it.
 * `id` is the state it is shown in, when not `which`.
 */
export function storyCards(
  { key, heights },
  which,
  buttons,
  number,
  id = which,
) {
  const text = `${key}.${which}.text`
  const goal = number && `${key}.${which}.goal`
  const needed = storyCardHeight({
    text: t(text),
    goal: goal && t(goal),
    intro: Boolean(number),
  })
  const card = {
    ...CARD,
    id,
    title: `${key}.${which}.title`,
    text,
    size: [CARD_WIDTH, Math.max(heights[which], needed)],
    ...(number && { number, goal }),
  }
  return [card, ...cardButtons(card, buttons, "CardButton")]
}

/**
 * The game over card: what happened, and its buttons side by side. A chapter whose
 * time can run out says so in its own card (its `lostCard`, a catalogue key with a
 * `title` and a `text`).
 */
function gameOverCards(buttons, keys = "gameOver") {
  const card = {
    ...CARD,
    id: "gameOver",
    title: `${keys}.title`,
    text: `${keys}.text`,
    size: [
      CARD_WIDTH,
      Math.max(GAME_OVER_HEIGHT, storyCardHeight({ text: t(`${keys}.text`) })),
    ],
  }
  return [card, ...cardButtons(card, buttons, "CardButton")]
}

/**
 * A menu: a title, a line of `text` if given (the pause menu's is the chapter's
 * goal, for whoever forgot it), and its buttons stacked.
 */
function menuCards(id, title, buttons, { text } = {}) {
  const card = {
    ...CARD,
    id,
    title,
    stack: true,
    text,
    size: [CARD_WIDTH, menuHeight(buttons.length, text ? 1 : 0)],
    buttonSize: [CARD_WIDTH, MENU_BUTTON.height],
    gap: MENU_BUTTON.gap,
  }
  return [card, ...cardButtons(card, buttons, "CardButton")]
}

/** The keys and what they do, from the menu, with a button back to it. */
function controlsCards(buttons) {
  const card = {
    ...CARD,
    id: "controls",
    title: "controls.title",
    text: "controls.text",
    size: [CARD_WIDTH, CONTROLS_HEIGHT],
  }
  return [card, ...cardButtons(card, buttons, "CardButton")]
}

/** Back to the menu, from the controls. */
function menuReturn(entity) {
  entity.state = "menu"
}

/**
 * The line is lost, or the chapter's time is up without its goal (`timeUp`): the
 * game over card, over the paused soup.
 */
function gameOver(entity, _, api) {
  entity.state = "gameOver"
  entity.timeUp = false
  api.notify("pause")
}

function timeUp(entity, payload, api) {
  gameOver(entity, payload, api)
  entity.timeUp = true
}

/** A handler that moves the game to a playing state and lets the soup run. */
function play(state) {
  return (entity, _, api) => {
    entity.state = state
    api.notify("resume")
  }
}

/** Esc: the menu, over the paused soup, remembering where the game was. */
function menuOpen(entity, _, api) {
  entity.returnTo = entity.state
  entity.wasPaused = entity.paused
  entity.state = "menu"
  api.notify("pause")
}

/**
 * The tab was left while playing: the menu, as Esc would, so whoever comes back finds
 * the soup waiting rather than running on under their eyes before they have looked.
 */
function menuOnLeave(entity, visibility, api) {
  if (visibility === "hidden") menuOpen(entity, null, api)
}

/** Esc: back from the menu to where the game was, running again if it was running. */
function menuClose(entity, _, api) {
  entity.state = entity.returnTo
  if (!entity.wasPaused) api.notify("resume")
}

/**
 * "Resume" or Space: back from the menu, and the soup runs, even if it was paused
 * before (by the player, or by leaving the tab): a button that says Resume and
 * leaves the soup still looks stuck to whoever does not know Space. Not under a
 * card or during a spotlight, which hold the soup themselves.
 */
function gameResume(entity, _, api) {
  entity.state = entity.returnTo
  if (PLAYING.includes(entity.state)) api.notify("resume")
  else if (!entity.wasPaused) api.notify("resume")
}
