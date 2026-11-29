import { createGame } from "@inglorious/engine/test.js"
import { sample } from "@inglorious/utils/data-structures/field.js"
import { v } from "@inglorious/utils/v.js"
import { beforeEach, describe, test } from "vitest"

import gameConfig from "@/game.ijs"
import { DEFAULT_PARAMETERS } from "@/sim/parameters.js"

const { ticksPerSecond } = DEFAULT_PARAMETERS

describe("game", () => {
  let game

  beforeEach(() => {
    game = createGame(gameConfig)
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
    game.advance(1)

    const { tick } = game.entity("soup").soup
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
    game.notify("mouseDown", v(300, 0, 300))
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
    game.notify("touchStart", { index: 0, position: v(400, 0, 200) })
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
    game.notify("mouseDown", v(300, 0, 300))
    for (let x = 310; x <= 500; x += 10) game.notify("mouseMove", v(x, 0, 300))
    game.notify("mouseUp", v(500, 0, 300))
    game.press("Space").advance(0.2)

    const { soup } = game.entity("soup")
    game.check(
      Math.abs(sample(soup.fields.u, soup.grid, 400, 300)) < 1,
      "resuming does not release the strokes",
    )
  })
})
