import { createGrid } from "@inglorious/utils/data-structures/field.js"
import { describe, expect, test } from "vitest"

import { separate } from "@/sim/solid.js"

const grid = createGrid(400, 300, 40)
const TANK = { width: 400, depth: 300 }

function bodies(points) {
  return {
    x: Float64Array.from(points.map(([x]) => x)),
    z: Float64Array.from(points.map(([, z]) => z)),
    count: points.length,
    capacity: points.length,
  }
}

describe("solid bodies", () => {
  test("two that overlap are pushed apart, each by half the overlap", () => {
    const pair = bodies([
      [100, 100],
      [110, 100],
    ])
    separate(pair, grid, { radius: 10, ...TANK })
    expect(pair.x[0]).toBeCloseTo(95)
    expect(pair.x[1]).toBeCloseTo(115)
    expect(pair.z[0]).toBeCloseTo(100)
  })

  test("each by its own radius; the push adds to how far it moved", () => {
    const pair = bodies([
      [200, 150],
      [200, 160],
    ])
    const moved = { dx: new Float64Array(2), dz: new Float64Array(2) }
    const radii = [4, 16]
    separate(pair, grid, {
      radius: (index) => radii[index],
      largest: 16,
      moved,
      ...TANK,
    })
    expect(pair.z[1] - pair.z[0]).toBeCloseTo(20)
    expect(moved.dz[0]).toBeCloseTo(-5)
    expect(moved.dz[1]).toBeCloseTo(5)
  })

  test("those apart, or skipped, stay where they are", () => {
    const three = bodies([
      [50, 50],
      [80, 50],
      [55, 50],
    ])
    separate(three, grid, { radius: 10, skip: (index) => index === 2, ...TANK })
    expect([...three.x]).toEqual([50, 80, 55])
  })
})
