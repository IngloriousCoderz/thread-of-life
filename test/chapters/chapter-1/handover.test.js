import { createGame } from "@inglorious/engine/test.js"
import { v } from "@inglorious/utils/v.js"
import { describe, expect, test } from "vitest"

import { createSoup as createBricks } from "@/chapters/chapter-1/sim/soup.js"
import { longestStrand } from "@/chapters/chapter-1/sim/strands.js"
import { copyOf } from "@/chapters/chapter-1/view/copy.js"
import { GENOME_LENGTH } from "@/chapters/chapter-2/sim/genome.js"
import { createSoup } from "@/chapters/chapter-2/sim/soup.js"
import {
  FOUNDING_PHASES,
  foundingOf,
  foundingShot,
} from "@/chapters/chapter-2/view/founding.js"
import gameConfig from "@/game.ijs"
import { lengthOf } from "@/view/spotlight.js"

// the digits of pi, four by four
const FOUNDER = [..."31415926535897932384626433832795"].map(
  (digit) => Number(digit) % 4,
)

describe("from chapter 1 to chapter 2", () => {
  test("chapter 1's spotlight shows the strand that reached the goal copying itself", () => {
    const soup = createBricks({ seed: 1 })
    expect(copyOf(soup)).toBeNull()

    soup.copyingAt = 10
    const subject = copyOf(soup)

    expect(subject.kind).toBe("copy")
    expect(subject.strand).toBe(longestStrand(soup.strands))
    expect(lengthOf(subject)).toBeGreaterThan(lengthOf({}))
  })

  test("chapter 2 opens on chapter 1's strand, or without it on its first replicator's genome", () => {
    const founded = createSoup({ seed: 1, founder: FOUNDER })
    const plain = createSoup({ seed: 1 })

    expect(
      foundingOf({ soup: founded, founded: true, founder: FOUNDER }),
    ).toMatchObject({ kind: "founding", founder: FOUNDER })
    const own = Array.from(plain.agents.genomes.subarray(0, GENOME_LENGTH))
    expect(
      foundingOf({ soup: plain, founded: false, founder: null }),
    ).toMatchObject({ kind: "founding", founder: own })
    expect(
      foundingOf({ soup: plain, founded: true, founder: null }),
    ).toMatchObject({ founder: own })
  })

  test("the strand builds up close, becomes the replicator, then the camera pulls back", () => {
    const soup = createSoup({ seed: 1, founder: FOUNDER })
    const opening = foundingOf({ soup, founded: true, founder: FOUNDER })
    const at = (time) => foundingShot(soup, { ...opening, time }, 1)
    const { build, look, become, rest } = FOUNDING_PHASES

    const building = at(build / 2)
    expect(building.closeness).toBe(1)
    expect(building.built).toBeGreaterThan(0)
    expect(building.built).toBeLessThan(FOUNDER.length)
    expect(building.become).toBe(0)
    expect(building.shown.agents.x[0]).not.toBe(soup.agents.x[0])

    const becoming = at(build + look + become / 2)
    expect(becoming.become).toBeGreaterThan(0)
    expect(becoming.become).toBeLessThan(1)

    const pulling = at(build + look + become + rest + 0.1)
    expect(pulling.become).toBe(1)
    expect(pulling.closeness).toBeLessThan(1)
    expect(pulling.shown).toBe(soup)
  })

  test("in the game, chapter 1's ending plays, then chapter 2's opening, then its title card", () => {
    const game = createGame(gameConfig)
    game.advance(0.1)
    game.press("Space").advance(0.1) // play: the book opens on chapter 1
    game.press("Space").advance(0.1) // skip the book opening
    game.press("Space").advance(0.1) // begin
    const { soup } = game.entity("soup")
    game.check(soup.strands !== undefined, "chapter 1's soup of bricks")
    soup.copyingAt = soup.tick
    soup.founder = FOUNDER

    game.notify("chapterComplete").advance(0.1)
    game.check(game.entity("game").spotlight?.kind === "copy", "the copy")
    game.advance(lengthOf(game.entity("game").spotlight) + 0.2)
    game.check(game.entity("game").state === "complete", "then the card")

    game.notify("chapterNext").advance(0.1).advance(0.1)
    game.check(game.entity("game").state === "opening", "chapter 2 opens")
    game.check(
      game.entity("game").opening?.kind === "founding",
      "on chapter 1's strand",
    )
    game.check(game.entity("game").paused, "over the paused soup")

    game.advance(lengthOf({ phases: FOUNDING_PHASES }) + 0.2)
    game.check(game.entity("game").state === "intro", "then the title card")
    game.check(!game.entity("game").paused, "which holds the soup itself")
    game.check(game.entity("soup").soup.tick === 0, "the soup has not moved")
  })

  test("a click skips the opening", () => {
    const game = createGame(gameConfig)
    game.advance(0.1)
    game.press("Space").advance(0.1)
    game.press("Space").advance(0.1)
    game.press("Space").advance(0.1)
    Object.assign(game.entity("soup").soup, { copyingAt: 1, founder: FOUNDER })
    game.notify("chapterComplete").advance(0.1)
    game.press("Space").advance(0.1) // skip the spotlight
    game.notify("chapterNext").advance(0.1).advance(0.1)
    game.check(game.entity("game").state === "opening", "the opening")

    game.notify("mouseDown", v(50, 0, 50))
    game.notify("mouseUp", v(50, 0, 50))
    game.advance(0.1)
    game.check(game.entity("game").state === "intro", "the title card at once")
  })
})
