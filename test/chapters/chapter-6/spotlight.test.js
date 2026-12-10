import { describe, expect, test } from "vitest"

import { createSoup } from "@/chapters/chapter-6/sim/soup.js"
import { DIVIDING } from "@/chapters/chapter-6/view/cells-view.js"
import {
  colonyDivisionOf,
  colonyDivisionShot,
} from "@/chapters/chapter-6/view/division.js"
import { SPOTLIGHT_PHASES } from "@/view/spotlight.js"

describe("chapter 6's spotlight: a cell of the colony dividing", () => {
  test("it finds the colony's newest cell and its twin, and replays their division", () => {
    const soup = createSoup({ seed: 1, parameters: { cellsAtStart: 3 } })
    const { cells, params } = soup
    for (const index of [1, 2]) {
      cells.born[index] = 50
      cells.generation[index] = 1
      cells.bornFed[index] = 1
      cells.fed[index] = params.upkeep
    }
    soup.tick = 60

    const spotlight = colonyDivisionOf(soup)
    expect(spotlight.kind).toBe("division")
    expect(spotlight.cells.sort()).toEqual([cells.id[1], cells.id[2]].sort())

    const { closeIn, look } = SPOTLIGHT_PHASES
    const before = colonyDivisionShot(
      soup,
      { ...spotlight, time: closeIn + look },
      1,
    )
    expect(before.shown.cells.born[1]).toBe(soup.tick) // one cell again
    const after = colonyDivisionShot(soup, { ...spotlight, time: 100 }, 1)
    expect(after.shown.cells.born[1]).toBe(soup.tick - DIVIDING)
  })

  test("with no colony there is nothing to show", () => {
    expect(colonyDivisionOf(createSoup({ seed: 1 }))).toBeNull()
  })
})
