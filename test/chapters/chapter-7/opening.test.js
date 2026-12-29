import { describe, expect, test } from "vitest"

import { indexOf } from "@/chapters/chapter-7/sim/cells.js"
import { createSoup } from "@/chapters/chapter-7/sim/soup.js"
import {
  FLAGELLUM_PHASES,
  flagellumOf,
  flagellumShot,
} from "@/chapters/chapter-7/view/flagellum.js"

const { stir, closeIn, look, grow, beat, ring, pullBack } = FLAGELLUM_PHASES
const LENGTH = stir + closeIn + look + grow + beat + ring + pullBack

describe("chapter 7's opening: the hand moves from the water to a cell", () => {
  test("from the whole tank and round cells to the game's camera and swimmers", () => {
    const soup = createSoup({ seed: 1 })
    const before = createSoup({ seed: 1 })
    const opening = flagellumOf({ soup })
    const at = (time) => flagellumShot(soup, { ...opening, time })
    const player = indexOf(soup, soup.player)

    const start = at(0)
    expect(start.zoom).toBe(1)
    expect(start.stroke).not.toBeNull()
    expect(start.ring).toBeNull()
    expect(Math.max(...start.shown.cells.flagellum)).toBe(0)

    // the hand is on the cell, still as wide as the brush; only it has a flagellum
    const grown = at(stir + closeIn + look + grow)
    expect(grown.stroke).toBeNull()
    expect(grown.ring.spread).toBeGreaterThan(1)
    expect(grown.shown.cells.flagellum[player]).toBeGreaterThan(0)
    expect(grown.shown.cells.flagellum[0]).toBe(0)

    // it ends as the game begins
    const end = at(LENGTH - 1e-9)
    expect(end.zoom).toBeCloseTo(soup.camera.zoom)
    expect(end.camera.x).toBeCloseTo(soup.camera.x)
    expect(end.ring).toEqual({ spread: 1, store: 1 })
    for (let index = 0; index < soup.cells.count; index++) {
      expect(end.shown.cells.x[index]).toBe(soup.cells.x[index])
      expect(end.shown.cells.flagellum[index]).toBeCloseTo(
        soup.cells.flagellum[index],
      )
      expect(end.shown.cells.round[index]).toBeCloseTo(0)
    }
    expect(soup).toEqual(before)
  })
})
