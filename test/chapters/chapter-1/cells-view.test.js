import { describe, expect, test } from "vitest"

import { drawCells } from "@/chapters/chapter-1/view/cells-view.js"

/** One protocell with two replicators inside, `melted` saying which are warmed. */
function soupWith(melted) {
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
})
