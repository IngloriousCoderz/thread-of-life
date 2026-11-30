import { describe, expect, test } from "vitest"

import {
  createCellEvents,
  drawCells,
  noticeCells,
} from "@/chapters/chapter-1/view/cells-view.js"

/**
 * One protocell with a strand inside for each of `melted`, which says which are
 * warmed; `replicators` of them can copy, the rest are parasites.
 */
function soupWith(melted, replicators = melted.length) {
  return {
    agents: {
      count: melted.length,
      host: Int32Array.from(melted, () => 0),
      melted: Uint8Array.from(melted),
    },
    cells: {
      count: 1,
      x: [100],
      z: [100],
      members: [melted.length],
      replicators: [replicators],
      membrane: [3],
    },
    params: { cellRadius: 8, membraneLipids: 3 },
  }
}

/** The membrane's colour, as drawn. */
function membraneOf(soup) {
  const strokes = []
  const ctx = new Proxy(
    {},
    {
      get: () => () => {},
      set: (_, name, value) => {
        if (name === "strokeStyle") strokes.push(value)
        return true
      },
    },
  )
  drawCells(ctx, soup)
  return strokes[0]
}

describe("protocells", () => {
  test("the membrane is pale yellow while its replicators are cold", () => {
    expect(membraneOf(soupWith([0, 0]))).toBe("rgba(255, 226, 140, 0.85)")
  })

  test("it turns orange as its replicators are warmed", () => {
    expect(membraneOf(soupWith([1, 0]))).toBe("rgba(255, 193, 104, 0.85)")
    expect(membraneOf(soupWith([1, 1]))).toBe("rgba(255, 159, 67, 0.85)")
  })

  test("parasites tint it magenta, as much as their share", () => {
    expect(membraneOf(soupWith([0, 0], 1))).toBe("rgba(255, 153, 178, 0.85)")
    expect(membraneOf(soupWith([0, 0], 0))).toBe("rgba(255, 79, 216, 0.85)")
  })

  test("one that dies overrun bursts in a magenta ring; a healthy one just goes", () => {
    const events = createCellEvents()
    const cells = (members, replicators) => ({
      cells: {
        count: 2,
        id: [1, 2],
        x: [100, 300],
        z: [100, 100],
        members,
        replicators,
      },
    })

    noticeCells(events, cells([2, 2], [0, 2])) // the first overrun, the second healthy
    noticeCells(events, { cells: { count: 0, id: [], x: [], z: [] } })

    expect(events.flashes).toEqual([
      { kind: "overrun", x: 100, z: 100, age: 0 },
    ])
  })
})
