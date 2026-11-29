import { createGame } from "@inglorious/engine/test.js"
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
    game.check(game.entity("soup").speed === 1, "no slower than 1x")

    game.press("ArrowRight").press("ArrowRight").press("ArrowRight")
    game.check(game.entity("soup").speed === 16, "no faster than 16x")
  })

  test("pausing stops the soup", () => {
    game.press("Space")
    game.advance(1)

    game.check(game.entity("soup").soup.tick === 0, "no ticks while paused")

    game.press("Space")
    game.advance(1)

    game.check(
      game.entity("soup").soup.tick > 0,
      "and it turns again on resume",
    )
  })
})
