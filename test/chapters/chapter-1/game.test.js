import { createGame } from "@inglorious/engine/test.js"
import { sample } from "@inglorious/utils/data-structures/field.js"
import { v } from "@inglorious/utils/v.js"
import { beforeEach, describe, test } from "vitest"

import { levelOf } from "@/chapters/chapter-1/chapter.ijs"
import { DEFAULT_PARAMETERS } from "@/chapters/chapter-1/sim/parameters.js"
import { createSoup } from "@/chapters/chapter-1/sim/soup.js"
import { TANKS } from "@/chapters/chapter-1/sim/tanks.js"
import gameConfig from "@/game.ijs"

const { ticksPerSecond } = DEFAULT_PARAMETERS

describe("game", () => {
  let game

  beforeEach(() => {
    game = createGame(gameConfig)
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

    const { soup } = game.entity("soup")
    game.check(
      sample(soup.fields.u, soup.grid, 400, 300) > 1,
      "the current flows the way the mouse went",
    )
  })

  test("moving the mouse without pressing only moves the brush", () => {
    for (let x = 310; x <= 500; x += 10) game.notify("mouseMove", v(x, 0, 300))
    game.advance(0.2)

    const { soup, pointer } = game.entity("soup")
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

    const { soup, pointer } = game.entity("soup")
    game.check(
      sample(soup.fields.v, soup.grid, 400, 300) > 1,
      "the current flows the way the finger went",
    )
    game.check(pointer === null, "and the brush goes when the finger lifts")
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
    game.check(soup.tank !== "base", `another tank, got ${soup.tank}`)
    game.check(soup.soup.tick < 5, "a fresh soup again")
  })

  test("the chapter opens on a title card, with the soup waiting", () => {
    const fresh = createGame(gameConfig)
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

  test("the first stable protocell completes the chapter, then play goes on", () => {
    game.notify("levelComplete")
    game.advance(0.5)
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

  test("while a card is up, only its button goes on", () => {
    const fresh = createGame(gameConfig)
    fresh.advance(0.1)
    const onIt = v(...fresh.entity("begin").position)

    fresh.notify("mouseDown", v(50, 0, 50))
    fresh.notify("mouseUp", v(50, 0, 50))
    fresh.advance(0.5)
    fresh.check(
      fresh.entity("game").state === "intro",
      "a click elsewhere does nothing",
    )
    fresh.check(!fresh.entity("soup").dragging, "and does not grab the water")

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
    const fresh = createGame(gameConfig)
    fresh.advance(0.1)

    fresh.notify("mouseMove", v(...fresh.entity("begin").position))
    fresh.advance(0.1)
    fresh.check(fresh.entity("mouse").cursor === "hand", "a hand on the button")

    fresh.notify("mouseMove", v(50, 0, 50))
    fresh.advance(0.1)
    fresh.check(fresh.entity("mouse").cursor === "arrow", "an arrow elsewhere")
  })

  test("a finger on the button starts the chapter too", () => {
    const fresh = createGame(gameConfig)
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

  test("the 'by-hand' level has its own cards and is won at 100 replicators", () => {
    const { entities } = gameConfig
    const fresh = createGame({
      ...gameConfig,
      entities: {
        ...entities,
        game: { ...entities.game, level: "by-hand" },
        soup: { ...entities.soup, tank: "by-hand" },
      },
    })
    fresh.advance(0.1)
    fresh.check(
      fresh.entity("intro").title === "chapter-1.by-hand.intro.title",
      "its title card",
    )

    fresh.press("Space").advance(0.1)
    fresh.notify("levelComplete")
    fresh.advance(0.5)
    fresh.check(
      fresh.entity("complete").title === "chapter-1.by-hand.complete.title",
      "its closing card",
    )

    const { isComplete } = levelOf("by-hand")
    const few = createSoup({ seed: 1, parameters: TANKS["by-hand"] })
    const many = createSoup({
      seed: 1,
      parameters: { ...TANKS["by-hand"], initialAgents: 100 },
    })
    fresh.check(!isComplete(few) && isComplete(many), "at 100 replicators")
  })
})
