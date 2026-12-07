import { describe, expect, test } from "vitest"

import {
  createCellEvents,
  drawCells,
  noticeCells,
} from "@/chapters/chapter-1/view/cells-view.js"
import { rgbOf, theme, withAlpha } from "@/view/theme.js"

const { drop } = theme

/** The colour halfway between two, as the membrane is stroked. */
function halfway(from, to) {
  const [a, b] = [rgbOf(from), rgbOf(to)]
  const mixed = a.map((value, i) => Math.round(value + (b[i] - value) / 2))
  return `rgba(${mixed.join(", ")}, 0.85)`
}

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
  test("the membrane is the lipids' colour while its replicators are cold", () => {
    expect(membraneOf(soupWith([0, 0]))).toBe(withAlpha(drop.lipids, 0.85))
  })

  test("it turns to heat's colour as its replicators are warmed", () => {
    expect(membraneOf(soupWith([1, 0]))).toBe(halfway(drop.lipids, drop.heat))
    expect(membraneOf(soupWith([1, 1]))).toBe(withAlpha(drop.heat, 0.85))
  })

  test("parasites tint it in their colour, as much as their share", () => {
    expect(membraneOf(soupWith([0, 0], 1))).toBe(
      halfway(drop.lipids, drop.parasite),
    )
    expect(membraneOf(soupWith([0, 0], 0))).toBe(withAlpha(drop.parasite, 0.85))
  })

  test("one that dies overrun bursts in a ring of the parasites' colour; a healthy one just goes", () => {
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
