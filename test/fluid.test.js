import {
  cellCenter,
  createField,
} from "@inglorious/utils/data-structures/field.js"
import { describe, expect, test } from "vitest"

import { createSoup } from "@/chapters/chapter-1/sim/soup.js"
import { divergence, pushCurrent, stepCurrent } from "@/sim/fluid.js"

const STILL = {
  backgroundSpeed: 0,
  sources: [],
  sourcesAlive: 0,
  lipidZones: [],
  minerals: [],
}

function fastest({ fields }) {
  let max = 0
  for (let index = 0; index < fields.u.length; index++) {
    max = Math.max(max, Math.hypot(fields.u[index], fields.v[index]))
  }
  return max
}

function meanDivergence({ fields, grid }) {
  const out = divergence(fields.u, fields.v, grid, createField(grid))
  return out.reduce((sum, value) => sum + Math.abs(value), 0) / out.length
}

describe("current", () => {
  test("a push turns into swirls that do not pile water up", () => {
    const soup = createSoup({ seed: 1, parameters: STILL })
    pushCurrent(soup, { x: 400, z: 300, dx: 3, dz: 0, radius: 60 })
    const pushed = meanDivergence(soup)

    for (let tick = 0; tick < 10; tick++) stepCurrent(soup)

    expect(meanDivergence(soup)).toBeLessThan(pushed * 0.2)
    expect(Math.max(...soup.fields.v.map(Math.abs))).toBeGreaterThan(0.1)
  })

  test("a push fades away in a few seconds", () => {
    const soup = createSoup({ seed: 1, parameters: STILL })
    pushCurrent(soup, { x: 400, z: 300, dx: 3, dz: 0, radius: 60 })
    const start = fastest(soup)

    for (let tick = 0; tick < 300; tick++) stepCurrent(soup)

    expect(fastest(soup)).toBeLessThan(start * 0.1)
  })

  test("never flows through the walls nor exceeds its top speed", () => {
    const soup = createSoup({ seed: 2 })
    pushCurrent(soup, { x: 30, z: 30, dx: -20, dz: -20, radius: 100 })

    for (let tick = 0; tick < 50; tick++) stepCurrent(soup)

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

    for (let tick = 0; tick < 300; tick++) {
      stepCurrent(first)
      stepCurrent(second)
    }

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
