import { createGame } from "@inglorious/engine/test.js"
import { sample } from "@inglorious/utils/data-structures/field.js"
import { createRng } from "@inglorious/utils/math/rng.js"
import { v } from "@inglorious/utils/v.js"
import { beforeEach, describe, expect, test } from "vitest"

import { chapter2 } from "@/chapters/chapter-2/chapter.ijs"
import { GENOME_LENGTH } from "@/chapters/chapter-2/sim/genome.js"
import { DEFAULT_PARAMETERS } from "@/chapters/chapter-2/sim/parameters.js"
import { addCell, divide } from "@/chapters/chapter-2/sim/protocells.js"
import { addAgent } from "@/chapters/chapter-2/sim/replicators.js"
import { createSoup } from "@/chapters/chapter-2/sim/soup.js"
import { TANKS } from "@/chapters/chapter-2/sim/tanks.js"
import { chapter3, deadSources } from "@/chapters/chapter-3/chapter.ijs"
import { chapter4 } from "@/chapters/chapter-4/chapter.ijs"
import { chapter5 } from "@/chapters/chapter-5/chapter.ijs"
import gameConfig, { CHAPTERS } from "@/game.ijs"
import { isFading } from "@/sim/environment.js"
import { hudText } from "@/types/hud.ijs"
import { SPOTLIGHT_LENGTH } from "@/view/spotlight.js"
import { toTank } from "@/view/world-view.js"

const { ticksPerSecond } = DEFAULT_PARAMETERS

describe("game", () => {
  let game

  beforeEach(() => {
    game = atChapterOne()
    game.press("Space") // past the title card
  })

  test("the soup turns at a fixed rate", () => {
    game.advance(2)

    const { tick } = game.entity("soup").soup
    game.check(
      Math.abs(tick - 2 * ticksPerSecond) <= 1,
      `about ${2 * ticksPerSecond} ticks in two seconds, got ${tick}`,
    )
  })

  test("speeding up runs more ticks in the same time", () => {
    game.press("ArrowRight")
    const before = game.entity("soup").soup.tick
    game.advance(1)

    const tick = game.entity("soup").soup.tick - before
    game.check(
      Math.abs(tick - 4 * ticksPerSecond) <= 4,
      `about four times as many ticks, got ${tick}`,
    )
  })

  test("speed stays between 1x and 16x", () => {
    game.press("ArrowLeft")
    game.check(game.entity("game").timeScale === 1, "no slower than 1x")

    game.press("ArrowRight").press("ArrowRight").press("ArrowRight")
    game.check(game.entity("game").timeScale === 16, "no faster than 16x")
  })

  test("pausing stops the soup", () => {
    game.press("Space")
    const paused = game.entity("soup").soup.tick
    game.advance(1)

    game.check(
      game.entity("soup").soup.tick === paused,
      "no ticks while paused",
    )

    game.press("Space")
    game.advance(1)

    game.check(
      game.entity("soup").soup.tick > 0,
      "and it turns again on resume",
    )
  })

  test("dragging the mouse pushes the water along", () => {
    // the press reaches the soup as `scenePress`, which the mouse sends on
    game.notify("mouseDown", v(300, 0, 300)).step()
    for (let x = 310; x <= 500; x += 10) game.notify("mouseMove", v(x, 0, 300))
    game.notify("mouseUp", v(500, 0, 300)).advance(0.2)

    // chapter 2's tank is drawn zoomed in: the middle of the drag, in its units
    const { soup } = game.entity("soup")
    const [x, , z] = toTank(soup.params, v(400, 0, 300))
    game.check(
      sample(soup.fields.u, soup.grid, x, z) > 1,
      "the current flows the way the mouse went",
    )
  })

  test("moving the mouse without pressing only moves the brush", () => {
    for (let x = 310; x <= 500; x += 10) game.notify("mouseMove", v(x, 0, 300))
    game.advance(0.2)

    const { soup } = game.entity("soup")
    const { pointer } = game.entity("brush")
    game.check(pointer[0] === 500, "the brush follows the mouse")
    game.check(
      Math.abs(sample(soup.fields.u, soup.grid, 400, 300)) < 1,
      "and the water is left alone",
    )
  })

  test("a finger drags the water too", () => {
    game.notify("touchStart", { index: 0, position: v(400, 0, 200) }).step()
    for (let z = 210; z <= 400; z += 10) {
      game.notify("touchMove", { index: 0, position: v(400, 0, z) })
    }
    game.notify("touchEnd", { index: 0 }).advance(0.2)

    const { soup } = game.entity("soup")
    const { pointer } = game.entity("brush")
    const [x, , z] = toTank(soup.params, v(400, 0, 300))
    game.check(
      sample(soup.fields.v, soup.grid, x, z) > 1,
      "the current flows the way the finger went",
    )
    game.check(pointer === null, "and the brush goes when the finger lifts")
  })

  test("a finger resting on a card puts the pointer there, for the glossary", () => {
    const fresh = atChapterOne() // on the title card
    fresh.notify("touchStart", { index: 0, position: v(300, 0, 300) }).step()
    fresh.check(
      fresh.entity("brush").pointer[0] === 300,
      "the pointer is where the finger is",
    )
    fresh.notify("touchEnd", { index: 0 }).step()
    fresh.check(
      fresh.entity("brush").pointer === null,
      "and goes when it lifts",
    )
  })

  test("dragging while paused stores nothing up for later", () => {
    game.press("Space")
    // the press reaches the soup as `scenePress`, which the mouse sends on
    game.notify("mouseDown", v(300, 0, 300)).step()
    for (let x = 310; x <= 500; x += 10) game.notify("mouseMove", v(x, 0, 300))
    game.notify("mouseUp", v(500, 0, 300))
    game.press("Space").advance(0.2)

    const { soup } = game.entity("soup")
    game.check(
      Math.abs(sample(soup.fields.u, soup.grid, 400, 300)) < 1,
      "resuming does not release the strokes",
    )
  })

  test("N starts again with the next seed, T with the next tank", () => {
    game.advance(1)
    game.press("KeyN")

    let soup = game.entity("soup")
    game.check(soup.seed === 2, `seed 2, got ${soup.seed}`)
    game.check(soup.soup.seed === 2 && soup.soup.tick < 5, "a fresh soup")

    game.press("KeyT")
    soup = game.entity("soup")
    game.check(soup.tank !== "by-hand", `another tank, got ${soup.tank}`)
    game.check(soup.soup.tick < 5, "a fresh soup again")
  })

  test("the chapter opens on a title card, with the soup waiting", () => {
    const fresh = atChapterOne()
    fresh.advance(1)

    fresh.check(
      fresh.entity("game").state === "intro",
      "it starts on the intro",
    )
    fresh.check(Boolean(fresh.entity("intro")), "with its title card")
    fresh.check(fresh.entity("soup").soup.tick === 0, "and the soup still")

    fresh.press("Space").advance(1)
    fresh.check(fresh.entity("game").state === "playing", "Space starts it")
    fresh.check(!fresh.entity("intro"), "the card goes")
    fresh.check(fresh.entity("soup").soup.tick > 20, "the soup turns")
  })

  test("reaching the goal completes the chapter, then play goes on", () => {
    reachGoal(game)
    game.advance(0.4)
    const tick = game.entity("soup").soup.tick

    game.check(
      game.entity("game").state === "complete",
      "the chapter is complete",
    )
    game.check(Boolean(game.entity("complete")), "with its card")
    game.advance(1)
    game.check(game.entity("soup").soup.tick === tick, "and the soup waits")

    game.press("Space").advance(1)
    game.check(game.entity("game").state === "sandbox", "Space plays on")
    game.check(game.entity("soup").soup.tick > tick, "the soup turns again")
  })

  test("in chapter 4 the goal is shown first: the camera closes in on the division, then the card", () => {
    const fresh = atChapter("chapter-4")
    fresh.press("Space").advance(0.1)
    divideInSoup(fresh.entity("soup").soup)

    fresh.notify("chapterComplete").advance(0.1)
    const tick = fresh.entity("soup").soup.tick
    fresh.check(
      fresh.entity("game").state === "spotlight",
      "the spotlight comes first",
    )
    fresh.check(
      fresh.entity("game").spotlight?.kind === "division",
      "on the division",
    )
    fresh.check(
      hudText(CHAPTERS, fresh.entity("hud"), {
        getEntity: (id) => fresh.entity(id),
      }) === "",
      "with nothing over it",
    )

    fresh.advance(SPOTLIGHT_LENGTH / 2)
    fresh.check(
      fresh.entity("game").state === "spotlight",
      "it lasts a few seconds",
    )
    fresh.check(fresh.entity("soup").soup.tick === tick, "the soup holds still")

    fresh.advance(SPOTLIGHT_LENGTH / 2 + 0.2)
    fresh.check(fresh.entity("game").state === "complete", "then the card")
    fresh.check(!fresh.entity("game").spotlight, "and the spotlight is over")
  })

  test("Space or a click skips the spotlight", () => {
    for (const skip of [
      (fresh) => fresh.press("Space"),
      (fresh) => {
        fresh.notify("mouseDown", v(50, 0, 50))
        fresh.notify("mouseUp", v(50, 0, 50))
      },
    ]) {
      const fresh = atChapter("chapter-4")
      fresh.press("Space").advance(0.1)
      divideInSoup(fresh.entity("soup").soup)
      fresh.notify("chapterComplete").advance(0.1)

      skip(fresh)
      fresh.advance(0.1)
      fresh.check(fresh.entity("game").state === "complete", "the card at once")
    }
  })

  test("while a card is up, only its button goes on", () => {
    const fresh = atChapterOne()
    fresh.advance(0.1)
    const onIt = v(...fresh.entity("begin").position)

    fresh.notify("mouseDown", v(50, 0, 50))
    fresh.notify("mouseUp", v(50, 0, 50))
    fresh.advance(0.5)
    fresh.check(
      fresh.entity("game").state === "intro",
      "a click elsewhere does nothing",
    )
    fresh.check(!fresh.entity("brush").dragging, "and does not grab the water")

    fresh.notify("mouseDown", onIt)
    fresh.notify("mouseUp", onIt)
    fresh.advance(0.5)
    fresh.check(
      fresh.entity("game").state === "playing",
      "the button starts the chapter",
    )
    fresh.check(!fresh.entity("begin"), "and goes with its card")
  })

  test("the pointer turns into a hand over a card's button", () => {
    const fresh = atChapterOne()
    fresh.advance(0.1)

    fresh.notify("mouseMove", v(...fresh.entity("begin").position))
    fresh.advance(0.1)
    fresh.check(fresh.entity("mouse").cursor === "hand", "a hand on the button")

    fresh.notify("mouseMove", v(50, 0, 50))
    fresh.advance(0.1)
    fresh.check(fresh.entity("mouse").cursor === "arrow", "an arrow elsewhere")
  })

  test("a finger on the button starts the chapter too", () => {
    const fresh = atChapterOne()
    fresh.advance(0.1)

    fresh.notify("touchStart", { index: 0, position: v(50, 0, 50) })
    fresh.notify("touchEnd", { index: 0 })
    fresh.advance(0.5)
    fresh.check(fresh.entity("game").state === "intro", "not elsewhere")

    const onIt = v(...fresh.entity("begin").position)
    fresh.notify("touchStart", { index: 0, position: onIt })
    fresh.notify("touchEnd", { index: 0 })
    fresh.advance(0.5)
    fresh.check(fresh.entity("game").state === "playing", "on the button")
  })

  test("chapter 1 leads to chapter 2, switching soups", () => {
    const fresh = createGame(gameConfig)
    fresh.advance(0.1)
    fresh.press("Space").advance(0.1)
    fresh.check(
      Boolean(fresh.entity("soup").soup.strands),
      "chapter 1 plays bricks",
    )
    fresh.press("Space").advance(0.1) // skips the opening, to the intro
    fresh.press("Space").advance(1)
    fresh.check(fresh.entity("soup").soup.tick > 20, "and turns")

    reachGoal(fresh)
    pressButton(fresh, "next-chapter")
    fresh.check(fresh.entity("game").chapter === 1, "chapter 2")
    const { kind, tank, soup } = fresh.entity("soup")
    fresh.check(kind === "chapter-2" && tank === "by-hand", "in its soup")
    fresh.check(
      Boolean(soup.agents) && soup.tick === 0,
      "fresh, with replicators",
    )
  })

  test("chapter 2 plays by hand, and is won at 100 replicators", () => {
    game.check(game.entity("soup").tank === "by-hand", "in the by-hand tank")

    const few = createSoup({ seed: 1, parameters: TANKS["by-hand"] })
    const many = createSoup({
      seed: 1,
      parameters: { ...TANKS["by-hand"], initialAgents: 100 },
    })
    game.check(
      !chapter2.isComplete(few) && chapter2.isComplete(many),
      "at 100 replicators",
    )
  })

  test("from the closing card, the next chapter starts on its title card", () => {
    game.advance(1)
    reachGoal(game)
    game.check(Boolean(game.entity("next-chapter")), "a button for it")

    pressButton(game, "next-chapter")
    game.check(game.entity("game").chapter === 2, "chapter 3")
    game.check(game.entity("game").state === "opening", "on its opening")
    game.advance(0.1)
    game.check(
      game.entity("game").opening.kind === "countdown",
      "its source counting down",
    )
    game.press("Space")
    game.check(game.entity("game").state === "intro", "then its title card")
    game.check(
      game.entity("intro").title === "chapter-3.intro.title",
      "its own card",
    )
    const { tank, soup } = game.entity("soup")
    game.check(tank === "migration", "in its own tank")
    game.check(soup.tick === 0, "with a fresh soup, waiting")

    game.press("Space").advance(0.1)
    reachGoal(game)
    pressButton(game, "next-chapter")
    game.check(game.entity("game").chapter === 3, "chapter 4")
    game.check(game.entity("soup").tank === "membranes", "with lipids")
    game.advance(0.1)
    game.check(
      game.entity("game").opening?.kind === "countdown",
      "its source counting down",
    )
    game.press("Space") // skips it

    game.press("Space").advance(0.1)
    reachGoal(game)
    pressButton(game, "next-chapter")
    game.check(game.entity("game").chapter === 4, "chapter 5")
    game.check(game.entity("soup").tank === "parasites", "with parasites")
    game.advance(0.1)
    game.check(
      game.entity("game").opening?.kind === "parasite",
      "opening on a parasite's birth",
    )
    game.press("Space") // skips it

    game.press("Space").advance(0.1)
    reachGoal(game)
    pressButton(game, "next-chapter")
    game.check(game.entity("game").chapter === 5, "chapter 6, the cells'")
    game.check(game.entity("soup").kind === "chapter-6", "with its own soup")
    game.check(
      game.entity("game").state === "opening",
      "opening on its founder",
    )
    game.advance(0.1)
    game.check(
      game.entity("game").opening.kind === "chromosome",
      "a chromosome",
    )
    for (let second = 0; second < 8; second++) game.advance(1)
    game.check(game.entity("game").state === "intro", "then its title card")

    game.press("Space").advance(0.1)
    reachGoal(game)
    pressButton(game, "next-chapter")
    game.check(game.entity("game").chapter === 6, "chapter 7")
    game.check(game.entity("soup").kind === "chapter-7", "with its own soup")
    game.advance(0.1)
    game.check(
      game.entity("game").opening?.kind === "flagellum",
      "opening on its flagellum",
    )
    game.press("Space") // skips it

    game.press("Space").advance(0.1)
    reachGoal(game)
    pressButton(game, "next-chapter")
    game.check(game.entity("game").chapter === 7, "chapter 8")
    game.check(
      game.entity("soup").kind === "chapter-7" &&
        game.entity("soup").tank === "oxygen",
      "in chapter 7's soup, with oxygen",
    )
    game.advance(0.1)
    game.check(
      game.entity("game").opening?.kind === "mats",
      "opening on its mats",
    )
    game.press("Space") // skips it

    game.press("Space").advance(0.1)
    reachGoal(game)
    pressButton(game, "next-chapter")
    game.check(game.entity("game").chapter === 8, "chapter 9")
    game.check(
      game.entity("soup").kind === "chapter-7" &&
        game.entity("soup").tank === "mitochondria",
      "in chapter 7's soup, with partners",
    )
    game.advance(0.1)
    game.check(
      game.entity("game").opening?.kind === "partners",
      "opening on a partner",
    )
    game.press("Space") // skips it

    game.press("Space").advance(0.1)
    reachGoal(game)
    pressButton(game, "next-chapter")
    game.check(game.entity("game").chapter === 9, "chapter 10")
    game.check(game.entity("soup").kind === "chapter-10", "with its own soup")
    game.advance(0.1)
    game.check(
      game.entity("game").opening?.kind === "nucleus",
      "opening on its nucleus",
    )
    game.press("Space") // skips it

    game.press("Space").advance(0.1)
    game.notify("chapterComplete").advance(0.1)
    game.check(
      game.entity("game").spotlight?.kind === "finale",
      "the end of part 1",
    )
    game.press("Space").advance(60)
    game.check(
      game.entity("game").state === "spotlight",
      "skipped to its tree, which waits to be read",
    )
    game.press("Space").advance(0.1)
    game.check(game.entity("game").state === "complete", "then the last card")
    game.check(!game.entity("next-chapter"), "the last chapter has no next")
  })

  test("Esc pauses under a menu, and Esc again resumes", () => {
    game.advance(1)
    game.press("Escape").advance(0.5)
    const tick = game.entity("soup").soup.tick
    game.check(game.entity("game").state === "menu", "the menu")
    game.check(
      game.entity("menu").text === "chapter-2.goal",
      "with the chapter's goal",
    )
    game.check(Boolean(game.entity("resume")), "with a button to resume")
    game.check(!game.entity("next-chapter"), "and no next chapter yet")
    game.advance(1)
    game.check(game.entity("soup").soup.tick === tick, "the soup waits")

    game.press("Escape").advance(1)
    game.check(game.entity("game").state === "playing", "back to playing")
    game.check(game.entity("soup").soup.tick > tick, "the soup turns again")

    game.press("Escape").advance(0.1)
    pressButton(game, "resume")
    game.check(game.entity("game").state === "playing", "Resume does too")
  })

  test("O or its button opens and closes the observatory, whose button goes under a card", () => {
    game.advance(0.1)
    game.check(
      Boolean(game.entity("observatory-button")),
      "a button while playing",
    )

    game.press("KeyO").advance(0.1)
    game.check(game.entity("soup").observatory, "O opens it")
    pressButton(game, "observatory-button")
    game.check(!game.entity("soup").observatory, "the button closes it")
    game.check(!game.entity("brush").dragging, "and does not stir")

    game.press("Escape").advance(0.1)
    game.check(!game.entity("observatory-button"), "no button under the menu")
  })

  test("L or its button opens and closes the legend, whose button goes under a card", () => {
    game.advance(0.1)
    game.check(Boolean(game.entity("legend-button")), "a button while playing")

    game.press("KeyL").advance(0.1)
    game.check(game.entity("soup").legend, "L opens it")
    pressButton(game, "legend-button")
    game.check(!game.entity("soup").legend, "the button closes it")
    game.check(!game.entity("brush").dragging, "and does not stir")

    game.press("Escape").advance(0.1)
    game.check(!game.entity("legend-button"), "no button under the menu")
  })

  test("the soup waits while the legend or the observatory is open", () => {
    game.advance(0.1)
    const tick = () => game.entity("soup").soup.tick

    game.press("KeyL").advance(0.1)
    const opened = tick()
    game.advance(1)
    game.check(tick() === opened, "no ticks while the legend is open")

    game.press("KeyO").press("KeyL").advance(1)
    game.check(tick() === opened, "nor while the observatory still is")

    game.press("KeyO").advance(1)
    game.check(tick() > opened, "closing the last one resumes it")

    game.press("Space").press("KeyL").press("KeyL").advance(1)
    game.check(
      game.entity("game").paused,
      "a soup the player paused stays paused",
    )

    game.press("Space").press("KeyL").press("Space").advance(0.1)
    const resumed = tick()
    game.press("KeyL").advance(1)
    game.check(
      tick() > resumed,
      "and one resumed with the legend open runs on once it closes",
    )
  })

  test("the HUD shows how close the goal is, and the pace only when it is not 1×", () => {
    game.advance(0.5)
    const api = { getEntity: (id) => game.entity(id) }
    const hud = () => hudText(CHAPTERS, game.entity("hud"), api)
    game.check(hud() === "Replicators: 10 of 100", `the goal, got "${hud()}"`)
    game.check(!hud().includes("fps"), "no timings")

    game.press("ArrowRight").advance(0.1)
    game.check(hud().endsWith("4×"), "the pace once faster")
    game.press("Space").advance(0.1)
    game.check(hud().endsWith("Paused"), "or paused")
  })

  test("the menu's Controls lists the keys, and Back returns to the menu", () => {
    game.press("Escape").advance(0.1)
    pressButton(game, "controls")
    game.check(game.entity("game").state === "controls", "the controls")
    game.check(
      game.entity("controls").text === "controls.text",
      "with the keys",
    )

    pressButton(game, "back")
    game.check(game.entity("game").state === "menu", "Back: the menu")
    pressButton(game, "controls")
    game.press("Escape").advance(0.1)
    game.check(game.entity("game").state === "menu", "Esc too")
  })

  test("leaving the tab while playing pauses under the menu", () => {
    game.advance(1)
    game.notify("visibilityChange", "hidden").advance(0.5)
    const tick = game.entity("soup").soup.tick
    game.check(game.entity("game").state === "menu", "the menu")
    game.notify("visibilityChange", "visible").advance(1)
    game.check(game.entity("game").state === "menu", "still there on return")
    game.check(game.entity("soup").soup.tick === tick, "the soup waits")

    game.press("Escape").advance(1)
    game.check(game.entity("game").state === "playing", "Esc resumes")
    game.check(game.entity("soup").soup.tick > tick, "the soup turns again")
  })

  test("leaving the tab, Resume plays on", () => {
    game.advance(1)
    game.notify("visibilityChange", "hidden").advance(0.5)
    game.notify("visibilityChange", "visible").advance(1)
    const tick = game.entity("soup").soup.tick

    pressButton(game, "resume")
    game.advance(1)
    game.check(game.entity("game").state === "playing", "back to playing")
    game.check(!game.entity("game").paused, "not paused")
    game.check(game.entity("soup").soup.tick > tick, "the soup turns again")
  })

  test("a soup paused before the menu stays paused after Esc", () => {
    game.press("Space").press("Escape").press("Escape").advance(1)
    game.check(game.entity("game").state === "playing", "back to playing")
    game.check(game.entity("game").paused, "still paused")
  })

  test("Resume plays the soup, even one paused before the menu", () => {
    game.press("Space").press("Escape").advance(0.1)
    pressButton(game, "resume")
    game.check(game.entity("game").state === "playing", "back to playing")
    game.check(!game.entity("game").paused, "and running")
  })

  test("playing on after the goal, the menu leads to the next chapter", () => {
    reachGoal(game)
    game.press("Space").advance(0.5)
    game.check(game.entity("game").state === "sandbox", "playing on")

    game.press("Escape").advance(0.1)
    pressButton(game, "next-chapter")
    game.check(game.entity("game").chapter === 2, "chapter 3")
    game.check(game.entity("game").state === "opening", "on its opening")
  })

  test("the menu restarts the chapter", () => {
    game.advance(2)
    game.press("Escape").advance(0.1)
    pressButton(game, "restart")
    game.check(game.entity("game").state === "opening", "on its opening")
    game.advance(0.1).press("Space")
    game.check(game.entity("game").state === "intro", "then its title card")
    game.check(game.entity("soup").soup.tick === 0, "with a fresh soup")
    game.check(!game.entity("game").paused, "ready to begin")
  })

  test("the chapter selector starts any chapter, and Esc goes back", () => {
    game.press("Escape").advance(0.1)
    pressButton(game, "choose")
    game.check(game.entity("game").state === "chapters", "the selector")
    game.check(
      Boolean(game.entity("play-chapter-2") && game.entity("play-chapter-3")),
      "with every chapter",
    )

    game.press("Escape").advance(0.1)
    game.check(game.entity("game").state === "menu", "Esc: back to the menu")

    pressButton(game, "choose")
    pressButton(game, "play-chapter-3")
    game.check(game.entity("game").chapter === 2, "chapter 3")
    game.check(game.entity("soup").tank === "migration", "in its tank")
    game.check(game.entity("game").state === "opening", "on its opening")
  })

  test("Esc on a title card opens the menu too", () => {
    const fresh = atChapterOne()
    fresh.advance(0.1)
    fresh.press("Escape").advance(0.1)
    fresh.check(fresh.entity("game").state === "menu", "the menu")
    fresh.press("Escape").advance(0.1)
    fresh.check(fresh.entity("game").state === "intro", "back to the card")
    fresh.check(!fresh.entity("game").paused, "not paused")
    fresh.check(fresh.entity("soup").soup.tick === 0, "the soup still waits")
  })
})

describe("game over", () => {
  test("a line with no replicators left is lost, in every chapter", () => {
    const empty = createSoup({ seed: 1, parameters: { initialAgents: 0 } })
    const alive = createSoup({ seed: 1 })

    for (const chapter of [chapter2, chapter3, chapter4, chapter5]) {
      expect(chapter.isLost(empty)).toBe(true)
      expect(chapter.isLost(alive)).toBe(false)
    }
  })

  test("losing the line pauses under a card, and Try again replays the chapter", () => {
    const game = atChapterOne()
    game.press("Space").advance(1)
    game.notify("lineLost").advance(0.1)
    game.check(game.entity("game").state === "gameOver", "game over")
    game.check(game.entity("game").paused, "the soup waits")
    game.check(Boolean(game.entity("retry")), "with Try again")
    game.check(Boolean(game.entity("to-title")), "and the start screen")

    pressButton(game, "retry")
    game.check(game.entity("game").state === "playing", "playing again")
    game.check(game.entity("game").chapter === 1, "the same chapter")
    game.check(game.entity("soup").soup.tick < 10, "from a fresh soup")
    game.check(!game.entity("game").paused, "running")
  })

  test("a chapter whose time is up says so on its own card, and only while playing", () => {
    const game = atChapter("chapter-4")
    game.press("Space").advance(0.1)
    game.check(game.entity("game").state === "playing", "playing")
    const { environment } = game.entity("soup").soup
    const [dead] = environment.sources.splice(0, 1)
    environment.sources.push({ ...dead, id: environment.nextSourceId++ })
    game.advance(0.1)
    game.check(game.entity("game").state === "gameOver", "game over")
    game.check(
      game.entity("gameOver").title === "chapter-4.gameOver.title",
      "its own card",
    )

    pressButton(game, "retry")
    game.check(game.entity("game").state === "playing", "playing again")
    game.notify("lineLost").advance(0.1)
    game.check(
      game.entity("gameOver").title === "gameOver.title",
      "dying out keeps the usual card",
    )
  })

  test("the line can be lost after the goal too", () => {
    const game = atChapterOne()
    game.press("Space").advance(0.1)
    reachGoal(game)
    game.press("Space").advance(0.1)
    game.check(game.entity("game").state === "sandbox", "playing on")
    game.notify("lineLost").advance(0.1)
    game.check(game.entity("game").state === "gameOver", "game over")
  })
})

describe("start screen", () => {
  test("the game opens on the start screen, the soup waiting", () => {
    const game = createGame(gameConfig)
    game.advance(1)
    game.check(game.entity("game").state === "title", "the start screen")
    game.check(Boolean(game.entity("play")), "with Play")
    game.check(Boolean(game.entity("choose")), "and Chapters")
    game.check(!game.entity("quit"), "no Quit in a browser tab")
    game.check(game.entity("title").cover, "the look's cover")
    game.check(Boolean(game.entity("look")), "the look in a corner")
    game.check(!game.entity("soup").soup, "with no soup behind it")

    game.press("Escape").advance(0.1)
    game.check(game.entity("game").state === "title", "Esc does nothing")

    pressButton(game, "play")
    game.check(game.entity("game").state === "turning", "Play: the book opens")
    game.check(game.entity("soup").kind === "chapter-1", "on chapter 1's soup")
    game.check(Boolean(game.entity("intro")), "and its title card")
    game.press("Escape").advance(0.1)
    game.check(game.entity("game").state === "turning", "Esc does not stop it")
    game.advance(3)
    game.check(game.entity("game").state === "intro", "open: the title card")
    game.check(game.entity("game").chapter === 0, "of chapter 1")
    game.check(!game.entity("skip-turning"), "nothing left over it")
    game.press("Space").advance(0.1)
    game.check(!game.entity("observatory-button"), "and no observatory")
    game.check(Boolean(game.entity("legend-button")), "but a legend")
  })

  test("its chapter selector goes back to it", () => {
    const game = createGame(gameConfig)
    game.advance(0.1)
    pressButton(game, "choose")
    game.check(game.entity("game").state === "turning", "the book opens")
    game.press("Space").advance(0.1)
    game.check(game.entity("game").state === "chapters", "Space: at once")
    game.check(Boolean(game.entity("play-chapter-5")), "with chapter 5")

    game.press("Escape").advance(0.1)
    game.check(game.entity("game").state === "turning", "Esc: it closes")
    game.advance(3)
    game.check(game.entity("game").state === "title", "back on the cover")

    pressButton(game, "choose")
    pressButton(game, "skip-turning")
    pressButton(game, "back")
    game.advance(3)
    game.check(game.entity("game").state === "title", "Back: back")

    pressButton(game, "choose")
    game.advance(3)
    pressButton(game, "play-chapter-5")
    game.check(game.entity("game").chapter === 4, "chapter 5")
    game.check(game.entity("soup").tank === "parasites", "in its tank")
    game.check(game.entity("game").state === "opening", "on its opening")
  })

  test("the menu leads back to it", () => {
    const game = atChapterOne()
    game.press("Escape").advance(0.1)
    pressButton(game, "to-title")
    game.check(game.entity("game").state === "turning", "the book closes")
    game.check(Boolean(game.entity("soup").soup), "over the soup")
    game.advance(3)
    game.check(game.entity("game").state === "title", "the start screen")
    game.check(!game.entity("soup").soup, "the soup gone")
    game.press("KeyT").press("KeyN").advance(0.5)
    game.check(!game.entity("soup").soup, "and T and N bring none")

    pressButton(game, "play")
    game.check(Boolean(game.entity("soup").soup), "Play brings a soup again")
  })

  test("the chapters tick the completed ones, and remember them", () => {
    localStorage.clear()
    const game = atChapterOne()
    game.press("Space").advance(0.1)
    reachGoal(game)
    game.check(game.entity("game").completed.includes(1), "chapter 2 completed")
    game.press("Escape").advance(0.1)
    pressButton(game, "choose")
    game.check(game.entity("play-chapter-2").done, "ticked")
    game.check(!game.entity("play-chapter-1").done, "chapter 1 not")
    game.check(game.entity("play-chapter-1").reached, "the first to play")
    game.check(Boolean(game.entity("back")), "with Back")

    pressButton(game, "back")
    game.check(game.entity("game").state === "menu", "Back: the menu")
    const again = createGame(gameConfig).advance(0.1)
    expect(again.entity("game").completed).toEqual([1])
    localStorage.clear()
  })

  test("chapter 3 ends with two dead sources: won with 50 replicators, lost with fewer", () => {
    const soup = createSoup({ seed: 1, parameters: TANKS.migration })
    expect(soup.environment.lipidZones).toEqual([])
    // two one-minute countdowns: the first from the start, the second after it
    const [first, second] = soup.environment.sources
    const deadAt = ({ born, lifespan }) => born + lifespan
    expect([deadAt(first), deadAt(second)]).toEqual([1800, 3600])
    expect(isFading(first, 1)).toBe(true)
    expect(isFading(second, 1)).toBe(false)
    expect(isFading(second, 1801)).toBe(true)
    expect(deadSources(soup)).toBe(0)
    expect(chapter3.isComplete(soup)).toBe(false)

    const { environment } = soup
    const dieDown = () => {
      const [dead] = environment.sources.splice(0, 1)
      environment.sources.push({ ...dead, id: environment.nextSourceId++ })
    }
    dieDown()
    expect(deadSources(soup)).toBe(1)
    expect(chapter3.isComplete(soup)).toBe(false)
    expect(chapter3.isTimeUp(soup)).toBe(false)
    dieDown()
    // 50 replicators to start with: just enough
    expect(chapter3.progress(soup)).toMatchObject({
      population: 50,
      needed: 50,
    })
    expect(chapter3.isComplete(soup)).toBe(true)
    expect(chapter3.isTimeUp(soup)).toBe(false)

    soup.agents.count = 49
    expect(chapter3.isComplete(soup)).toBe(false)
    expect(chapter3.isTimeUp(soup)).toBe(true)
    expect(chapter3.isLost(soup)).toBe(false) // only the time is up: no game over playing on
  })

  test("chapter 4 is won once a protocell of the line has divided, and counts them", () => {
    const soup = createSoup({
      seed: 1,
      parameters: { ...TANKS.base, initialAgents: 0 },
    })
    const inCell = (generation) => {
      const cell = addCell(soup.cells, 100, 100, 3, 0)
      soup.cells.generation[cell] = generation
      const agent = addAgent(soup.agents, 100, 100, (genomes, offset) =>
        genomes.fill(0, offset, offset + GENOME_LENGTH),
      )
      soup.agents.host[agent] = cell
    }
    inCell(0)
    expect(chapter4.isComplete(soup)).toBe(false)
    expect(chapter4.progress(soup)).toEqual({ count: 0, goal: 1 })
    inCell(1)
    expect(chapter4.isComplete(soup)).toBe(true)
    expect(chapter4.progress(soup)).toEqual({ count: 1, goal: 1 })
    inCell(1) // the other half of the division: the counter stays at the goal
    expect(chapter4.progress(soup)).toEqual({ count: 1, goal: 1 })
  })

  test("chapters 4 and 5 count down 3 minutes on their home source, by the other's lipids", () => {
    for (const [chapter, tank] of [
      [chapter4, "membranes"],
      [chapter5, "parasites"],
    ]) {
      expect(chapter.tank).toBe(tank)
      const soup = createSoup({ seed: 1, parameters: TANKS[tank] })
      const [home, other] = soup.environment.sources
      expect(home.born + home.lifespan).toBe(5400)
      expect(isFading(home, 1)).toBe(true)
      expect(isFading(other, 5400)).toBe(false)
      const [lipids] = soup.environment.lipidZones
      expect(Math.hypot(lipids.x - other.x, lipids.z - other.z)).toBeLessThan(
        Math.hypot(lipids.x - home.x, lipids.z - home.z),
      )
      expect(chapter.isTimeUp(soup)).toBe(false)
      const { environment } = soup
      const [dead] = environment.sources.splice(0, 1)
      environment.sources.push({ ...dead, id: environment.nextSourceId++ })
      expect(chapter.isTimeUp(soup)).toBe(true)
      expect(chapter.isLost(soup)).toBe(false)
    }
  })

  test("chapter 5 is won with 10 protocells free of parasites", () => {
    const soup = createSoup({
      seed: 1,
      parameters: { ...TANKS.parasites, initialAgents: 0 },
    })
    const healthy = (count) => {
      for (let cell = 0; cell < count; cell++) {
        const index = addCell(soup.cells, 100 + cell * 30, 100, 3, 0)
        const agent = addAgent(
          soup.agents,
          100 + cell * 30,
          100,
          (genomes, offset) => genomes.fill(0, offset, offset + GENOME_LENGTH),
        )
        soup.agents.host[agent] = index
      }
    }
    healthy(9)
    expect(chapter5.isComplete(soup)).toBe(false)
    healthy(1)
    expect(chapter5.isComplete(soup)).toBe(true)
  })
})

/** A new game, past the start screen and the chapter selector: chapter 2's title card. */
function atChapterOne() {
  return atChapter("chapter-2")
}

/**
 * A new game, past the start screen, the chapter selector and the chapter's
 * opening, if it has one: a chapter's title card.
 */
function atChapter(key) {
  const game = createGame(gameConfig)
  game.advance(0.1)
  pressButton(game, "choose")
  game.press("Space").advance(0.1) // past the book opening
  pressButton(game, `play-${key}`)
  if (game.entity("game").state === "opening") {
    game.advance(0.1) // the opening finds its subject in the new soup
    game.press("Space") // and is skipped
  }
  return game
}

/**
 * The goal reached: past the spotlight, if the chapter has one, to the closing
 * card.
 */
function reachGoal(game) {
  game.notify("chapterComplete").advance(0.1)
  if (game.entity("game").state === "spotlight")
    game.press("Space").advance(0.1)
}

/** A protocell of the line that has just divided, in the game's soup. */
function divideInSoup(soup) {
  const members = soup.params.cellSplit + 1
  const cell = addCell(soup.cells, 300, 300, 2 * soup.params.membraneLipids, 0)
  for (let member = 0; member < members; member++) {
    const agent = addAgent(soup.agents, 300, 300, (genomes, offset) =>
      genomes.fill(0, offset, offset + GENOME_LENGTH),
    )
    soup.agents.host[agent] = cell
  }
  soup.cells.members[cell] = members
  soup.cells.replicators[cell] = members
  divide(soup, cell, createRng(3))
}

/** Clicks a card's button, as the mouse would. */
function pressButton(game, id) {
  const at = v(...game.entity(id).position)
  game.notify("mouseDown", at)
  game.notify("mouseUp", at)
  game.advance(0.1)
}
