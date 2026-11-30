import { sample } from "@inglorious/utils/data-structures/field.js"
import { v } from "@inglorious/utils/v.js"
import { describe, expect, test } from "vitest"

import { createSoup, runSoup, stepSoup } from "@/chapters/chapter-1/sim/soup.js"
import { strokesAlong } from "@/sim/brush.js"

const STILL = {
  backgroundSpeed: 0,
  sources: [],
  sourcesAlive: 0,
  lipidZones: [],
  minerals: [],
}

describe("brush", () => {
  test("cuts a long drag into short strokes that add up to it", () => {
    const strokes = strokesAlong(v(0, 0, 0), v(100, 0, 50), 20)

    expect(strokes.length).toBe(Math.ceil(Math.hypot(100, 50) / 20))
    expect(strokes.reduce((sum, { dx }) => sum + dx, 0)).toBeCloseTo(100)
    expect(strokes.reduce((sum, { dz }) => sum + dz, 0)).toBeCloseTo(50)
    expect(strokes[0]).toMatchObject({
      x: expect.any(Number),
      z: expect.any(Number),
    })
    expect(strokes.at(-1).x).toBeLessThan(100)
  })

  test("a pointer that has not moved draws nothing", () => {
    expect(strokesAlong(v(10, 0, 10), v(10, 0, 10), 20)).toEqual([])
  })

  test("a stroke pushes the current the way it was drawn", () => {
    const soup = createSoup({ seed: 1, parameters: STILL })

    stepSoup(soup, {
      strokes: strokesAlong(v(350, 0, 300), v(450, 0, 300), 20),
    })

    expect(sample(soup.fields.u, soup.grid, 400, 300)).toBeGreaterThan(1)
    expect(Math.abs(sample(soup.fields.u, soup.grid, 400, 50))).toBeLessThan(
      0.5,
    )
  })

  test("the same seed and the same strokes play back the same soup", () => {
    const inputs = {
      10: { strokes: strokesAlong(v(100, 0, 100), v(300, 0, 200), 20) },
      50: { strokes: strokesAlong(v(600, 0, 400), v(500, 0, 100), 20) },
    }
    const first = runSoup(createSoup({ seed: 4 }), 200, inputs)
    const second = runSoup(createSoup({ seed: 4 }), 200, inputs)
    const untouched = runSoup(createSoup({ seed: 4 }), 200)

    expect(Array.from(second.fields.u)).toEqual(Array.from(first.fields.u))
    expect(Array.from(second.agents.x)).toEqual(Array.from(first.agents.x))
    expect(Array.from(untouched.fields.u)).not.toEqual(
      Array.from(first.fields.u),
    )
  })
})
