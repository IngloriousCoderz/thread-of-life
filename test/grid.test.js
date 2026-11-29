import { describe, expect, test } from "vitest"

import { cellsInCircle, createField, createGrid, sample } from "@/sim/grid.js"

const grid = createGrid({ width: 100, depth: 50, gridColumns: 10 })

describe("grid", () => {
  test("has square cells covering the tank", () => {
    expect(grid).toMatchObject({
      columns: 10,
      rows: 5,
      cellSize: 10,
      cells: 50,
    })
  })

  test("reads a cell's own value at its centre", () => {
    const field = createField(grid).map((_, index) => index)

    for (let index = 0; index < grid.cells; index++) {
      const column = index % grid.columns
      const row = Math.floor(index / grid.columns)
      expect(sample(field, grid, column * 10 + 5, row * 10 + 5)).toBeCloseTo(
        index,
      )
    }
  })

  test("blends neighbouring cells in between", () => {
    const field = createField(grid)
    field[0] = 0
    field[1] = 10

    expect(sample(field, grid, 10, 5)).toBeCloseTo(5)
    expect(sample(field, grid, 7.5, 5)).toBeCloseTo(2.5)
  })

  test("reads the edge cells beyond the last centres", () => {
    const field = createField(grid).fill(3)

    expect(sample(field, grid, 0, 0)).toBe(3)
    expect(sample(field, grid, 100, 50)).toBe(3)
  })

  test("weighs the cells of a circle from its centre outwards", () => {
    const { indices, weights } = cellsInCircle(grid, 50, 25, 20)
    const centre = indices.indexOf(2 * 10 + 5)

    expect(indices.length).toBeGreaterThan(4)
    expect(Math.max(...weights)).toBe(weights[centre])
    expect(Math.min(...weights)).toBeGreaterThan(0)
  })

  test("falls back to the cell under a circle smaller than a cell", () => {
    const { indices, weights } = cellsInCircle(grid, 12, 3, 1)

    expect(Array.from(indices)).toEqual([1])
    expect(Array.from(weights)).toEqual([1])
  })
})
