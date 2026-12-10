import {
  cellCenter,
  createField,
} from "@inglorious/utils/data-structures/field.js"
import { createRng } from "@inglorious/utils/math/rng.js"
import { divergence } from "@inglorious/utils/physics/fluid.js"
import { describe, expect, test } from "vitest"

import { createSoup } from "@/chapters/chapter-2/sim/soup.js"
import { stepWorld } from "@/sim/world.js"

const STILL_WATER = { strokes: [] }

function fastest({ fields }) {
  let max = 0
  for (let index = 0; index < fields.u.length; index++) {
    max = Math.max(max, Math.hypot(fields.u[index], fields.v[index]))
  }
  return max
}

function run(soup, ticks, strokes = STILL_WATER) {
  const rng = createRng({ state: soup.rng })
  for (let tick = 0; tick < ticks; tick++) stepWorld(soup, strokes, rng)
}

describe("the tank's current", () => {
  test("never flows through the walls nor jumps more than its top speed in cells", () => {
    const soup = createSoup({ seed: 2 })
    run(soup, 1, { strokes: [{ x: 30, z: 30, dx: -20, dz: -20 }] })
    run(soup, 50)

    const { columns, rows, cellSize } = soup.grid
    const { u, v } = soup.fields
    for (let row = 0; row < rows; row++) {
      expect(u[row * columns]).toBe(0)
      expect(u[row * columns + columns - 1]).toBe(0)
    }
    for (let column = 0; column < columns; column++) {
      expect(v[column]).toBe(0)
      expect(v[(rows - 1) * columns + column]).toBe(0)
    }
    expect(fastest(soup)).toBeLessThanOrEqual(
      soup.params.maxSpeed * cellSize + 1e-9,
    )
  })

  test("settles into a weak background current that depends on the seed", () => {
    // the game keeps the water still, but the swirls are still there to turn on
    const swirls = { convectionSpeed: 0, backgroundSpeed: 0.3 }
    const first = createSoup({ seed: 1, parameters: swirls })
    const second = createSoup({ seed: 2, parameters: swirls })

    run(first, 300)
    run(second, 300)

    expect(fastest(first)).toBeGreaterThan(0)
    expect(fastest(first)).toBeLessThanOrEqual(
      first.params.backgroundSpeed * 1.5,
    )
    expect(Array.from(first.fields.u)).not.toEqual(Array.from(second.fields.u))
  })

  test("keeps a ring of water turning beside each hot source", () => {
    const soup = createSoup({ seed: 3, parameters: { backgroundSpeed: 0 } })
    const { backgroundU: u, backgroundV: v } = soup.environment

    for (const { x, z } of soup.params.sources) {
      let fastestNear = 0
      for (let index = 0; index < u.length; index++) {
        const [cx, cz] = cellCenter(soup.grid, index)
        if (Math.hypot(cx - x, cz - z) < soup.params.convectionRadius) {
          fastestNear = Math.max(fastestNear, Math.hypot(u[index], v[index]))
        }
      }
      expect(fastestNear).toBeGreaterThan(soup.params.convectionSpeed * 0.8)
    }
    const swirl = divergence(u, v, soup.grid, createField(soup.grid))
    expect(Math.max(...swirl.map(Math.abs))).toBeLessThan(0.05)
  })
})
