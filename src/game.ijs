import {
  controlTypes,
  createControlEntities,
} from "@inglorious/engine/behaviors/input/controls.js"
import { hover } from "@inglorious/engine/behaviors/input/hover.js"
import {
  createMouseEntity,
  mouse,
} from "@inglorious/engine/behaviors/input/mouse.js"
import {
  createTouchEntity,
  touch,
} from "@inglorious/engine/behaviors/input/touch.js"
import { countInAddress } from "@inglorious/engine/core/address.js"
import { ticks } from "@inglorious/engine/systems/ticks.js"
import { renderSystemCursor } from "@inglorious/renderer-2d/debug/mouse.js"

import { chapter1 } from "./chapters/chapter-1/chapter.ijs"
import { chapter2 } from "./chapters/chapter-2/chapter.ijs"
import { chapter3 } from "./chapters/chapter-3/chapter.ijs"
import { chapter4 } from "./chapters/chapter-4/chapter.ijs"
import { chapter5 } from "./chapters/chapter-5/chapter.ijs"
import { chapter6 } from "./chapters/chapter-6/chapter.ijs"
import { chapter7 } from "./chapters/chapter-7/chapter.ijs"
import { chapter8 } from "./chapters/chapter-8/chapter.ijs"
import { chapter9 } from "./chapters/chapter-9/chapter.ijs"
import { chapter10 } from "./chapters/chapter-10/chapter.ijs"
import { I18n } from "./i18n.js"
import { WORLD_PARAMETERS } from "./sim/parameters.js"
import { brushType } from "./types/brush.ijs"
import { gameControls } from "./types/game-controls.ijs"
import { hud } from "./types/hud.ijs"
import { soupType, START_SEED, startTank } from "./types/soup.ijs"
import { startChapter, story } from "./types/story.ijs"
import {
  CardButton,
  renderCard,
  showsSystemCursor,
  SoupButton,
  Veil,
} from "./view/card-view.js"
import { ContentsEntry } from "./view/contents.js"
import { Stage, STAGE_ENTITY } from "./view/stage.js"
import { theme } from "./view/theme.js"

const { width: WIDTH, depth: DEPTH, ticksPerSecond } = WORLD_PARAMETERS
const MARGIN = 20
const GRAPH_WIDTH = 200 // the population graph, with its margin
// The most turns of the soup in one frame: 16× takes 8 at 60 frames a second. A
// machine that cannot keep up slows the soup down rather than piling up turns, each
// frame longer than the last, until the brush lags far behind the pointer.
const MAX_TICKS_PER_FRAME = 16

// The chapters, in order, from chapter 1: its own soup of bricks, then chapter 2's
// soup in different tanks, then the cells' (chapters 6 and 7, a soup each; chapter 8 in chapter 7's).
export const CHAPTERS = [
  chapter1,
  chapter2,
  chapter3,
  chapter4,
  chapter5,
  chapter6,
  chapter7,
  chapter8,
  chapter9,
  chapter10,
]
// The simulations the chapters play, by key.
const SOUPS = Object.fromEntries(CHAPTERS.map(({ soup }) => [soup.key, soup]))
// The chapter in the address, or -1 for the start screen, which has no soup.
const CHAPTER = startChapter(CHAPTERS)
const FIRST = CHAPTERS[Math.max(CHAPTER, 0)]
// `?debug=1`: the HUD adds the tank, seed, tick, timings and every key
const DEBUG = countInAddress("debug", 0) > 0

export default {
  // The world's clock: it turns the soup 30 times a second, carrying leftover time
  // from frame to frame, as many times a frame as the time scale asks for.
  systems: [ticks({ fps: ticksPerSecond, maxPerFrame: MAX_TICKS_PER_FRAME })],

  types: {
    ...controlTypes(),
    // the engine finds what the pointer is over and presses it; the cursor is the
    // system's own on cards, over anything to press (a hand) and over an open
    // panel, and hidden elsewhere while playing, when the brush's ring is the pointer
    Mouse: [{ render: renderCursor }, mouse(), hover()],
    Touch: touch(),
    I18n,
    Game: [gameControls, ...story(CHAPTERS)],
    Card: { render: renderCard },
    CardButton,
    SoupButton,
    // the cover's buttons, drawn by the stage (`view/stage.js`), pressed here
    CoverButton: Veil,
    ContentsEntry,
    Veil,
    Stage,
    Soup: soupType(SOUPS),
    Brush: brushType(),
    Hud: hud(CHAPTERS),
  },

  entities: {
    ...createControlEntities({
      Space: "pauseToggle",
      ArrowRight: "speedUp",
      ArrowLeft: "slowDown",
      KeyT: "tankNext",
      KeyN: "seedNext",
      KeyR: "recordingSave",
      KeyO: "observatoryToggle",
      KeyC: "cellRelease",
      KeyL: "legendToggle",
      Escape: "menuOpen",
    }),

    mouse: createMouseEntity(),
    touch: createTouchEntity(),
    i18n: { type: "I18n" },

    game: {
      type: "Game",
      devMode: false,
      size: v(WIDTH, DEPTH),
      backgroundColor: theme.drop.waterEdge,
      timeScale: 1,
      state: CHAPTER >= 0 ? "intro" : "title",
      chapter: Math.max(CHAPTER, 0), // the number of the chapter being played
      spotlight: null, // what the camera closes in on once the goal is reached
      opening: null, // what a chapter shows before its title card, while it does
      turning: null, // the book opening or closing, while it does
      completed: [], // the chapters completed, by number from 0, read on `create`
      updatesWhilePaused: true, // the spotlight's and the opening's seconds run over the paused soup
    },

    soup: {
      type: "Soup",
      position: v(0, 0, 0),
      kind: CHAPTER >= 0 ? FIRST.soup.key : null, // none on the start screen
      founded: FIRST.founded ?? false,
      founder: null, // chapter 1's finished strand, once built
      tank: startTank(FIRST.soup.tanks, FIRST.tank),
      seed: START_SEED,
      strokes: [],
      hand: null, // what a soup steered by hand takes this tick (chapter 7's)
      observatory: false, // whether the panel of the line's traits is open
      legend: false, // whether the panel saying what things are is open
      pausedForPanel: false, // whether the legend or the observatory paused it
      msPerTick: 0,
      releasable: false, // whether the player may let their cell go now (chapter 7)
    },

    // the look's start screen and the way into the game, behind the plate
    stage: STAGE_ENTITY,

    brush: {
      type: "Brush",
      pointer: null,
      dragging: false,
      strokes: [],
      presses: [],
      release: false,
    },

    hud: {
      type: "Hud",
      position: v(MARGIN, 0, DEPTH - MARGIN),
      layer: 1,
      size: 16,
      lineHeight: 22,
      debug: DEBUG,
      // wraps short of the population graph at the top right
      maxWidth: WIDTH - 2 * MARGIN - GRAPH_WIDTH,
      fps: 60,
      ticksPerFrame: 0,
      ticksSinceUpdate: 0,
    },
  },
}

/** The system's cursor where it shows (`showsSystemCursor`); none elsewhere while playing, the brush is the pointer. */
function renderCursor(entity, ctx, api) {
  if (showsSystemCursor(api)) {
    renderSystemCursor(entity, ctx)
    return
  }
  const style = ctx.canvas?.style
  if (style && style.cursor !== "none") style.cursor = "none"
}
