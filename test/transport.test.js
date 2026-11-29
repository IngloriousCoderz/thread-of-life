import {
  cellCenter,
  createField,
  createGrid,
  total,
} from "@inglorious/utils/data-structures/field.js"
import { describe, expect, test } from "vitest"

import { measureFlow, transport } from "@/sim/transport.js"

const grid = createGrid(400, 300, 40)

function swirl(speed) {
  const u = createField(grid)
  const v = createField(grid)
  for (let index = 0; index < grid.cells; index++) {
    const [x, z] = cellCenter(grid, index)
    u[index] =
      speed * Math.sin((Math.PI * x) / 400) * Math.cos((Math.PI * z) / 300)
    v[index] =
      -speed * Math.cos((Math.PI * x) / 400) * Math.sin((Math.PI * z) / 300)
  }
  return { u, v }
}

function blob(x, z) {
  const field = createField(grid)
  for (let index = 0; index < grid.cells; index++) {
    const [cx, cz] = cellCenter(grid, index)
    field[index] = Math.max(0, 30 - Math.hypot(cx - x, cz - z))
  }
  return field
}

function centreOfMass(field) {
  let x = 0
  let z = 0
  const sum = total(field)
  for (let index = 0; index < grid.cells; index++) {
    const [cx, cz] = cellCenter(grid, index)
    x += cx * field[index]
    z += cz * field[index]
  }
  return [x / sum, z / sum]
}

describe("transport", () => {
  test("neither creates nor loses anything, and nothing goes negative", () => {
    const { u, v } = swirl(5)
    const field = blob(100, 100)
    const before = total(field)

    for (let tick = 0; tick < 500; tick++)
      transport(field, measureFlow(u, v, grid), 0.05)

    expect(total(field)).toBeCloseTo(before, 9)
    expect(Math.min(...field)).toBeGreaterThanOrEqual(0)
  })

  test("still holds when the current is faster than a cell per tick", () => {
    const { u, v } = swirl(40)
    const field = blob(200, 150)
    const before = total(field)

    for (let tick = 0; tick < 200; tick++)
      transport(field, measureFlow(u, v, grid), 0.2)

    expect(total(field)).toBeCloseTo(before, 9)
    expect(Math.min(...field)).toBeGreaterThanOrEqual(0)
  })

  test("carries things downstream", () => {
    const u = createField(grid).fill(2)
    const v = createField(grid)
    const field = blob(100, 150)

    for (let tick = 0; tick < 50; tick++)
      transport(field, measureFlow(u, v, grid), 0)

    const [x, z] = centreOfMass(field)
    expect(x).toBeGreaterThan(100 + 50 * 2 * 0.8)
    expect(z).toBeCloseTo(150, 0)
  })

  test("spreads a heap out evenly without moving it", () => {
    const u = createField(grid)
    const v = createField(grid)
    const field = blob(200, 150)
    const peak = Math.max(...field)

    for (let tick = 0; tick < 100; tick++)
      transport(field, measureFlow(u, v, grid), 0.1)

    const [x, z] = centreOfMass(field)
    expect(Math.max(...field)).toBeLessThan(peak / 2)
    expect(x).toBeCloseTo(200, 6)
    expect(z).toBeCloseTo(150, 6)
  })
})
